/**
 * English -> Arabic machine translation with DeepL, cached in MongoDB so each text is
 * sent to DeepL only once. Without DEEPL_API_KEY nothing is translated (the app stays in
 * English plus the hand-written dictionary). Must not import next/*.
 */
import { createHash } from "node:crypto";
import { TranslationModel, type TranslationDoc } from "../models/translation";
import { TranslationQuotaModel } from "../models/translation-quota";

export type TargetLang = "ar";

/** DeepL accepts up to 50 texts per request. */
export const MAX_BATCH = 50;
const DAY_MS = 24 * 60 * 60 * 1000;

const cacheId = (lang: TargetLang, text: string) => createHash("sha256").update(`${lang}\n${text}`).digest("hex");

function deeplConfig() {
  const key = process.env.DEEPL_API_KEY?.trim();
  if (!key) return null;
  const url =
    process.env.DEEPL_API_URL ||
    (key.endsWith(":fx") ? "https://api-free.deepl.com/v2/translate" : "https://api.deepl.com/v2/translate");
  return { key, url };
}

export const translationEnabled = () => deeplConfig() !== null;

interface DeeplResponse {
  translations: { detected_source_language: string; text: string }[];
}

/** One DeepL call. `source` "EN" for interface text; auto-detect for what residents wrote. */
async function callDeepl(texts: string[], source?: "EN"): Promise<string[]> {
  const config = deeplConfig();
  if (!config) throw new Error("DEEPL_API_KEY is not set.");
  const response = await fetch(config.url, {
    method: "POST",
    headers: { Authorization: `DeepL-Auth-Key ${config.key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ text: texts, target_lang: "AR", ...(source ? { source_lang: source } : {}) }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error(`DeepL answered ${response.status}`);
  const data = (await response.json()) as DeeplResponse;
  // Text that is already Arabic stays exactly as written.
  return data.translations.map((t, i) => (t.detected_source_language === "AR" ? texts[i] : t.text));
}

/**
 * Translations for `texts` (deduplicated, at most MAX_BATCH). Cached ones come from MongoDB;
 * the rest go to DeepL in one request when `allowNew` says so. Texts that could not be
 * translated are left out of the result: callers show the original.
 */
export async function translateTexts(
  texts: string[],
  options: { lang?: TargetLang; source?: "EN"; allowNew?: (missing: string[]) => Promise<boolean> } = {},
): Promise<Record<string, string>> {
  const lang = options.lang ?? "ar";
  const unique = [...new Set(texts.filter((t) => t.trim()))].slice(0, MAX_BATCH);
  if (!unique.length) return {};

  const ids = new Map(unique.map((t) => [cacheId(lang, t), t]));
  const cached = await TranslationModel.find({ _id: { $in: [...ids.keys()] } }).lean<TranslationDoc[]>();
  const result: Record<string, string> = {};
  for (const doc of cached) result[doc.source] = doc.text;

  const missing = unique.filter((t) => !(t in result));
  if (!missing.length || !translationEnabled()) return result;
  if (options.allowNew && !(await options.allowNew(missing))) return result;

  try {
    const translated = await callDeepl(missing, options.source);
    await TranslationModel.bulkWrite(
      missing.map((source, i) => ({
        updateOne: {
          filter: { _id: cacheId(lang, source) },
          update: { $setOnInsert: { lang, source, text: translated[i], createdAt: new Date() } },
          upsert: true,
        },
      })),
      { ordered: false },
    );
    missing.forEach((source, i) => (result[source] = translated[i]));
  } catch (error) {
    // The page still works in English; try again on a later request.
    console.error("Translation failed", error);
  }
  return result;
}

/**
 * Daily character allowance per visitor for NEW translations (cache hits are free), so
 * nobody can spend the DeepL quota by sending made-up text. Counted before calling DeepL.
 */
export async function reserveTranslationChars(visitor: string, chars: number, retry = true): Promise<boolean> {
  const limit = Number(process.env.TRANSLATE_DAILY_CHARS) || 5000;
  const day = new Date().toISOString().slice(0, 10);
  let quota;
  try {
    quota = await TranslationQuotaModel.findOneAndUpdate(
      { _id: `${visitor}:${day}` },
      { $inc: { chars }, $setOnInsert: { expiresAt: new Date(Date.now() + DAY_MS) } },
      { upsert: true, returnDocument: "after" },
    );
  } catch (error) {
    // Two first requests of the day can race to insert the same document.
    if (retry && (error as { code?: number }).code === 11000) return reserveTranslationChars(visitor, chars, false);
    throw error;
  }
  if (quota!.chars <= limit) return true;
  await TranslationQuotaModel.updateOne({ _id: quota!._id }, { $inc: { chars: -chars } });
  return false;
}

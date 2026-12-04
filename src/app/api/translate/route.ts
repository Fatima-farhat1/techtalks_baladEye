import { readJson, route } from "@/server/http";
import { reserveTranslationChars, translateTexts } from "@/server/services/translate";
import { translateBody } from "@/server/validation/translate";

/** The visitor's IP (Vercel sets x-forwarded-for), used only for the daily allowance. */
function visitor(request: Request) {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "unknown";
}

/**
 * Interface text (English, wrapped in t()) -> Arabic. Public: guests switch language too.
 * Body { texts } -> { translations }: texts that could not be translated are left out.
 */
export const POST = route(async (request) => {
  const { texts } = translateBody.parse(await readJson(request));
  const ip = visitor(request);
  const translations = await translateTexts(texts, {
    source: "EN",
    allowNew: (missing) => reserveTranslationChars(ip, missing.reduce((n, t) => n + t.length, 0)),
  });
  return Response.json({ translations });
});

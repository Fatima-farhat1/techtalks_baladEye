import { clientIp, readJson, route } from "@/server/http";
import { reserveTranslationChars, translateTexts } from "@/server/services/translate";
import { translateBody } from "@/server/validation/translate";

/**
 * Interface text (English, wrapped in t()) -> Arabic. Public: guests switch language too.
 * Body { texts } -> { translations }: texts that could not be translated are left out.
 */
export const POST = route(async (request) => {
  const { texts } = translateBody.parse(await readJson(request));
  const ip = clientIp(request);
  const translations = await translateTexts(texts, {
    source: "EN",
    allowNew: (missing) => reserveTranslationChars(ip, missing.reduce((n, t) => n + t.length, 0)),
  });
  return Response.json({ translations });
});

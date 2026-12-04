import { z } from "zod";
import { MAX_BATCH } from "../services/translate";

/** Reports whose title and description a list shows: POST /api/reports/translations. */
export const MAX_REPORTS = 50;
export const reportTranslationsBody = z.object({
  ids: z
    .array(z.string().trim().toUpperCase().regex(/^BE-\d{1,9}$/, "Unknown report."), { error: "ids must be a list." })
    .min(1, "Nothing to translate.")
    .max(MAX_REPORTS, `At most ${MAX_REPORTS} reports at once.`),
});

export const translateBody = z.object({
  texts: z
    .array(z.string().trim().min(1, "Empty text.").max(300, "Text is too long to translate."), {
      error: "texts must be a list of strings.",
    })
    .min(1, "Nothing to translate.")
    .max(MAX_BATCH, `At most ${MAX_BATCH} texts at once.`),
});

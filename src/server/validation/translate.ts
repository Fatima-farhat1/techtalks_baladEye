import { z } from "zod";
import { MAX_BATCH } from "../services/translate";

export const translateBody = z.object({
  texts: z
    .array(z.string().trim().min(1, "Empty text.").max(300, "Text is too long to translate."), {
      error: "texts must be a list of strings.",
    })
    .min(1, "Nothing to translate.")
    .max(MAX_BATCH, `At most ${MAX_BATCH} texts at once.`),
});

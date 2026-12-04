/** TB-78: input accepted by the municipality repair-progress action. */
import { z } from "zod";

export const progressBody = z
  .object({
    // Final resolution belongs to the administrator's evidence-review action.
    status: z.literal("in_progress", {
      errorMap: () => ({ message: "Municipality progress updates must use In Progress." }),
    }),
    note: z
      .string({ invalid_type_error: "The progress note must be text." })
      .trim()
      .max(200, "Keep the progress note within 200 characters.")
      .transform((note) => note || undefined)
      .optional(),
  })
  .strict();

export type ProgressInput = z.infer<typeof progressBody>;

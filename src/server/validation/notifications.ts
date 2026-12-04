import { z } from "zod";

export const markReadBody = z
  .object({
    ids: z
      .array(z.string().regex(/^[a-f0-9]{24}$/i, "Unknown notification."), { error: "ids must be a list." })
      .max(100, "Too many notifications at once.")
      .optional(),
  })
  .default({});

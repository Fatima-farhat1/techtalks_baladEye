/** TB-85 */
import { z } from "zod";

const STARS = "Choose a rating from 1 to 5 stars.";

export const ratingBody = z.object(
  {
    stars: z
      .number({ invalid_type_error: STARS, required_error: STARS })
      .int(STARS)
      .min(1, STARS)
      .max(5, STARS),
    comment: z
      .string({ invalid_type_error: "The comment must be text." })
      .trim()
      .max(500, "Keep the comment under 500 characters.")
      .optional()
      .transform((v) => v || undefined),
  },
  { invalid_type_error: STARS },
);
export type RatingInput = z.infer<typeof ratingBody>;

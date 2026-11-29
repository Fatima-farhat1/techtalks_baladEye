/** Server rules for a new report (TB-73). The browser checks are never trusted. */
import { z } from "zod";
import { parseCategory } from "../domain/categories";
import { isInLebanon } from "../domain/geo";

const LOCATION_MESSAGE = "Select and confirm the location on the map.";

const category = z.string({ invalid_type_error: "Choose a category" }).transform((value, ctx) => {
  const parsed = parseCategory(value);
  if (parsed) return parsed;
  ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Choose a category" });
  return z.NEVER;
});

const description = z
  .string({ invalid_type_error: "Please write a description." })
  // Multipart sends line breaks as CRLF: count them once, like the textarea does.
  .transform((value) => value.replace(/\r\n/g, "\n").trim())
  .pipe(
    z
      .string()
      .min(20, "Please write at least 20 characters so the crew can find it.")
      .max(500, "Keep it under 500 characters."),
  );

const address = z
  .string({ invalid_type_error: LOCATION_MESSAGE })
  .trim()
  .min(1, LOCATION_MESSAGE)
  .max(200, "The address is too long.");

// Multipart values are text. Number("") is 0, so require digits before converting.
const coordinate = (limit: number) =>
  z
    .string({ invalid_type_error: LOCATION_MESSAGE })
    .trim()
    .regex(/^-?\d{1,3}(\.\d+)?$/, LOCATION_MESSAGE)
    .transform(Number)
    .pipe(z.number().min(-limit, LOCATION_MESSAGE).max(limit, LOCATION_MESSAGE));

export const reportFields = z
  .object({
    category,
    description,
    address,
    latitude: coordinate(90),
    longitude: coordinate(180),
  })
  .refine((v) => isInLebanon(v.latitude, v.longitude), {
    message: "Choose a location inside Lebanon.", // TB-72
    path: ["latitude"],
  });
export type ReportFields = z.infer<typeof reportFields>;

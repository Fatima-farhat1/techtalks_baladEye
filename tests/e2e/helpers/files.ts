import { readFileSync } from "node:fs";
import path from "node:path";

/** A real, tiny PNG. */
export const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64",
);

/** A real photo from the repo. */
export const jpeg = () => readFileSync(path.join(process.cwd(), "public/images/reports/pothole.jpg"));

export const photoFile = (buffer: Buffer = PNG, mimeType = "image/png", name = "photo.png") => ({
  name,
  mimeType,
  buffer,
});

/** Multipart body of a valid report, with optional overrides. */
export function reportForm(overrides: Record<string, string | ReturnType<typeof photoFile> | undefined> = {}) {
  const form = {
    category: "potholes",
    description: "A deep pothole in the right lane, in front of the bakery.",
    latitude: "33.89942",
    longitude: "35.48215",
    address: "Abdel Aziz Street, Hamra, Beirut",
    photo: photoFile(),
    ...overrides,
  };
  return Object.fromEntries(Object.entries(form).filter(([, v]) => v !== undefined)) as Record<
    string,
    string | ReturnType<typeof photoFile>
  >;
}

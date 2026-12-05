import sharp from "sharp";
import { HttpError } from "../http";
import type { PhotoType } from "./photos";

const MAX_DIMENSION = 1600;
const MAX_INPUT_PIXELS = 64_000_000;
const JPEG_QUALITY = 80;

/** Prepare a smaller stored photo. The upload limit is enforced separately. */
export async function compressPhoto(
  data: Buffer,
  type?: PhotoType,
): Promise<{ data: Buffer; type: PhotoType }> {
  try {
    const image = sharp(data, { limitInputPixels: MAX_INPUT_PIXELS, failOn: "warning" });
    const metadata = await image.metadata();
    const expected = type === undefined ? metadata.format : type === "image/jpeg" ? "jpeg" : type === "image/png" ? "png" : undefined;
    if (!expected || !["jpeg", "png"].includes(expected) || metadata.format !== expected || (metadata.pages ?? 1) > 1) {
      throw new Error("A single JPEG or PNG is required.");
    }

    const resized = image.autoOrient().resize({
      width: MAX_DIMENSION,
      height: MAX_DIMENSION,
      fit: "inside",
      withoutEnlargement: true,
    });
    // Always re-encode: retaining original bytes can retain GPS and EXIF metadata.
    const compressed = await resized.flatten({ background: "#ffffff" })
      .jpeg({ quality: JPEG_QUALITY, mozjpeg: true }).toBuffer();
    return { data: compressed, type: "image/jpeg" };
  } catch {
    throw new HttpError(415, "We couldn't read this photo. Try another JPG or PNG.");
  }
}

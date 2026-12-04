import sharp from "sharp";
import { HttpError } from "../http";
import type { PhotoType } from "./photos";

const MAX_DIMENSION = 1600;
const MAX_INPUT_PIXELS = 64_000_000;
const JPEG_QUALITY = 80;

/** Prepare a smaller stored photo. The upload limit is enforced separately. */
export async function compressPhoto(
  data: Buffer,
  type: PhotoType,
): Promise<{ data: Buffer; type: PhotoType }> {
  try {
    const image = sharp(data, { limitInputPixels: MAX_INPUT_PIXELS, failOn: "warning" });
    const metadata = await image.metadata();
    const expected = type === "image/jpeg" ? "jpeg" : type === "image/png" ? "png" : undefined;
    if (!expected || metadata.format !== expected || (metadata.pages ?? 1) > 1) {
      throw new Error("A single JPEG or PNG is required.");
    }

    const resized = image.autoOrient().resize({
      width: MAX_DIMENSION,
      height: MAX_DIMENSION,
      fit: "inside",
      withoutEnlargement: true,
    });
    // Preserve alpha instead of replacing transparent areas with an arbitrary colour.
    const outputType: PhotoType = metadata.hasAlpha ? "image/png" : "image/jpeg";
    const compressed = await (outputType === "image/png"
      ? resized.png({ compressionLevel: 9, adaptiveFiltering: true })
      : resized.jpeg({ quality: JPEG_QUALITY, mozjpeg: true })).toBuffer();

    // Already efficient small photos can be larger after re-encoding. Keep their bytes.
    // In that fallback the original dimensions/orientation/metadata are retained too.
    return compressed.length < data.length
      ? { data: compressed, type: outputType }
      : { data, type };
  } catch {
    throw new HttpError(415, "We couldn't read this photo. Try another JPG or PNG.");
  }
}

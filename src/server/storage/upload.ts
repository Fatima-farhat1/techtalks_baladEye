/** Checks an uploaded photo before anything is stored (TB-73, reusable by TB-82). */
import { MAX_PHOTO_SIZE_MB } from "@/lib/constants";
import { HttpError } from "../http";
import type { PhotoType } from "./photos";

const MAX_PHOTO_BYTES = MAX_PHOTO_SIZE_MB * 1024 * 1024;
/** Vercel rejects request bodies above 4.5 MB. */
const MAX_REQUEST_BYTES = 4.5 * 1024 * 1024;

const TOO_LARGE = `Photo is larger than ${MAX_PHOTO_SIZE_MB} MB. Try a smaller one.`;
const WRONG_TYPE = "Use a JPG or PNG photo.";

const SIGNATURES: Record<PhotoType, number[]> = {
  "image/jpeg": [0xff, 0xd8, 0xff],
  "image/png": [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
};

/** Reads a multipart body, refusing oversized requests before parsing them. */
export async function readUploadForm(request: Request): Promise<FormData> {
  if (Number(request.headers.get("content-length") ?? 0) > MAX_REQUEST_BYTES) throw new HttpError(413, TOO_LARGE);
  try {
    return await request.formData();
  } catch {
    throw new HttpError(400, "Invalid upload.");
  }
}

/** Exactly one non-empty JPG or PNG, judged by its bytes and not only by what the browser claims. */
export async function readPhoto(form: FormData, field = "photo") {
  const values = form.getAll(field);
  const file = values[0];
  if (values.length !== 1 || !file || typeof file === "string") throw new HttpError(400, "Add one photo of the issue.");
  if (file.size === 0) throw new HttpError(400, "The photo file is empty.");
  if (file.size > MAX_PHOTO_BYTES) throw new HttpError(413, TOO_LARGE);

  const data = Buffer.from(await file.arrayBuffer());
  const type = (Object.keys(SIGNATURES) as PhotoType[]).find((t) => SIGNATURES[t].every((byte, i) => data[i] === byte));
  if (!type || type !== file.type) throw new HttpError(415, WRONG_TYPE);
  return { data, type };
}

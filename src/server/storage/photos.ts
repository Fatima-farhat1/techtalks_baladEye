/** Photo storage in MongoDB GridFS. Call dbConnect() first. */
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import mongoose from "mongoose";
import sharp from "sharp";
import { HttpError } from "../http";

export type PhotoType = "image/jpeg" | "image/png";

function bucket() {
  const db = mongoose.connection.db;
  if (!db) throw new Error("Database is not connected.");
  return new mongoose.mongo.GridFSBucket(db, { bucketName: "photos" });
}

/** Longest side of a stored photo, in pixels. */
export const MAX_PHOTO_SIDE = 1600;

/**
 * Turns an upload into the photo we keep: turned upright, at most 1600 px on its longest side,
 * re-saved as JPEG and WITHOUT any metadata (EXIF, including the GPS position of the camera).
 */
export async function cleanPhoto(data: Buffer): Promise<Buffer> {
  try {
    return await sharp(data, { failOn: "error" })
      .rotate() // applies the EXIF orientation before the metadata is dropped
      .resize({ width: MAX_PHOTO_SIDE, height: MAX_PHOTO_SIDE, fit: "inside", withoutEnlargement: true })
      .flatten({ background: "#ffffff" }) // transparent PNGs become white, not black
      .jpeg({ quality: 80, mozjpeg: true })
      .toBuffer(); // sharp keeps no metadata unless asked to
  } catch {
    throw new HttpError(415, "This photo could not be read. Use a JPG or PNG photo.");
  }
}

/**
 * Cleans the photo (cleanPhoto) and stores it; returns the file id. Every photo, including
 * repair evidence (TB-82), goes through here. `_contentType` is what was uploaded: the stored
 * photo is always JPEG.
 */
export async function savePhoto(data: Buffer, _contentType?: PhotoType): Promise<string> {
  const cleaned = await cleanPhoto(data);
  // The filename is generated: never trust the name the browser sent.
  const upload = bucket().openUploadStream("photo.jpg", { metadata: { contentType: "image/jpeg" } });
  await pipeline(Readable.from([cleaned]), upload);
  return upload.id.toString();
}

export async function openPhoto(id: string) {
  if (!mongoose.isValidObjectId(id)) return null;
  const _id = new mongoose.mongo.ObjectId(id);
  const [file] = await bucket().find({ _id }).limit(1).toArray();
  if (!file) return null;
  return {
    stream: Readable.toWeb(bucket().openDownloadStream(_id)) as unknown as ReadableStream<Uint8Array>,
    length: file.length,
    contentType: (file.metadata?.contentType as string | undefined) ?? "application/octet-stream",
  };
}

export async function deletePhoto(id: string) {
  await bucket().delete(new mongoose.mongo.ObjectId(id));
}

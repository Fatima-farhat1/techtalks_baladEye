/** Photo storage in MongoDB GridFS. Call dbConnect() first. */
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import mongoose from "mongoose";
import { compressPhoto } from "./compress";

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
  return (await compressPhoto(data)).data;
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
  try {
    await pipeline(Readable.from([cleaned]), upload);
    return upload.id.toString();
  } catch (error) {
    try { await upload.abort(); } catch { /* Finalized uploads cannot be aborted. */ }
    const db = mongoose.connection.db!;
    const cleanup = await Promise.allSettled([
      Promise.resolve().then(() => db.collection("photos.files").deleteOne({ _id: upload.id })),
      Promise.resolve().then(() => db.collection("photos.chunks").deleteMany({ files_id: upload.id })),
    ]);
    for (const result of cleanup) if (result.status === "rejected") console.error("Failed photo upload cleanup needs a retry.", result.reason);
    throw error;
  }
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

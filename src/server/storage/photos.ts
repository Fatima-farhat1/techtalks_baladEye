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

/** Compresses a photo, stores the resulting bytes and returns the file id. */
export async function savePhoto(data: Buffer, contentType: PhotoType): Promise<string> {
  // The filename is generated: never trust the name the browser sent.
  const photoBucket = bucket();
  const db = mongoose.connection.db!; // bucket() checked the connection above.
  const photo = await compressPhoto(data, contentType);
  const extension = photo.type === "image/png" ? "png" : "jpg";
  const upload = photoBucket.openUploadStream(`photo.${extension}`, { metadata: { contentType: photo.type } });
  try {
    await pipeline(Readable.from([photo.data]), upload);
    return upload.id.toString();
  } catch (error) {
    // Stop an unfinished upload. A stream which reached _final() cannot be aborted.
    try { await upload.abort(); } catch { /* Still attempt explicit cleanup below. */ }
    // The id was never returned to a caller, so no report can reference this upload.
    // Clean both collections even if one cleanup operation fails.
    const cleanup = await Promise.allSettled([
      Promise.resolve().then(() => db.collection("photos.files").deleteOne({ _id: upload.id })),
      Promise.resolve().then(() => db.collection("photos.chunks").deleteMany({ files_id: upload.id })),
    ]);
    for (const result of cleanup) {
      if (result.status === "rejected") console.error("Failed photo upload cleanup needs a retry.", result.reason);
    }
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

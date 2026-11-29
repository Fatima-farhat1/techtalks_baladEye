/** Photo storage in MongoDB GridFS. Call dbConnect() first. */
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import mongoose from "mongoose";

export type PhotoType = "image/jpeg" | "image/png";

function bucket() {
  const db = mongoose.connection.db;
  if (!db) throw new Error("Database is not connected.");
  return new mongoose.mongo.GridFSBucket(db, { bucketName: "photos" });
}

/** Stores the bytes and returns the file id. */
export async function savePhoto(data: Buffer, contentType: PhotoType): Promise<string> {
  const extension = contentType === "image/png" ? "png" : "jpg";
  // The filename is generated: never trust the name the browser sent.
  const upload = bucket().openUploadStream(`photo.${extension}`, { metadata: { contentType } });
  await pipeline(Readable.from([data]), upload);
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

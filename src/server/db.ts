import mongoose from "mongoose";

// Cached on globalThis so dev reloads and warm serverless functions reuse one connection.
const g = globalThis as unknown as { __mongoose?: Promise<typeof mongoose> };

/** Await this before any model query (command buffering is off). */
export function dbConnect() {
  const uri = process.env.MONGODB_URI; // read lazily: not available at build time
  if (!uri) throw new Error("MONGODB_URI is not set. Add it to .env.local (see .env.example).");
  g.__mongoose ??= mongoose
    .connect(uri, { bufferCommands: false, maxPoolSize: 5, serverSelectionTimeoutMS: 8000 })
    .catch((error) => {
      g.__mongoose = undefined; // let the next request retry
      throw error;
    });
  return g.__mongoose;
}

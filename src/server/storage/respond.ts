import sharp from "sharp";
import { HttpError } from "../http";
import { openPhoto } from "./photos";

/** Sizes a list or thumbnail may ask for (`?w=`); anything else is the full photo. */
export const PHOTO_WIDTHS = [160, 480, 960] as const;

export function photoWidth(request: Request): number | undefined {
  const w = Number(new URL(request.url).searchParams.get("w"));
  return (PHOTO_WIDTHS as readonly number[]).includes(w) ? w : undefined;
}

async function toBuffer(stream: ReadableStream<Uint8Array>) {
  return Buffer.from(await new Response(stream).arrayBuffer());
}

/**
 * Streams a stored photo. Call only after checking that the viewer may see it.
 * With `width`, a smaller JPEG is sent (lists and thumbnails load far faster); public
 * copies of those may be cached a little longer than the full photo.
 */
export async function photoResponse(fileId: string, isPublic: boolean, width?: number) {
  const photo = await openPhoto(fileId);
  if (!photo) throw new HttpError(404, "Photo not found.");
  const headers: Record<string, string> = {
    "Content-Type": photo.contentType,
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": isPublic ? "public, max-age=60" : "private, no-store",
  };
  if (!width) return new Response(photo.stream, { headers: { ...headers, "Content-Length": String(photo.length) } });

  const small = await sharp(await toBuffer(photo.stream))
    .resize({ width, withoutEnlargement: true })
    .jpeg({ quality: 72, mozjpeg: true })
    .toBuffer();
  return new Response(new Uint8Array(small), {
    headers: {
      ...headers,
      "Content-Type": "image/jpeg",
      "Content-Length": String(small.length),
      "Cache-Control": isPublic ? "public, max-age=300, stale-while-revalidate=60" : "private, no-store",
    },
  });
}

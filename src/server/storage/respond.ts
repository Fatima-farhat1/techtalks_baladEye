import { HttpError } from "../http";
import { openPhoto } from "./photos";

/** Streams a stored photo. Call only after checking that the viewer may see it. */
export async function photoResponse(fileId: string, isPublic: boolean) {
  const photo = await openPhoto(fileId);
  if (!photo) throw new HttpError(404, "Photo not found.");
  return new Response(photo.stream, {
    headers: {
      "Content-Type": photo.contentType,
      "Content-Length": String(photo.length),
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": isPublic ? "public, max-age=60" : "private, no-store",
    },
  });
}

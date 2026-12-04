import { ZodError } from "zod";
import { dbConnect } from "./db";

/** An error whose message is safe to show to the user. */
export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
    public extra?: { attemptsLeft?: number },
  ) {
    super(message);
    this.name = "HttpError";
  }
}

function errorResponse(error: unknown): Response {
  if (error instanceof HttpError) {
    return Response.json({ message: error.message, ...error.extra }, { status: error.status });
  }
  if (error instanceof ZodError) {
    return Response.json({ message: error.issues[0]?.message ?? "Invalid request." }, { status: 400 });
  }
  console.error(error);
  return Response.json({ message: "Something went wrong. Please try again." }, { status: 500 });
}

/**
 * Wraps a route handler: connects to the database, passes the route params and
 * turns thrown errors into `{ message }` responses.
 */
export function route<P extends object = object>(handler: (request: Request, params: P) => Promise<Response>) {
  return async (request: Request, context: { params: Promise<P> }): Promise<Response> => {
    try {
      await dbConnect();
      return await handler(request, await context.params);
    } catch (error) {
      // Let Next.js handle its own control-flow errors (dynamic rendering, redirects).
      if (error && typeof error === "object" && "digest" in error) throw error;
      return errorResponse(error);
    }
  };
}

export async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new HttpError(400, "Invalid request body.");
  }
}

/**
 * The caller's IP, for rate limits only: the first x-forwarded-for hop, which Vercel sets.
 * Takes a request, or the headers() of a server action.
 */
export function clientIp(source: Request | Pick<Headers, "get">): string {
  // Next's headers() object is a proxy that answers `in` checks oddly, so test for Request itself.
  const headers = source instanceof Request ? source.headers : source;
  return headers.get("x-forwarded-for")?.split(",")[0]?.trim() || headers.get("x-real-ip") || "unknown";
}

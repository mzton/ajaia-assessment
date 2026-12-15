import { NextResponse } from "next/server";
import { ZodError } from "zod";

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export function errorResponse(status: number, message: string) {
  return NextResponse.json({ error: message }, { status });
}

/**
 * Wraps a route handler so thrown HttpErrors / validation errors become clean
 * JSON responses ({ error }) with the right status code instead of 500s.
 */
export function handle<Args extends unknown[]>(
  fn: (...args: Args) => Promise<Response>,
): (...args: Args) => Promise<Response> {
  return async (...args: Args) => {
    try {
      return await fn(...args);
    } catch (err) {
      if (err instanceof HttpError) return errorResponse(err.status, err.message);
      if (err instanceof ZodError) {
        const issue = err.issues[0];
        const where = issue?.path.length ? `${issue.path.join(".")}: ` : "";
        return errorResponse(400, `${where}${issue?.message ?? "Invalid input"}`);
      }
      if (err instanceof SyntaxError) return errorResponse(400, "Request body must be valid JSON");
      console.error(err);
      return errorResponse(500, "Something went wrong on the server");
    }
  };
}

export async function readJson(req: Request): Promise<unknown> {
  const text = await req.text();
  if (text.length > 1_000_000) throw new HttpError(413, "Document is too large to save (1 MB limit)");
  return text ? JSON.parse(text) : {};
}

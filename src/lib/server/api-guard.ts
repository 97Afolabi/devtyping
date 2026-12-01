import { NextResponse } from "next/server";
import {
  checkRateLimit,
  InvalidJsonError,
  PayloadTooLargeError,
  readJsonBody,
} from "./request-limits";

// Applies the rate limit, then reads the JSON body within the size limit.
export async function readGuardedBody(
  request: Request,
  rateLimitKey: string,
): Promise<{ body: unknown } | { response: NextResponse }> {
  const limit = checkRateLimit(rateLimitKey);
  if (!limit.ok) {
    return {
      response: NextResponse.json(
        { error: "Too many requests" },
        {
          status: 429,
          headers: { "Retry-After": String(limit.retryAfterSeconds) },
        },
      ),
    };
  }

  try {
    return { body: await readJsonBody(request) };
  } catch (error) {
    if (error instanceof PayloadTooLargeError) {
      return {
        response: NextResponse.json(
          { error: error.message, errors: [error.message] },
          { status: 413 },
        ),
      };
    }
    const message =
      error instanceof InvalidJsonError
        ? error.message
        : "Unable to read request body";
    return {
      response: NextResponse.json(
        { error: message, errors: [message] },
        { status: 400 },
      ),
    };
  }
}

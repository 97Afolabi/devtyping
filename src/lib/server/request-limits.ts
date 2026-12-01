export const MAX_BODY_BYTES = 100_000;

export class PayloadTooLargeError extends Error {
  constructor() {
    super("Request body is too large");
    this.name = "PayloadTooLargeError";
  }
}

export class InvalidJsonError extends Error {
  constructor() {
    super("Request body must be valid JSON");
    this.name = "InvalidJsonError";
  }
}

export async function readJsonBody(
  request: Request,
  maxBytes = MAX_BODY_BYTES,
): Promise<unknown> {
  const declaredLength = Number(request.headers.get("content-length"));
  if (declaredLength > maxBytes) {
    throw new PayloadTooLargeError();
  }

  const raw = await request.text();
  if (new TextEncoder().encode(raw).length > maxBytes) {
    throw new PayloadTooLargeError();
  }

  try {
    return JSON.parse(raw);
  } catch {
    throw new InvalidJsonError();
  }
}

const windows = new Map<string, { start: number; count: number }>();

// Fixed window limiter. The counters live in memory, so each server instance
// counts on its own. It slows down a runaway agent. It is not a hard limit.
export function checkRateLimit(
  key: string,
  { limit = 20, windowMs = 60_000, now = Date.now() } = {},
): { ok: true } | { ok: false; retryAfterSeconds: number } {
  const current = windows.get(key);

  if (!current || now - current.start >= windowMs) {
    windows.set(key, { start: now, count: 1 });
    return { ok: true };
  }

  if (current.count >= limit) {
    return {
      ok: false,
      retryAfterSeconds: Math.ceil((current.start + windowMs - now) / 1000),
    };
  }

  current.count += 1;
  return { ok: true };
}

export function resetRateLimits(): void {
  windows.clear();
}

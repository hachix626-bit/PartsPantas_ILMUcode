/** Small helpers shared by the CRUD API routes. */

export function jsonError(message: string, status = 400) {
  return Response.json({ error: message }, { status });
}

/** Parse a JSON body, returning null on invalid JSON. */
export async function readJson(request: Request) {
  try {
    return (await request.json()) as Record<string, unknown>;
  } catch {
    return null;
  }
}

/** Trimmed, non-empty string or null. */
export function requireName(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/** Integer within bounds, or null. */
export function requireInt(
  value: unknown,
  min = Number.MIN_SAFE_INTEGER,
  max = Number.MAX_SAFE_INTEGER,
): number | null {
  const n = typeof value === "string" ? Number(value) : value;
  if (typeof n !== "number" || !Number.isInteger(n) || n < min || n > max) {
    return null;
  }
  return n;
}

/** Optional integer (null/undefined allowed), validated when present. */
export function optionalInt(
  value: unknown,
  min = Number.MIN_SAFE_INTEGER,
  max = Number.MAX_SAFE_INTEGER,
): number | null | undefined {
  if (value === null || value === undefined || value === "") return null;
  const n = requireInt(value, min, max);
  return n === null ? undefined : n;
}

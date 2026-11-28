function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function sortKeys(value: unknown): unknown {
  if (value === undefined) {
    return undefined;
  }
  if (value === null || typeof value !== "object") {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => sortKeys(item));
  }
  if (!isPlainObject(value)) {
    throw new Error("Cannot canonicalize non-JSON value");
  }
  const sorted: Record<string, unknown> = {};
  for (const key of Object.keys(value).sort()) {
    if (key === "__proto__" || key === "prototype" || key === "constructor") {
      throw new Error("Cannot canonicalize prototype keys");
    }
    const next = value[key];
    if (next === undefined) {
      continue;
    }
    sorted[key] = sortKeys(next);
  }
  return sorted;
}

/** Deterministic JSON: sorted object keys, omitted undefined, no extra whitespace. */
export function canonicalize(value: unknown): string {
  return JSON.stringify(sortKeys(value));
}

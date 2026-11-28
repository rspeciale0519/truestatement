import { describe, expect, it } from "vitest";
import { canonicalize } from "./canonical";
import { buildVerificationExport } from "./export-json";
import { sha256Hex } from "./hash";
import type { IntegrityReport, SealedEntry } from "./types";

describe("verification export", () => {
  it("hashes the canonical JSON of the companion file", async () => {
    const entries: SealedEntry[] = [];
    const report: IntegrityReport = {
      ok: true,
      entryCount: 0,
      breaks: [],
      warnings: [],
      headHash: "abcd",
    };
    const built = await buildVerificationExport({
      entries,
      children: [],
      owner: "Rob",
      generatedAt: "2026-11-28T00:00:00.000Z",
      report,
    });
    expect(built.hash).toBe(await sha256Hex(canonicalize(built.payload)));
    expect(built.json).toContain("truestatement-verification");
  });
});

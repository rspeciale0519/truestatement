import { describe, expect, it } from "vitest";
import { safePreviewType } from "./safe-mime";
import { isSharePostAllowed, shareExpired, takeIfFresh } from "./share-guard";

function headers(init: Record<string, string>): { get(name: string): string | null } {
  const map = new Headers(init);
  return { get: (name) => map.get(name) };
}

describe("share origin guard", () => {
  it("rejects cross-site POSTs to /share", () => {
    expect(
      isSharePostAllowed(
        headers({ "sec-fetch-site": "cross-site", origin: "https://evil.example" }),
        "https://app.example",
      ),
    ).toBe(false);
    expect(
      isSharePostAllowed(headers({ "sec-fetch-site": "same-origin" }), "https://app.example"),
    ).toBe(true);
    expect(isSharePostAllowed(headers({ "sec-fetch-site": "none" }), "https://app.example")).toBe(true);
    expect(
      isSharePostAllowed(headers({ origin: "https://evil.example" }), "https://app.example"),
    ).toBe(false);
    expect(
      isSharePostAllowed(
        headers({ "sec-fetch-site": "none", referer: "https://evil.example/share" }),
        "https://app.example",
      ),
    ).toBe(false);
    expect(
      isSharePostAllowed(
        headers({ "sec-fetch-site": "none" }),
        "https://app.example",
        "https://evil.example/",
      ),
    ).toBe(false);
  });
});

describe("share TTL", () => {
  it("expires pending shares", () => {
    expect(shareExpired(0, 6 * 60 * 1000)).toBe(true);
    expect(takeIfFresh({ text: "x", files: [], storedAt: 0 }, 1000)).toEqual({
      text: "x",
      files: [],
      storedAt: 0,
    });
    expect(takeIfFresh({ text: "x", files: [], storedAt: 0 }, 10 * 60 * 1000)).toBeNull();
  });
});

describe("safe preview MIME", () => {
  it("does not keep a spoofed HTML type on a PDF or image", () => {
    expect(safePreviewType("pdf", "note.pdf")).toBe("application/pdf");
    expect(safePreviewType("image", "shot.png")).toBe("image/png");
    expect(safePreviewType("audio", "call.m4a")).toBe("audio/mp4");
    expect(safePreviewType("document", "letter.docx")).toBe("application/octet-stream");
    expect(safePreviewType("spreadsheet", "costs.csv")).toBe("application/octet-stream");
  });
});

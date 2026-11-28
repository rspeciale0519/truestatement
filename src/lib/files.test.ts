import { describe, expect, it } from "vitest";
import { FileIntakeError, kindOfFile, sha256Blob } from "./files";
import { sha256Hex } from "./hash";

describe("file intake", () => {
  it("classifies supported audio, sheets, images, documents and PDFs", () => {
    expect(kindOfFile("call.m4a", "audio/mp4")).toBe("audio");
    expect(kindOfFile("costs.xlsx", "")).toBe("spreadsheet");
    expect(kindOfFile("shot.heic", "image/heic")).toBe("image");
    expect(kindOfFile("letter.docx", "")).toBe("document");
    expect(kindOfFile("scan.pdf", "application/pdf")).toBe("pdf");
    expect(kindOfFile("virus.exe", "application/octet-stream")).toBeNull();
  });

  it("hashes a blob with the same SHA-256 as raw bytes", async () => {
    const bytes = new TextEncoder().encode("csv-bytes");
    const blob = new Blob([bytes], { type: "text/csv" });
    expect(await sha256Blob(blob)).toBe(await sha256Hex(bytes));
  });

  it("exposes FileIntakeError codes", () => {
    const error = new FileIntakeError("too big", "SIZE");
    expect(error.code).toBe("SIZE");
  });
});

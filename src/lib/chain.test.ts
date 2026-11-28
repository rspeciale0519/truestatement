import { describe, expect, it } from "vitest";
import { appendSealed, replaceEntry, sealEntry, verifyChain } from "./chain";
import { sha256Hex } from "./hash";
import type { AttachmentMeta, EntryPayload } from "./types";

function payload(partial: Partial<EntryPayload> = {}): Omit<EntryPayload, "attestation"> {
  return {
    id: partial.id ?? "e1",
    body: partial.body ?? "Walked home from school.",
    category: partial.category ?? "school",
    childIds: [],
    people: [],
    occurredAt: partial.occurredAt ?? new Date("2026-03-12T18:00:00.000Z").toISOString(),
    incident: false,
    isImport: false,
    attachmentIds: partial.attachmentIds ?? [],
    correctsId: partial.correctsId,
  };
}

function fileMeta(partial: Partial<AttachmentMeta> & Pick<AttachmentMeta, "id" | "name" | "sha256" | "kind">): AttachmentMeta {
  return {
    mimeType: partial.mimeType ?? "application/octet-stream",
    size: partial.size ?? 4,
    fileDateUnverified: true,
    ...partial,
  };
}

describe("hash chain", () => {
  it("verifies a valid chain and detects a tampered body", async () => {
    const first = await sealEntry({
      payload: payload({ id: "e1" }),
      attachments: [],
      prevHash: null,
      sealedAt: new Date("2026-03-12T18:00:00.000Z"),
    });
    const second = await sealEntry({
      payload: payload({ id: "e2", body: "Homework done." }),
      attachments: [],
      prevHash: first.hash,
      sealedAt: new Date("2026-03-12T18:05:00.000Z"),
    });
    const chain = appendSealed([first], second);
    const ok = await verifyChain(chain);
    expect(ok.ok).toBe(true);
    expect(ok.headHash).toBe(second.hash);

    const tampered = {
      ...second,
      payload: { ...second.payload, body: "Homework skipped." },
    };
    const report = await verifyChain([first, tampered]);
    expect(report.ok).toBe(false);
  });

  it("covers seal time in the hash and detects a tampered sealedAt", async () => {
    const sealed = await sealEntry({
      payload: payload({ id: "e-seal-time" }),
      attachments: [],
      prevHash: null,
      sealedAt: new Date("2026-03-12T18:00:00.000Z"),
    });
    const ok = await verifyChain([sealed]);
    expect(ok.ok).toBe(true);

    const tampered = { ...sealed, sealedAt: "2026-01-01T00:00:00.000Z" };
    const report = await verifyChain([tampered]);
    expect(report.ok).toBe(false);
    expect(report.breaks.some((issue) => issue.message.includes("recomputed"))).toBe(true);
  });

  it("forbids in-place edits", () => {
    expect(() => replaceEntry()).toThrow(/correction/);
  });
});

describe("attachments in the seal", () => {
  it("seals audio and spreadsheet hashes and detects file tampering", async () => {
    const audio = utf8("ID3fake-voicemail");
    const sheet = utf8("item,amount\nshoes,20\n");
    const audioHash = await sha256Hex(audio);
    const sheetHash = await sha256Hex(sheet);
    const attachments: AttachmentMeta[] = [
      fileMeta({
        id: "audio-1",
        name: "voicemail.mp3",
        mimeType: "audio/mpeg",
        size: audio.length,
        sha256: audioHash,
        kind: "audio",
        durationSeconds: 14,
      }),
      fileMeta({
        id: "sheet-1",
        name: "expenses.csv",
        mimeType: "text/csv",
        size: sheet.length,
        sha256: sheetHash,
        kind: "spreadsheet",
      }),
    ];
    const sealed = await sealEntry({
      payload: payload({
        id: "with-files",
        body: "Call plus a cost list.",
        attachmentIds: ["audio-1", "sheet-1"],
      }),
      attachments,
      prevHash: null,
      sealedAt: new Date("2026-03-12T18:00:00.000Z"),
    });
    expect(sealed.attachments.map((a) => a.sha256)).toEqual([audioHash, sheetHash]);
    const ok = await verifyChain([sealed], { "audio-1": audio, "sheet-1": sheet });
    expect(ok.ok).toBe(true);

    const tamperedAudio = new Uint8Array(audio);
    tamperedAudio[0] = 9;
    const report = await verifyChain([sealed], { "audio-1": tamperedAudio, "sheet-1": sheet });
    expect(report.ok).toBe(false);
    expect(report.breaks.some((issue) => issue.message.includes("voicemail.mp3"))).toBe(true);
  });
});

function utf8(text: string): Uint8Array {
  return new TextEncoder().encode(text);
}

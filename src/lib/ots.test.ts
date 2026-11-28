import { describe, expect, it } from "vitest";
import { verifyTimestampProof } from "./chain";
import { bytesToBase64, concatBytes, hexToBytes } from "./bytes";
import { otsConfirmsHash, parseOtsProof, wrapOtsProof } from "./ots";

const HASH = "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";
const OTHER = "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb";
const BITCOIN_TAG = hexToBytes("0588960d73d71901");
const PENDING_TAG = hexToBytes("83dfe30d2ef90c8e");

describe("OpenTimestamps proofs", () => {
  it("binds the wrapped proof to the entry hash, not a substring", () => {
    const wrapped = wrapOtsProof(HASH, PENDING_TAG);
    expect(parseOtsProof(wrapped)?.hash).toBe(HASH);
    expect(otsConfirmsHash(wrapped, HASH)).toBe(true);
    expect(otsConfirmsHash(wrapped, OTHER)).toBe(false);
  });

  it("treats pending and Bitcoin-tagged proofs as unverified, never confirmed", async () => {
    const pending = wrapOtsProof(HASH, PENDING_TAG);
    const pendingIssue = await verifyTimestampProof(HASH, {
      status: "submitted",
      method: "opentimestamps",
      proofBase64: bytesToBase64(pending),
    });
    expect(pendingIssue?.severity).toBe("warning");

    const bitcoin = wrapOtsProof(HASH, concatBytes(PENDING_TAG, BITCOIN_TAG));
    const tagged = await verifyTimestampProof(HASH, {
      status: "submitted",
      method: "opentimestamps",
      proofBase64: bytesToBase64(bitcoin),
    });
    expect(tagged?.severity).toBe("warning");
    expect(tagged?.message).toMatch(/unverified, check externally/i);

    const labeledConfirmed = await verifyTimestampProof(HASH, {
      status: "confirmed",
      method: "opentimestamps",
      proofBase64: bytesToBase64(bitcoin),
    });
    expect(labeledConfirmed?.severity).toBe("warning");
    expect(labeledConfirmed?.message).toMatch(/unverified/i);

    const swapped = await verifyTimestampProof(OTHER, {
      status: "submitted",
      method: "opentimestamps",
      proofBase64: bytesToBase64(pending),
    });
    expect(swapped?.severity).toBe("break");
  });

  it("does not accept a raw substring of the hash as a timestamp", async () => {
    const issue = await verifyTimestampProof(HASH, {
      status: "submitted",
      method: "opentimestamps",
      proofBase64: bytesToBase64(hexToBytes(HASH)),
    });
    expect(issue?.severity).toBe("break");
  });
});

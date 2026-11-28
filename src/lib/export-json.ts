import { canonicalize } from "./canonical";
import { sha256Hex } from "./hash";
import type { Child, IntegrityReport, SealedEntry } from "./types";

export interface VerificationExport {
  version: 1;
  kind: "truestatement-verification";
  generatedAt: string;
  owner: string;
  children: { id: string; name: string }[];
  integrity: {
    ok: boolean;
    checkedAt: string;
    entryCount: number;
    headHash: string | null;
    breaks: IntegrityReport["breaks"];
    warnings: IntegrityReport["warnings"];
  };
  entries: Array<{
    id: string;
    occurredAt: string;
    sealedAt: string;
    hash: string;
    prevHash: string | null;
    category: string;
    body: string;
    incident: boolean;
    isImport: boolean;
    childIds: string[];
    people: SealedEntry["payload"]["people"];
    place?: string;
    correctsId?: string;
    attestation?: SealedEntry["payload"]["attestation"];
    attachments: Array<{
      id: string;
      name: string;
      mimeType: string;
      size: number;
      sha256: string;
      kind: string;
      durationSeconds?: number;
    }>;
    timestamp: SealedEntry["timestamp"];
  }>;
}

export async function buildVerificationExport(opts: {
  entries: SealedEntry[];
  children: Child[];
  owner: string;
  generatedAt: string;
  report: IntegrityReport;
}): Promise<{ payload: VerificationExport; json: string; hash: string }> {
  const payload: VerificationExport = {
    version: 1,
    kind: "truestatement-verification",
    generatedAt: opts.generatedAt,
    owner: opts.owner,
    children: opts.children.map((child) => ({ id: child.id, name: child.name })),
    integrity: {
      ok: opts.report.ok,
      checkedAt: opts.generatedAt,
      entryCount: opts.report.entryCount,
      headHash: opts.report.headHash,
      breaks: opts.report.breaks,
      warnings: opts.report.warnings,
    },
    entries: opts.entries.map((entry) => ({
      id: entry.payload.id,
      occurredAt: entry.payload.occurredAt,
      sealedAt: entry.sealedAt,
      hash: entry.hash,
      prevHash: entry.prevHash,
      category: entry.payload.category,
      body: entry.payload.body,
      incident: entry.payload.incident,
      isImport: entry.payload.isImport,
      childIds: entry.payload.childIds,
      people: entry.payload.people,
      place: entry.payload.place,
      correctsId: entry.payload.correctsId,
      attestation: entry.payload.attestation,
      attachments: entry.attachments.map((file) => ({
        id: file.id,
        name: file.name,
        mimeType: file.mimeType,
        size: file.size,
        sha256: file.sha256,
        kind: file.kind,
        durationSeconds: file.durationSeconds,
      })),
      timestamp: entry.timestamp,
    })),
  };
  const json = canonicalize(payload);
  const hash = await sha256Hex(json);
  return { payload, json, hash };
}

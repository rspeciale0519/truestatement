export const CATEGORIES = [
  "pickup_dropoff",
  "school",
  "activities",
  "communication",
  "milestones",
  "medical",
  "expenses",
  "incidents",
  "other",
] as const;

export type Category = (typeof CATEGORIES)[number];

export const CATEGORY_LABELS: Record<Category, string> = {
  pickup_dropoff: "Pickup and dropoff",
  school: "School",
  activities: "Activities",
  communication: "Communication",
  milestones: "Milestones",
  medical: "Medical",
  expenses: "Expenses",
  incidents: "Incidents",
  other: "Other",
};

export const PERSON_ROLES = [
  "Co-parent",
  "Teacher",
  "Coach",
  "Doctor",
  "Relative",
  "Witness",
  "Other",
] as const;

export type PersonRole = (typeof PERSON_ROLES)[number];

export type TimestampStatus = "pending" | "submitted" | "confirmed" | "failed";
export type TimestampMethod = "opentimestamps" | "rfc3161";

export interface Person {
  name: string;
  role: PersonRole | string;
}

export type AttachmentKind =
  | "audio"
  | "image"
  | "pdf"
  | "spreadsheet"
  | "document"
  | "other";

export interface AttachmentMeta {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  sha256: string;
  kind: AttachmentKind;
  /** Filesystem last-modified, if the device provided one. Treated as unverified. */
  fileDate?: string;
  fileDateUnverified: true;
  /** Duration in seconds for audio, when it can be read. */
  durationSeconds?: number;
}

export interface Attestation {
  statement: string;
  signerName: string;
  occurredAt: string;
  sealedAt: string;
  gapMs: number;
}

export interface EntryPayload {
  id: string;
  body: string;
  category: Category;
  childIds: string[];
  people: Person[];
  occurredAt: string;
  place?: string;
  incident: boolean;
  isImport: boolean;
  importSource?: string;
  attachmentIds: string[];
  correctsId?: string;
  attestation?: Attestation;
}

export interface TimestampProof {
  status: TimestampStatus;
  method?: TimestampMethod;
  proofBase64?: string;
  submittedAt?: string;
  error?: string;
}

export interface SealedEntry {
  payload: EntryPayload;
  attachments: AttachmentMeta[];
  prevHash: string | null;
  hash: string;
  sealedAt: string;
  timestamp: TimestampProof;
}

export interface Child {
  id: string;
  name: string;
  bornOn?: string;
}

export interface Draft {
  id: string;
  body: string;
  category: Category;
  childIds: string[];
  people: Person[];
  occurredAt: string;
  place: string;
  incident: boolean;
  isImport: boolean;
  importSource: string;
  attachments: AttachmentMeta[];
  correctsId?: string;
  updatedAt: string;
}

export type Appearance = "system" | "light" | "dark";

export interface Settings {
  displayName: string;
  syncEnabled: boolean;
  lastSyncAt?: string;
  timestampPref: TimestampMethod;
  appearance?: Appearance;
}

export interface VaultMeta {
  vaultId: string;
  saltBase64: string;
  iterations: number;
  verifierIvBase64: string;
  verifierCtBase64: string;
  createdAt: string;
  /** True once records are AES-GCM bound with AAD. Missing on pre-AAD vaults. */
  aadBound?: boolean;
}

export interface IntegrityIssue {
  severity: "break" | "warning";
  entryId?: string;
  message: string;
}

export interface IntegrityReport {
  ok: boolean;
  entryCount: number;
  breaks: IntegrityIssue[];
  warnings: IntegrityIssue[];
  headHash: string | null;
}

export interface BackupFile {
  version: 1;
  vaultId: string;
  kdf: {
    name: "PBKDF2";
    hash: "SHA-256";
    iterations: number;
    saltBase64: string;
  };
  ivBase64: string;
  ciphertextBase64: string;
  /** Present on backups encrypted with AAD. */
  aad?: true;
}

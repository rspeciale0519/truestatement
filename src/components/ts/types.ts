import type { LucideIcon } from "lucide-react";
import {
  Bike,
  Car,
  Ellipsis,
  Flag,
  MessageSquareText,
  Receipt,
  School,
  Stethoscope,
  TriangleExclamationPoint,
} from "lucide-react";
import { BACKDATE_GRACE_MS } from "@/lib/attestation";
import type { Category } from "@/lib/types";

export type CategoryId = Category;

export interface CategoryDef {
  id: CategoryId;
  label: string;
  icon: LucideIcon;
}

/** Order matters: it is the order of the picker. */
export const CATEGORIES: readonly CategoryDef[] = [
  { id: "pickup_dropoff", label: "Pickup and dropoff", icon: Car },
  { id: "school", label: "School", icon: School },
  { id: "activities", label: "Activities", icon: Bike },
  { id: "communication", label: "Communication", icon: MessageSquareText },
  { id: "milestones", label: "Milestones", icon: Flag },
  { id: "medical", label: "Medical", icon: Stethoscope },
  { id: "expenses", label: "Expenses", icon: Receipt },
  { id: "incidents", label: "Incidents", icon: TriangleExclamationPoint },
  { id: "other", label: "Other", icon: Ellipsis },
] as const;

export const categoryById = (id: CategoryId): CategoryDef =>
  CATEGORIES.find((c) => c.id === id) ?? CATEGORIES[CATEGORIES.length - 1];

export interface Child {
  id: string;
  name: string;
}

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
export interface Person {
  id: string;
  name: string;
  role: PersonRole | string;
}

export type AttachmentKind = "audio" | "image" | "pdf" | "sheet" | "doc";
export interface Attachment {
  id: string;
  kind: AttachmentKind;
  name: string;
  size: number;
  durationSec?: number;
  previewUrl?: string;
  pages?: number;
}

/** Independent timestamp state. "submitted" is shown as pending; "failed" is a quiet warning. */
export type TimestampStatus = "confirmed" | "pending" | "submitted" | "failed" | "none";

export interface Amendment {
  id: string;
  recordedAt: string;
  text: string;
  reason: string;
  hash: string;
}

export interface Entry {
  id: string;
  occurredAt: string;
  recordedAt: string;
  sealedAt?: string;
  category: CategoryId;
  childIds: string[];
  people: Person[];
  place?: string;
  incident: boolean;
  text: string;
  attachments: Attachment[];
  source: "app" | "import";
  timestamp: TimestampStatus;
  hash: string;
  attestedBy?: string;
  amendments?: Amendment[];
}

export const isRecordedLater = (e: Pick<Entry, "occurredAt" | "recordedAt">): boolean =>
  new Date(e.recordedAt).getTime() - new Date(e.occurredAt).getTime() > BACKDATE_GRACE_MS;

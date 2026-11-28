import type { Draft } from "./types";

export function emptyDraft(correctsId?: string): Draft {
  return {
    id: crypto.randomUUID(),
    body: "",
    category: "other",
    childIds: [],
    people: [],
    occurredAt: new Date().toISOString(),
    place: "",
    incident: false,
    isImport: false,
    importSource: "",
    attachments: [],
    correctsId,
    updatedAt: new Date().toISOString(),
  };
}

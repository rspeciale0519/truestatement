"use client";

import { use, useState } from "react";
import { useRouter } from "next/navigation";
import { AttachmentPreview } from "@/components/AttachmentList";
import { useVault } from "@/components/VaultContext";
import { Badge, Button, Card, Hint, Page } from "@/components/ui";
import { emptyDraft } from "@/lib/draft";
import { categoryLabel, formatLocal, timestampLabel } from "@/lib/format";

export default function EntryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const { entries, children, persistDraft, exportPdf } = useVault();
  const entry = entries.find((item) => item.payload.id === id);
  const [message, setMessage] = useState<string | null>(null);

  if (!entry) {
    return (
      <Page title="Entry">
        <p className="text-sm text-muted">This entry is not on this device.</p>
      </Page>
    );
  }
  const sealed = entry;

  async function onExport() {
    const bytes = await exportPdf([sealed]);
    const blob = new Blob([bytes as BlobPart], { type: "application/pdf" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `truestatement-${sealed.payload.id.slice(0, 8)}.pdf`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function onCorrect() {
    await persistDraft({
      ...emptyDraft(sealed.payload.id),
      body: sealed.payload.body,
      category: sealed.payload.category,
      childIds: sealed.payload.childIds,
      people: sealed.payload.people,
      occurredAt: sealed.payload.occurredAt,
      place: sealed.payload.place ?? "",
      incident: sealed.payload.incident,
      isImport: false,
      importSource: "",
    });
    router.push("/log");
  }

  const childNames = entry.payload.childIds
    .map((childId) => children.find((c) => c.id === childId)?.name)
    .filter(Boolean)
    .join(", ");

  return (
    <Page title="Sealed entry">
      <Card>
        <p className="text-sm text-muted">{formatLocal(entry.payload.occurredAt)}</p>
        <p className="mt-2 whitespace-pre-wrap">{entry.payload.body}</p>
        <div className="mt-3 flex flex-wrap gap-1">
          <Badge>{categoryLabel(entry.payload.category)}</Badge>
          {entry.payload.attestation && <Badge tone="warn">Recorded later</Badge>}
          {entry.payload.incident && <Badge tone="danger">Incident</Badge>}
          {entry.payload.isImport && <Badge>Import</Badge>}
          <Badge tone="accent">{timestampLabel(entry.timestamp.status)}</Badge>
        </div>
        {childNames && <p className="mt-2 text-sm">Child: {childNames}</p>}
        {entry.payload.place && <p className="text-sm">Place: {entry.payload.place}</p>}
        {entry.payload.people.map((person) => (
          <p key={person.name} className="text-sm">
            {person.name} · {person.role}
          </p>
        ))}
      </Card>
      {entry.payload.attestation && (
        <Card>
          <h2 className="mb-2 font-medium">Recorded later</h2>
          <p className="text-sm">{entry.payload.attestation.statement}</p>
          <p className="mt-2 text-sm text-muted">Signed {entry.payload.attestation.signerName}</p>
        </Card>
      )}
      {entry.attachments.map((attachment) => (
        <AttachmentPreview key={attachment.id} attachment={attachment} />
      ))}
      <Hint>Hash {entry.hash}</Hint>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="secondary" onClick={() => void onCorrect()}>
          Add correction
        </Button>
        <Button
          type="button"
          variant="secondary"
          onClick={() =>
            void onExport().catch((err) => setMessage(err instanceof Error ? err.message : "Export failed"))
          }
        >
          Export PDF
        </Button>
      </div>
      {message && <p className="text-sm text-danger">{message}</p>}
    </Page>
  );
}

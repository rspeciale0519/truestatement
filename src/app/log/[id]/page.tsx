"use client";

import { use, useState } from "react";
import { useRouter } from "next/navigation";
import { AttachmentPreview } from "@/components/AttachmentList";
import { TimelineView } from "@/components/TimelineView";
import { useVault } from "@/components/VaultContext";
import { emptyDraft } from "@/lib/draft";
import { correctionsOf, toUiEntry } from "@/lib/ui-entry";
import { AmendmentView } from "@/components/ts/AmendmentView";
import { Badge } from "@/components/ts/Badge";
import { Button } from "@/components/ts/Button";
import { TimestampLine } from "@/components/ts/EntryCard";
import { ScreenTitle, TopBar } from "@/components/ts/TopBar";
import { categoryById } from "@/components/ts/types";
import { fmtStamp, groupHash } from "@/components/ts/format";
import { SealMark } from "@/components/ts/SealMark";

export default function EntryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const { entries, children, persistDraft, exportRecord, retryTimestamp } = useVault();
  const entry = entries.find((item) => item.payload.id === id);
  const [message, setMessage] = useState<string | null>(null);

  if (!entry) {
    return (
      <div className="px-gutter py-6">
        <TopBar title="Entry" onBack={() => router.push("/")} />
        <p className="text-sm text-ink-2">This entry is not on this device.</p>
      </div>
    );
  }
  const sealed = entry;
  const corrections = correctionsOf(entries, sealed.payload.id);
  const ui = toUiEntry(sealed, corrections);
  const cat = categoryById(ui.category);

  async function onExport() {
    const { pdf, json } = await exportRecord([sealed, ...corrections]);
    download(pdf, `truestatement-${sealed.payload.id.slice(0, 8)}.pdf`, "application/pdf");
    download(json, `truestatement-${sealed.payload.id.slice(0, 8)}.json`, "application/json");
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

  const childNames = sealed.payload.childIds
    .map((childId) => children.find((c) => c.id === childId)?.name)
    .filter(Boolean)
    .join(" and ");

  const detail = (
    <article className="flex flex-col gap-5 px-gutter pb-10">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm text-ink-2 tnum">{fmtStamp(sealed.payload.occurredAt)}</p>
          <p className="mt-1 flex items-center gap-1.5 text-base font-semibold text-ink">
            <cat.icon size={16} aria-hidden />
            {cat.label}
          </p>
        </div>
        <SealMark size={36} />
      </div>
      <p className="record-text text-lg text-ink">{sealed.payload.body}</p>
      <div className="flex flex-wrap gap-1.5">
        {sealed.payload.incident && <Badge kind="incident" />}
        {sealed.payload.attestation && <Badge kind="later" />}
        {sealed.payload.isImport && <Badge kind="import" />}
        {corrections.length > 0 && <Badge kind="amended" />}
      </div>
      <dl className="grid grid-cols-[7rem_1fr] gap-y-2 text-sm">
        {childNames && (
          <>
            <dt className="text-ink-2">Child</dt>
            <dd>{childNames}</dd>
          </>
        )}
        {sealed.payload.place && (
          <>
            <dt className="text-ink-2">Place</dt>
            <dd>{sealed.payload.place}</dd>
          </>
        )}
        {sealed.payload.people.map((person) => (
          <span key={person.name} className="contents">
            <dt className="text-ink-2">{person.role}</dt>
            <dd>{person.name}</dd>
          </span>
        ))}
      </dl>
      {corrections.length > 0 && (
        <AmendmentView
          original={{ text: sealed.payload.body, sealedAt: sealed.sealedAt, hash: sealed.hash }}
          amendments={ui.amendments ?? []}
        />
      )}
      {sealed.payload.attestation && (
        <section className="rounded-sheet bg-sheet p-4 shadow-sheet">
          <h2 className="text-base font-semibold text-ink">Recorded later</h2>
          <p className="mt-2 text-sm text-ink-2">{sealed.payload.attestation.statement}</p>
          <p className="record-text mt-2 text-base italic text-ink">{sealed.payload.attestation.signerName}</p>
        </section>
      )}
      {sealed.attachments.map((attachment) => (
        <AttachmentPreview key={attachment.id} attachment={attachment} />
      ))}
      <TimestampLine
        status={ui.timestamp}
        onRetry={ui.timestamp === "failed" ? () => void retryTimestamp(sealed.hash) : undefined}
      />
      <p className="text-sm text-ink-2 tnum">SHA-256 {groupHash(sealed.hash, 8)}</p>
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
      {message && <p className="text-sm text-alert">{message}</p>}
    </article>
  );

  return (
    <div className="lg:grid lg:grid-cols-[minmax(320px,26rem)_1fr] lg:min-h-dvh">
      <div className="hidden lg:block lg:border-r lg:border-rule">
        <ScreenTitle>Log</ScreenTitle>
        <TimelineView selectedId={id} />
      </div>
      <div>
        <TopBar title="Entry" backLabel="Log" onBack={() => router.push("/")} />
        {detail}
      </div>
    </div>
  );
}

function download(data: Blob | Uint8Array, name: string, type: string) {
  const blob = data instanceof Blob ? data : new Blob([data as BlobPart], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

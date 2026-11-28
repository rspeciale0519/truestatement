"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { buildAttestation, requiresAttestation } from "@/lib/attestation";
import { FILE_ACCEPT } from "@/lib/files";
import type { Person } from "@/lib/types";
import { toUiAttachment } from "@/lib/ui-entry";
import { useVault } from "./VaultContext";
import { AttachmentPreview } from "./AttachmentList";
import { AttestationBlock, attestationValid } from "./ts/AttestationBlock";
import { AttachmentPicker } from "./ts/Attachments";
import { Button } from "./ts/Button";
import { CategoryPicker } from "./ts/CategoryPicker";
import { ChildPicker } from "./ts/ChildPicker";
import { DateTimeField } from "./ts/DateTimeField";
import { StatementInput, Switch, TextInput } from "./ts/Field";
import { PeopleWithRoles } from "./ts/PeopleWithRoles";
import { SealAnimation } from "./ts/SealAnimation";
import { TopBar } from "./ts/TopBar";
import { PERSON_ROLES, type CategoryId, type PersonRole } from "./ts/types";

export function EntryForm({ onSealed }: { onSealed?: () => void }) {
  const router = useRouter();
  const { draft, persistDraft, addFiles, removeFile, children, seal } = useVault();
  const [step, setStep] = useState<"compose" | "review" | "sealed">("compose");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [attested, setAttested] = useState({ confirmed: false, name: "" });
  const [sealedMeta, setSealedMeta] = useState<{ hash: string; sealedAt: Date; body: string } | null>(null);
  const audioRef = useRef<HTMLInputElement>(null);
  const photoRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const sealedAt = useMemo(() => {
    void draft?.occurredAt;
    void draft?.correctsId;
    return new Date();
  }, [draft?.occurredAt, draft?.correctsId]);

  useEffect(() => {
    if (step !== "sealed") return;
    const timer = window.setTimeout(() => onSealed?.(), 1800);
    return () => window.clearTimeout(timer);
  }, [step, onSealed]);

  if (step === "sealed" && sealedMeta) {
    return (
      <div className="px-gutter py-6">
        <SealAnimation
          hash={sealedMeta.hash}
          sealedAt={sealedMeta.sealedAt}
          onDone={() => (onSealed ? onSealed() : router.push("/"))}
        >
          <div className="rounded-sheet bg-sheet p-4 shadow-sheet">
            <p className="record-text text-base text-ink">{sealedMeta.body}</p>
          </div>
        </SealAnimation>
      </div>
    );
  }

  if (!draft) {
    return <p className="px-gutter text-sm text-ink-2">Loading draft…</p>;
  }
  const form = draft;
  const occurredAt = new Date(form.occurredAt);
  const needsAttestation = requiresAttestation({
    occurredAt,
    sealedAt,
    correctsId: form.correctsId,
  });

  async function update<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setError(null);
    await persistDraft({ ...form, [key]: value, updatedAt: new Date().toISOString() });
  }

  async function onFiles(list: FileList | null) {
    if (!list?.length) return;
    try {
      await addFiles(Array.from(list));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add files");
    }
  }

  async function onSeal() {
    setError(null);
    if (needsAttestation && !attestationValid(attested)) {
      setError("Confirm the attestation before sealing.");
      return;
    }
    setBusy(true);
    try {
      const attestation = needsAttestation
        ? buildAttestation({ signerName: attested.name, occurredAt, sealedAt })
        : undefined;
      const sealed = await seal(attestation);
      setSealedMeta({ hash: sealed.hash, sealedAt: new Date(sealed.sealedAt), body: sealed.payload.body });
      setStep("sealed");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not seal");
    } finally {
      setBusy(false);
    }
  }

  if (step === "review") {
    return (
      <>
        <TopBar title="Review" backLabel="Edit" onBack={() => setStep("compose")} />
        <div className="flex flex-col gap-5 px-gutter pb-10">
          <p className="record-text text-lg text-ink">{form.body}</p>
          {needsAttestation && (
            <AttestationBlock
              occurredAt={occurredAt}
              recordedAt={sealedAt}
              value={attested}
              onChange={setAttested}
            />
          )}
          {error && <p className="text-sm text-alert">{error}</p>}
          <Button
            variant="seal"
            block
            disabled={busy}
            data-testid="seal-entry"
            className="min-h-[52px]"
            onClick={() => void onSeal()}
          >
            {busy ? "Sealing" : "Seal entry"}
          </Button>
        </div>
      </>
    );
  }

  return (
    <>
      <TopBar title={form.correctsId ? "Correction" : "New entry"} backLabel="Log" onBack={() => router.push("/")} />
      <form
        className="flex flex-col gap-6 px-gutter pb-10"
        onSubmit={(e) => {
          e.preventDefault();
          setStep("review");
        }}
      >
        <StatementInput
          label="What happened"
          required
          value={form.body}
          onChange={(e) => void update("body", e.target.value)}
          data-testid="entry-body"
        />
        <CategoryPicker value={form.category as CategoryId} onChange={(id) => void update("category", id)} />
        {children.length > 0 && (
          <ChildPicker kids={children} value={form.childIds} onChange={(ids) => void update("childIds", ids)} />
        )}
        <DateTimeField
          value={occurredAt}
          onChange={(date) => void update("occurredAt", date.toISOString())}
        />
        <span data-testid="entry-when" className="sr-only">
          {form.occurredAt}
        </span>
        <TextInput label="Place (optional)" value={form.place} onChange={(e) => void update("place", e.target.value)} />
        <Switch
          checked={form.incident}
          onChange={(v) => void update("incident", v)}
          label="Incident"
          description="Mark this if someone was hurt, threatened, or a boundary was crossed."
        />
        <Switch
          checked={form.isImport}
          onChange={(v) => void update("isImport", v)}
          label="Imported"
          description="Pasted thread, screenshot, or a note written elsewhere."
        />
        {form.isImport && (
          <TextInput
            label="Import source"
            value={form.importSource}
            onChange={(e) => void update("importSource", e.target.value)}
          />
        )}
        <PeopleWithRoles
          people={form.people.map((person, index) => ({
            id: String(index),
            name: person.name,
            role: (PERSON_ROLES.includes(person.role as PersonRole) ? person.role : "Other") as PersonRole,
          }))}
          onChange={(next) =>
            void update(
              "people",
              next.map((person): Person => ({ name: person.name, role: person.role })),
            )
          }
        />
        <input ref={audioRef} type="file" accept="audio/*" capture="user" className="hidden" onChange={(e) => void onFiles(e.target.files)} />
        <input ref={photoRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => void onFiles(e.target.files)} />
        <input
          ref={fileRef}
          type="file"
          multiple
          accept={FILE_ACCEPT}
          className="hidden"
          data-testid="entry-files"
          onChange={(e) => void onFiles(e.target.files)}
        />
        <AttachmentPicker
          files={form.attachments.map((file) => toUiAttachment(file))}
          onRecord={() => audioRef.current?.click()}
          onPhoto={() => photoRef.current?.click()}
          onFile={() => fileRef.current?.click()}
          onRemove={(id) => void removeFile(id)}
        />
        {form.attachments.map((attachment) => (
          <AttachmentPreview key={attachment.id} attachment={attachment} onRemove={() => void removeFile(attachment.id)} />
        ))}
        {error && <p className="text-sm text-alert">{error}</p>}
        <Button type="submit" variant="seal" block data-testid="review-and-seal" className="min-h-[52px]">
          Review and seal
        </Button>
      </form>
    </>
  );
}

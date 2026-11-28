"use client";

import { useMemo, useState } from "react";
import { buildAttestation, buildAttestationStatement, requiresAttestation } from "@/lib/attestation";
import { CATEGORIES, PERSON_ROLES, type Person } from "@/lib/types";
import { categoryLabel, toDatetimeLocalValue, fromDatetimeLocalValue } from "@/lib/format";
import { FILE_ACCEPT } from "@/lib/files";
import { useVault } from "./VaultContext";
import { AttachmentMetaNote, AttachmentPreview } from "./AttachmentList";
import { Button, Card, Hint, Input, Label, Select, Textarea } from "./ui";

export function EntryForm({ onSealed }: { onSealed?: () => void }) {
  const { draft, persistDraft, addFiles, removeFile, children, seal } = useVault();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [attested, setAttested] = useState(false);
  const [signer, setSigner] = useState("");
  const sealedAt = useMemo(() => {
    void draft?.occurredAt;
    void draft?.correctsId;
    return new Date();
  }, [draft?.occurredAt, draft?.correctsId]);

  if (!draft) {
    return <p className="text-sm text-muted">Loading draft…</p>;
  }
  const form = draft;
  const occurredAt = new Date(form.occurredAt);
  const needsAttestation = requiresAttestation({
    occurredAt,
    sealedAt,
    correctsId: form.correctsId,
  });
  const statement = needsAttestation ? buildAttestationStatement(occurredAt, sealedAt) : "";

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

  function setPerson(index: number, patch: Partial<Person>) {
    const people = form.people.map((person, i) => (i === index ? { ...person, ...patch } : person));
    void update("people", people);
  }

  async function onSeal() {
    setError(null);
    setBusy(true);
    try {
      if (needsAttestation && !attested) {
        throw new Error("Confirm the attestation before sealing.");
      }
      const attestation = needsAttestation
        ? buildAttestation({ signerName: signer, occurredAt, sealedAt })
        : undefined;
      await seal(attestation);
      onSealed?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not seal");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        void onSeal();
      }}
    >
      <div>
        <Label>What happened</Label>
        <Textarea
          required
          rows={5}
          value={form.body}
          onChange={(e) => void update("body", e.target.value)}
          data-testid="entry-body"
        />
      </div>
      <div>
        <Label>Category</Label>
        <Select
          value={form.category}
          onChange={(e) => void update("category", e.target.value as typeof form.category)}
          data-testid="entry-category"
        >
          {CATEGORIES.map((category) => (
            <option key={category} value={category}>
              {categoryLabel(category)}
            </option>
          ))}
        </Select>
      </div>
      {children.length > 0 && (
        <fieldset className="flex flex-col gap-1">
          <Label>Child</Label>
          {children.map((child) => (
            <label key={child.id} className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={form.childIds.includes(child.id)}
                onChange={(e) => {
                  const childIds = e.target.checked
                    ? [...form.childIds, child.id]
                    : form.childIds.filter((id) => id !== child.id);
                  void update("childIds", childIds);
                }}
              />
              {child.name}
            </label>
          ))}
        </fieldset>
      )}
      <div>
        <Label>When</Label>
        <Input
          type="datetime-local"
          value={toDatetimeLocalValue(form.occurredAt)}
          onChange={(e) => void update("occurredAt", fromDatetimeLocalValue(e.target.value))}
          data-testid="entry-when"
        />
      </div>
      <div>
        <Label>Place (optional)</Label>
        <Input value={form.place} onChange={(e) => void update("place", e.target.value)} />
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={form.incident}
          onChange={(e) => void update("incident", e.target.checked)}
        />
        Incident
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={form.isImport}
          onChange={(e) => void update("isImport", e.target.checked)}
          data-testid="entry-import"
        />
        This is an import (pasted thread, screenshot, or similar)
      </label>
      {form.isImport && (
        <div>
          <Label>Import source</Label>
          <Input
            value={form.importSource}
            onChange={(e) => void update("importSource", e.target.value)}
          />
        </div>
      )}
      <div className="flex flex-col gap-2">
        <Label>People</Label>
        {form.people.map((person, index) => (
          <div key={index} className="flex gap-2">
            <Input
              placeholder="Name"
              value={person.name}
              onChange={(e) => setPerson(index, { name: e.target.value })}
            />
            <Select value={person.role} onChange={(e) => setPerson(index, { role: e.target.value })}>
              {PERSON_ROLES.map((role) => (
                <option key={role} value={role}>
                  {role}
                </option>
              ))}
            </Select>
          </div>
        ))}
        <Button
          type="button"
          variant="secondary"
          onClick={() => void update("people", [...form.people, { name: "", role: "parent" }])}
        >
          Add person
        </Button>
      </div>
      <div className="flex flex-col gap-2">
        <Label>Files (optional)</Label>
        <Input
          type="file"
          multiple
          accept={FILE_ACCEPT}
          onChange={(e) => void onFiles(e.target.files)}
          data-testid="entry-files"
        />
        <AttachmentMetaNote />
        {form.attachments.map((attachment) => (
          <AttachmentPreview
            key={attachment.id}
            attachment={attachment}
            onRemove={() => void removeFile(attachment.id)}
          />
        ))}
      </div>
      {needsAttestation && (
        <Card data-testid="attestation">
          <p className="mb-3 text-sm">{statement}</p>
          <label className="mb-3 flex items-start gap-2 text-sm">
            <input
              type="checkbox"
              checked={attested}
              onChange={(e) => setAttested(e.target.checked)}
              data-testid="attestation-check"
            />
            I have read this statement and attest that it is true.
          </label>
          <Label>Full name or initials</Label>
          <Input
            value={signer}
            onChange={(e) => setSigner(e.target.value)}
            data-testid="attestation-name"
          />
        </Card>
      )}
      {error && <p className="text-sm text-danger">{error}</p>}
      <Button type="submit" disabled={busy} data-testid="seal-entry">
        Seal entry
      </Button>
      <Hint>Sealing writes an append-only hash. Corrections are new entries beside the original.</Hint>
    </form>
  );
}

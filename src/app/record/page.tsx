"use client";

import { useMemo, useState } from "react";
import { Disclaimer } from "@/components/Disclaimer";
import { RestoreError } from "@/lib/restore";
import { useVault } from "@/components/VaultContext";
import { Button } from "@/components/ts/Button";
import { ScreenTitle } from "@/components/ts/TopBar";
import { TextInput } from "@/components/ts/Field";
import { CATEGORIES, type CategoryId } from "@/components/ts/types";
import { cn } from "@/components/ts/cn";
import { Check } from "lucide-react";

const PREVIEW_COUNT = 5;

export default function RecordPage() {
  const { entries, exportRecord, exportBackup, restoreBackup } = useVault();
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [selected, setSelected] = useState<CategoryId[]>(CATEGORIES.map((c) => c.id));
  const [expanded, setExpanded] = useState(false);
  const [passphrase, setPassphrase] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [pendingRestore, setPendingRestore] = useState<File | null>(null);

  const visible = expanded ? CATEGORIES : CATEGORIES.slice(0, PREVIEW_COUNT);

  const filtered = useMemo(() => {
    return entries.filter((entry) => {
      if (!selected.includes(entry.payload.category)) return false;
      const t = new Date(entry.payload.occurredAt).getTime();
      if (from && t < new Date(from).getTime()) return false;
      if (to && t > new Date(to).getTime() + 86400000) return false;
      return true;
    });
  }, [entries, selected, from, to]);

  function toggle(id: CategoryId) {
    setSelected((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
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

  async function onPdf() {
    setMessage(null);
    const { pdf, json } = await exportRecord(filtered);
    download(pdf, "truestatement-record.pdf", "application/pdf");
    download(json, "truestatement-record.json", "application/json");
  }

  async function onBackup() {
    setMessage(null);
    if (passphrase.length < 8) {
      setMessage("Enter the vault passphrase to encrypt the backup.");
      return;
    }
    const blob = await exportBackup(passphrase);
    download(blob, "truestatement-backup.json", "application/json");
  }

  async function onRestore(file: File | undefined, replace = false) {
    if (!file) return;
    if (passphrase.length < 8) {
      setMessage("Enter the passphrase for this backup.");
      return;
    }
    setMessage(null);
    try {
      await restoreBackup(passphrase, file, replace);
      setPendingRestore(null);
      setMessage("Backup restored.");
    } catch (error) {
      if (error instanceof RestoreError && error.code === "NEEDS_REPLACE") {
        setPendingRestore(file);
        setMessage(error.message);
        return;
      }
      setPendingRestore(null);
      setMessage(error instanceof Error ? error.message : "Could not restore this backup.");
    }
  }

  return (
    <div className="mx-auto max-w-lg">
      <ScreenTitle>Record</ScreenTitle>
      <div className="flex flex-col gap-6 px-gutter pb-10">
        <section className="rounded-sheet bg-sheet p-5 shadow-sheet">
          <h2 className="text-lg font-semibold text-ink">Export PDF</h2>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <label className="text-sm font-semibold text-ink">
              From
              <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="mt-1 block w-full" />
            </label>
            <label className="text-sm font-semibold text-ink">
              To
              <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="mt-1 block w-full" />
            </label>
          </div>
          <p className="mt-4 text-sm font-semibold text-ink">Categories</p>
          <ul className="mt-2 divide-y divide-rule">
            {visible.map((category) => {
              const on = selected.includes(category.id);
              return (
                <li key={category.id}>
                  <button
                    type="button"
                    onClick={() => toggle(category.id)}
                    className="flex min-h-touch w-full items-center justify-between gap-3 py-2 text-left"
                  >
                    <span className="flex items-center gap-2 text-base text-ink">
                      <category.icon size={16} aria-hidden />
                      {category.label}
                    </span>
                    <span
                      className={cn(
                        "grid h-6 w-6 place-items-center rounded-[6px] border-2",
                        on ? "border-ink bg-ink text-ink-on" : "border-edge",
                      )}
                    >
                      {on && <Check size={14} strokeWidth={3} />}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          {!expanded && (
            <button
              type="button"
              onClick={() => setExpanded(true)}
              className="mt-2 min-h-touch text-sm font-semibold text-ink underline underline-offset-4"
            >
              Show 4 more
            </button>
          )}
          <Button className="mt-4 min-h-[52px]" block onClick={() => void onPdf()} data-testid="export-pdf">
            Export PDF
          </Button>
          <p className="mt-2 text-sm text-ink-2">
            {filtered.length} {filtered.length === 1 ? "entry" : "entries"} in this range. A verification JSON
            ships with the PDF.
          </p>
        </section>

        <section className="rounded-sheet bg-sheet p-5 shadow-sheet">
          <h2 className="text-lg font-semibold text-ink">Encrypted backup</h2>
          <TextInput
            label="Passphrase"
            type="password"
            value={passphrase}
            onChange={(e) => setPassphrase(e.target.value)}
            data-testid="backup-passphrase"
          />
          <div className="mt-3 flex flex-wrap gap-2">
            <Button type="button" variant="secondary" onClick={() => void onBackup()} data-testid="export-backup">
              Download backup
            </Button>
            <label className="inline-flex min-h-touch cursor-pointer items-center rounded-control border border-edge px-4 text-sm font-semibold">
              Restore backup
              <input
                type="file"
                accept="application/json"
                className="hidden"
                onChange={(e) => void onRestore(e.target.files?.[0])}
              />
            </label>
          </div>
          {pendingRestore && (
            <div className="mt-3 rounded-control border border-alert bg-alert-wash p-3">
              <p className="text-sm text-ink">
                This backup is not a continuation of the current record. Restoring it will replace what is on this
                device.
              </p>
              <div className="mt-2 flex gap-2">
                <Button
                  variant="seal"
                  onClick={() => void onRestore(pendingRestore, true)}
                  data-testid="restore-replace"
                >
                  Replace this record
                </Button>
                <Button variant="secondary" onClick={() => setPendingRestore(null)}>
                  Keep current
                </Button>
              </div>
            </div>
          )}
          {message && <p className="mt-2 text-sm">{message}</p>}
          <p className="mt-2 text-sm text-ink-2">The backup is ciphertext. A forgotten passphrase means unrecoverable data.</p>
        </section>
        <Disclaimer />
      </div>
    </div>
  );
}

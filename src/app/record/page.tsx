"use client";

import { useMemo, useState } from "react";
import { Disclaimer } from "@/components/Disclaimer";
import { useVault } from "@/components/VaultContext";
import { Button, Card, Hint, Input, Label, Page } from "@/components/ui";
import { CATEGORIES, type Category } from "@/lib/types";
import { categoryLabel } from "@/lib/format";

export default function RecordPage() {
  const { entries, exportPdf, exportBackup, restoreBackup } = useVault();
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [selected, setSelected] = useState<Category[]>([...CATEGORIES]);
  const [passphrase, setPassphrase] = useState("");
  const [message, setMessage] = useState<string | null>(null);

  const filtered = useMemo(() => {
    return entries.filter((entry) => {
      if (!selected.includes(entry.payload.category)) return false;
      const t = new Date(entry.payload.occurredAt).getTime();
      if (from && t < new Date(from).getTime()) return false;
      if (to && t > new Date(to).getTime() + 86400000) return false;
      return true;
    });
  }, [entries, selected, from, to]);

  function download(bytes: Blob, name: string) {
    const url = URL.createObjectURL(bytes);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function onPdf() {
    setMessage(null);
    const bytes = await exportPdf(filtered);
    download(new Blob([bytes as BlobPart], { type: "application/pdf" }), "truestatement-record.pdf");
  }

  async function onBackup() {
    setMessage(null);
    if (passphrase.length < 8) {
      setMessage("Enter the vault passphrase to encrypt the backup.");
      return;
    }
    const blob = await exportBackup(passphrase);
    download(blob, "truestatement-backup.json");
  }

  async function onRestore(file: File | undefined) {
    if (!file) return;
    if (passphrase.length < 8) {
      setMessage("Enter the passphrase for this backup.");
      return;
    }
    await restoreBackup(passphrase, file);
    setMessage("Backup restored.");
  }

  return (
    <Page title="Record">
      <Card>
        <h2 className="mb-3 font-medium">PDF export</h2>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <Label>From</Label>
            <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          </div>
          <div>
            <Label>To</Label>
            <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          </div>
        </div>
        <fieldset className="mt-3 grid grid-cols-2 gap-1">
          {CATEGORIES.map((category) => (
            <label key={category} className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={selected.includes(category)}
                onChange={(e) =>
                  setSelected((current) =>
                    e.target.checked ? [...current, category] : current.filter((c) => c !== category),
                  )
                }
              />
              {categoryLabel(category)}
            </label>
          ))}
        </fieldset>
        <Button className="mt-3" type="button" onClick={() => void onPdf()} data-testid="export-pdf">
          Export PDF
        </Button>
        <Hint>{filtered.length} entries in this range. Images are embedded; other files are listed with hashes.</Hint>
      </Card>
      <Card>
        <h2 className="mb-3 font-medium">Encrypted backup</h2>
        <Label>Passphrase</Label>
        <Input
          type="password"
          value={passphrase}
          onChange={(e) => setPassphrase(e.target.value)}
          data-testid="backup-passphrase"
        />
        <div className="mt-3 flex flex-wrap gap-2">
          <Button type="button" variant="secondary" onClick={() => void onBackup()} data-testid="export-backup">
            Download backup
          </Button>
          <label className="inline-flex cursor-pointer items-center rounded-full border border-border px-4 py-2 text-sm">
            Restore backup
            <input
              type="file"
              accept="application/json"
              className="hidden"
              onChange={(e) => void onRestore(e.target.files?.[0])}
            />
          </label>
        </div>
        {message && <p className="mt-2 text-sm">{message}</p>}
        <Hint>The backup is ciphertext. A forgotten passphrase means unrecoverable data.</Hint>
      </Card>
      <Disclaimer />
    </Page>
  );
}

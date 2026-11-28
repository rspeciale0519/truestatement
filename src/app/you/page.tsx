"use client";

import { useState } from "react";
import { Disclaimer } from "@/components/Disclaimer";
import { IntegrityPanel } from "@/components/IntegrityPanel";
import { useVault } from "@/components/VaultContext";
import { Button, Card, Hint, Input, Label, Page, Select } from "@/components/ui";
import type { TimestampMethod } from "@/lib/types";

export default function YouPage() {
  const { children, addChild, removeChild, settings, saveSettings, lock, syncNow, meta } = useVault();
  const [name, setName] = useState("");
  const [syncPass, setSyncPass] = useState("");
  const [syncMessage, setSyncMessage] = useState<string | null>(null);

  return (
    <Page title="You">
      <Card>
        <h2 className="mb-3 font-medium">Children</h2>
        <ul className="mb-3 flex flex-col gap-2">
          {children.map((child) => (
            <li key={child.id} className="flex items-center justify-between gap-2 text-sm">
              <span>{child.name}</span>
              <button type="button" className="text-danger" onClick={() => void removeChild(child.id)}>
                Remove
              </button>
            </li>
          ))}
        </ul>
        <div className="flex gap-2">
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Name"
            data-testid="child-name"
          />
          <Button
            type="button"
            variant="secondary"
            data-testid="add-child"
            onClick={() => {
              if (!name.trim()) return;
              void addChild(name.trim());
              setName("");
            }}
          >
            Add
          </Button>
        </div>
      </Card>
      <IntegrityPanel />
      <Card>
        <h2 className="mb-3 font-medium">Sync</h2>
        <label className="mb-3 flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={settings.syncEnabled}
            onChange={(e) => void saveSettings({ ...settings, syncEnabled: e.target.checked })}
          />
          Keep an encrypted online copy (optional)
        </label>
        <Label>Timestamp method</Label>
        <Select
          value={settings.timestampPref}
          onChange={(e) =>
            void saveSettings({ ...settings, timestampPref: e.target.value as TimestampMethod })
          }
        >
          <option value="opentimestamps">OpenTimestamps (free, no API key)</option>
          <option value="rfc3161">RFC 3161 TSA (if configured)</option>
        </Select>
        {settings.syncEnabled && (
          <div className="mt-3 flex flex-col gap-2">
            <Label>Passphrase (re-encrypts the copy)</Label>
            <Input type="password" value={syncPass} onChange={(e) => setSyncPass(e.target.value)} />
            <Button
              type="button"
              variant="secondary"
              onClick={() =>
                void syncNow(syncPass)
                  .then(setSyncMessage)
                  .catch((err) => setSyncMessage(err instanceof Error ? err.message : "Sync failed"))
              }
            >
              Sync now
            </Button>
            {settings.lastSyncAt && <Hint>Last sync {settings.lastSyncAt}</Hint>}
          </div>
        )}
        {syncMessage && <p className="mt-2 text-sm">{syncMessage}</p>}
        <Hint>
          Sync stores ciphertext and hashes only. It is off by default. The app works fully offline. Vault{" "}
          {meta?.vaultId ?? "—"}.
        </Hint>
      </Card>
      <Card>
        <h2 className="mb-2 font-medium">This device</h2>
        <p className="mb-3 text-sm">{settings.displayName || "Unnamed"}</p>
        <Button type="button" variant="secondary" onClick={lock}>
          Lock
        </Button>
      </Card>
      <Disclaimer />
    </Page>
  );
}

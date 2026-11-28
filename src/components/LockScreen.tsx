"use client";

import { useState } from "react";
import { useVault } from "./VaultContext";
import { Button, Card, Hint, Input, Label } from "./ui";
import { Disclaimer } from "./Disclaimer";

export function LockScreen() {
  const { status, setup, unlock, error } = useVault();
  const isSetup = status === "setup";
  const [displayName, setDisplayName] = useState("");
  const [passphrase, setPassphrase] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setLocalError(null);
    if (passphrase.length < 8) {
      setLocalError("Use at least 8 characters.");
      return;
    }
    if (isSetup && passphrase !== confirm) {
      setLocalError("Passphrases do not match.");
      return;
    }
    setBusy(true);
    try {
      if (isSetup) {
        await setup(passphrase, displayName);
      } else {
        await unlock(passphrase);
      }
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : "Could not continue");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-6 p-6">
      <div>
        <p className="text-sm text-muted">Private record</p>
        <h1 className="text-2xl font-semibold">TrueStatement</h1>
      </div>
      <Card>
        <form className="flex flex-col gap-3" onSubmit={onSubmit}>
          {isSetup ? (
            <>
              <div>
                <Label>Your name</Label>
                <Input
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  autoComplete="name"
                  data-testid="setup-name"
                />
              </div>
              <div>
                <Label>Passphrase</Label>
                <Input
                  type="password"
                  value={passphrase}
                  onChange={(e) => setPassphrase(e.target.value)}
                  autoComplete="new-password"
                  data-testid="passphrase"
                />
              </div>
              <div>
                <Label>Confirm passphrase</Label>
                <Input
                  type="password"
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  autoComplete="new-password"
                  data-testid="passphrase-confirm"
                />
              </div>
            </>
          ) : (
            <div>
              <Label>Passphrase</Label>
              <Input
                type="password"
                value={passphrase}
                onChange={(e) => setPassphrase(e.target.value)}
                autoComplete="current-password"
                data-testid="passphrase"
              />
            </div>
          )}
          {(localError || error) && <p className="text-sm text-danger">{localError || error}</p>}
          <Button type="submit" disabled={busy} data-testid="unlock">
            {isSetup ? "Create vault" : "Unlock"}
          </Button>
        </form>
      </Card>
      <Hint>
        {isSetup
          ? "This passphrase derives the encryption key on this device. If you forget it, the records cannot be recovered."
          : "Unlock to read sealed records stored on this device."}
      </Hint>
      <Disclaimer />
    </main>
  );
}

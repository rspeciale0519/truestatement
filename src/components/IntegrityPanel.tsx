"use client";

import { useState } from "react";
import { useVault } from "./VaultContext";
import { Button, Card, Hint } from "./ui";

export function IntegrityPanel() {
  const { runIntegrity, integrity } = useVault();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run() {
    setBusy(true);
    setError(null);
    try {
      await runIntegrity();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Check failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-medium">Integrity</h2>
        <Button type="button" variant="secondary" onClick={() => void run()} disabled={busy} data-testid="integrity-check">
          Check integrity
        </Button>
      </div>
      {integrity && (
        <div className="mt-3" data-testid="integrity-result">
          {integrity.ok ? (
            <p className="text-sm">
              Chain intact · {integrity.entryCount} {integrity.entryCount === 1 ? "entry" : "entries"}
            </p>
          ) : (
            <p className="text-sm text-danger">Chain break detected</p>
          )}
          {integrity.warnings.map((issue, i) => (
            <p key={`w${i}`} className="text-sm text-warn">
              {issue.message}
            </p>
          ))}
          {integrity.breaks.map((issue, i) => (
            <p key={`b${i}`} className="text-sm text-danger">
              {issue.message}
            </p>
          ))}
        </div>
      )}
      {error && <p className="mt-2 text-sm text-danger">{error}</p>}
      <Hint>Recomputes each sealed hash, attachment hash, and timestamp proof.</Hint>
    </Card>
  );
}

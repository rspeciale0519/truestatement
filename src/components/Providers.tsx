"use client";

import { AppShell } from "./AppShell";
import { LockScreen } from "./LockScreen";
import { RegisterSW } from "./RegisterSW";
import { VaultProvider } from "./VaultProvider";
import { useVault } from "./VaultContext";

function Gate({ children }: { children: React.ReactNode }) {
  const { status } = useVault();
  if (status === "loading") {
    return <main className="p-6 text-muted">Loading…</main>;
  }
  if (status === "setup" || status === "locked") {
    return <LockScreen />;
  }
  return <AppShell>{children}</AppShell>;
}

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <VaultProvider>
      <RegisterSW />
      <Gate>{children}</Gate>
    </VaultProvider>
  );
}

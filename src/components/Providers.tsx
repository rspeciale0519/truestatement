"use client";

import { AppShell } from "./AppShell";
import { LockScreen } from "./LockScreen";
import { RegisterSW } from "./RegisterSW";
import { ThemeProvider } from "./ThemeProvider";
import { VaultProvider } from "./VaultProvider";
import { useVault } from "./VaultContext";

function Gate({ children }: { children: React.ReactNode }) {
  const { status, settings } = useVault();
  const appearance = status === "unlocked" ? settings.appearance : undefined;
  if (status === "loading") {
    return (
      <ThemeProvider appearance={appearance}>
        <main className="p-6 text-ink-2">Loading…</main>
      </ThemeProvider>
    );
  }
  if (status === "setup" || status === "locked") {
    return (
      <ThemeProvider appearance={appearance}>
        <LockScreen />
      </ThemeProvider>
    );
  }
  return (
    <ThemeProvider appearance={appearance}>
      <AppShell>{children}</AppShell>
    </ThemeProvider>
  );
}

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <VaultProvider>
      <RegisterSW />
      <Gate>{children}</Gate>
    </VaultProvider>
  );
}

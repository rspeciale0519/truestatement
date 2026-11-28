"use client";

import { Suspense, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { EntryForm } from "@/components/EntryForm";
import { Page } from "@/components/ui";
import { emptyDraft } from "@/lib/draft";
import { consumeShareInbox } from "@/lib/share-inbox";
import { useVault } from "@/components/VaultContext";

function LogForm() {
  const router = useRouter();
  const params = useSearchParams();
  const { draft, persistDraft, addFiles } = useVault();

  useEffect(() => {
    if (!draft) {
      void persistDraft(emptyDraft());
    }
  }, [draft, persistDraft]);

  useEffect(() => {
    if (params.get("shared") !== "1") {
      return;
    }
    void consumeShareInbox().then(async ({ text, files }) => {
      const base = draft ?? emptyDraft();
      await persistDraft({
        ...base,
        body: [base.body, text].filter(Boolean).join("\n\n"),
        isImport: base.isImport || Boolean(text),
        updatedAt: new Date().toISOString(),
      });
      if (files.length) {
        await addFiles(files);
      }
      router.replace("/log");
    });
  }, [addFiles, draft, params, persistDraft, router]);

  if (!draft) {
    return <p className="text-sm text-muted">Loading draft…</p>;
  }

  return <EntryForm onSealed={() => router.push("/")} />;
}

export default function LogPage() {
  return (
    <Page title="New entry">
      <Suspense fallback={<p className="text-sm text-muted">Loading…</p>}>
        <LogForm />
      </Suspense>
    </Page>
  );
}

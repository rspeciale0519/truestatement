"use client";

import { Suspense, useEffect, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { EntryForm } from "@/components/EntryForm";
import { emptyDraft } from "@/lib/draft";
import { consumeShareInbox } from "@/lib/share-inbox";
import { useVault } from "@/components/VaultContext";

function LogForm() {
  const router = useRouter();
  const params = useSearchParams();
  const { draft, persistDraft, addFiles } = useVault();
  const started = useRef(false);

  useEffect(() => {
    if (draft) {
      started.current = true;
      return;
    }
    if (!started.current) {
      started.current = true;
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

  return <EntryForm onSealed={() => router.push("/")} />;
}

export default function LogPage() {
  return (
    <Suspense fallback={<p className="px-gutter text-sm text-ink-2">Loading…</p>}>
      <LogForm />
    </Suspense>
  );
}

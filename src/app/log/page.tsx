"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { EntryForm } from "@/components/EntryForm";
import { emptyDraft } from "@/lib/draft";
import { consumeShareInbox, discardShareInbox, peekShareInbox } from "@/lib/share-inbox";
import { useVault } from "@/components/VaultContext";
import { Button } from "@/components/ts/Button";

function LogForm() {
  const router = useRouter();
  const params = useSearchParams();
  const { draft, persistDraft, addFiles } = useVault();
  const started = useRef(false);
  const [shareOffer, setShareOffer] = useState<{ text: string; fileNames: string[] } | null>(null);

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
    void peekShareInbox().then((peek) => {
      if (peek && (peek.text || peek.fileNames.length)) {
        setShareOffer(peek);
      } else {
        router.replace("/log");
      }
    });
  }, [params, router]);

  async function acceptShare() {
    const { text, files } = await consumeShareInbox();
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
    setShareOffer(null);
    router.replace("/log");
  }

  async function declineShare() {
    await discardShareInbox();
    setShareOffer(null);
    router.replace("/log");
  }

  return (
    <>
      {shareOffer && (
        <div className="fixed inset-0 z-40 grid place-items-center bg-ink/40 px-gutter">
          <div className="w-full max-w-md rounded-sheet bg-sheet p-5 shadow-raised">
            <h2 className="text-lg font-semibold text-ink">Add shared items?</h2>
            <p className="mt-2 text-base text-ink-2">
              Something was shared to TrueStatement. It will be added to this draft only if you confirm.
            </p>
            {shareOffer.text ? <p className="mt-3 whitespace-pre-wrap text-base text-ink">{shareOffer.text}</p> : null}
            {shareOffer.fileNames.length > 0 ? (
              <ul className="mt-3 list-disc pl-5 text-sm text-ink-2">
                {shareOffer.fileNames.map((name) => (
                  <li key={name}>{name}</li>
                ))}
              </ul>
            ) : null}
            <div className="mt-4 flex gap-2">
              <Button className="flex-1" onClick={() => void acceptShare()}>
                Add to draft
              </Button>
              <Button className="flex-1" variant="secondary" onClick={() => void declineShare()}>
                Discard
              </Button>
            </div>
          </div>
        </div>
      )}
      <EntryForm onSealed={() => router.push("/")} />
    </>
  );
}

export default function LogPage() {
  return (
    <Suspense fallback={<p className="px-gutter text-sm text-ink-2">Loading…</p>}>
      <LogForm />
    </Suspense>
  );
}

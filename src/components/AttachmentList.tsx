"use client";

import { useEffect, useState } from "react";
import { formatBytes, formatDuration } from "@/lib/files";
import type { AttachmentMeta } from "@/lib/types";
import { useVault } from "./VaultContext";
import { Badge, Hint } from "./ui";

function FileIcon({ kind }: { kind: AttachmentMeta["kind"] }) {
  const label = {
    audio: "Audio",
    image: "Image",
    pdf: "PDF",
    spreadsheet: "Sheet",
    document: "Doc",
    other: "File",
  }[kind];
  return <Badge>{label}</Badge>;
}

export function AttachmentPreview({
  attachment,
  onRemove,
}: {
  attachment: AttachmentMeta;
  onRemove?: () => void;
}) {
  const { fileUrl } = useVault();
  const [url, setUrl] = useState<string>();

  useEffect(() => {
    let cancelled = false;
    fileUrl(attachment.id, attachment.mimeType).then((next) => {
      if (!cancelled) setUrl(next);
    });
    return () => {
      cancelled = true;
    };
  }, [attachment.id, attachment.mimeType, fileUrl]);

  return (
    <div className="flex flex-col gap-2 rounded-lg border border-border p-3" data-testid="attachment">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-sm font-medium">{attachment.name}</p>
          <p className="text-xs text-muted">
            {formatBytes(attachment.size)}
            {attachment.kind === "audio" && attachment.durationSeconds != null
              ? ` · ${formatDuration(attachment.durationSeconds)}`
              : ""}
            {attachment.fileDate ? ` · file date ${attachment.fileDate.slice(0, 10)} (unverified)` : ""}
          </p>
        </div>
        <FileIcon kind={attachment.kind} />
      </div>
      {attachment.kind === "image" && url && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt={attachment.name} className="max-h-48 rounded object-contain" />
      )}
      {attachment.kind === "audio" && url && (
        <audio controls src={url} className="w-full" preload="metadata" />
      )}
      {attachment.kind === "pdf" && url && (
        <iframe title={attachment.name} src={url} className="h-56 w-full rounded border border-border" />
      )}
      {onRemove && (
        <button type="button" className="text-left text-sm text-danger" onClick={onRemove}>
          Remove
        </button>
      )}
    </div>
  );
}

export function AttachmentMetaNote() {
  return (
    <Hint>
      Each file is hashed with SHA-256 and encrypted before it is stored. File dates from the device are
      labeled unverified.
    </Hint>
  );
}

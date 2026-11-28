"use client";

import { useEffect, useState } from "react";
import { computeAudioPeaks } from "@/lib/waveform";
import type { AttachmentMeta } from "@/lib/types";
import { toUiAttachment } from "@/lib/ui-entry";
import { useVault } from "./VaultContext";
import { AttachmentTile } from "./ts/Attachments";
import { AudioPlayer } from "./ts/AudioPlayer";

export function AttachmentPreview({
  attachment,
  onRemove,
}: {
  attachment: AttachmentMeta;
  onRemove?: () => void;
}) {
  const { fileUrl } = useVault();
  const [url, setUrl] = useState<string>();
  const [peaks, setPeaks] = useState<number[]>();

  useEffect(() => {
    let cancelled = false;
    fileUrl(attachment.id, attachment.mimeType).then(async (next) => {
      if (cancelled || !next) return;
      setUrl(next);
      if (attachment.kind === "audio") {
        const bytes = await fetch(next).then((res) => res.arrayBuffer());
        const computed = await computeAudioPeaks(bytes);
        if (!cancelled) setPeaks(computed);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [attachment.id, attachment.kind, attachment.mimeType, fileUrl]);

  const ui = toUiAttachment(attachment, url);

  return (
    <div className="flex flex-col gap-2" data-testid="attachment">
      <AttachmentTile file={ui} onRemove={onRemove ? () => onRemove() : undefined} />
      {attachment.kind === "image" && url && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt={attachment.name} className="max-h-56 w-full rounded-control object-contain bg-sunk" />
      )}
      {attachment.kind === "audio" && url && (
        <AudioPlayer
          src={url}
          name={attachment.name}
          durationSec={attachment.durationSeconds ?? 0}
          peaks={peaks}
        />
      )}
      {attachment.kind === "pdf" && url && (
        <iframe title={attachment.name} src={url} className="h-56 w-full rounded-control border border-rule" />
      )}
    </div>
  );
}

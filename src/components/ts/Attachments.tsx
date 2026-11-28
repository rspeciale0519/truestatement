"use client";

import { AudioLines, File, FileSpreadsheet, FileText, Image as ImageIcon, Mic, Paperclip, X } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "./cn";
import { fmtBytes, fmtDuration } from "./format";
import type { Attachment, AttachmentKind } from "./types";

const kindMeta: Record<AttachmentKind, { label: string; Icon: typeof File }> = {
  audio: { label: "Audio", Icon: AudioLines },
  image: { label: "Photo", Icon: ImageIcon },
  pdf: { label: "PDF", Icon: FileText },
  sheet: { label: "Spreadsheet", Icon: FileSpreadsheet },
  doc: { label: "Document", Icon: File },
};

export function AttachmentTile({ file, onRemove, onOpen, className }: {
  file: Attachment; onRemove?: (id: string) => void; onOpen?: (id: string) => void; className?: string;
}) {
  const { label, Icon } = kindMeta[file.kind];
  const meta = [label, file.durationSec ? fmtDuration(file.durationSec) : null, file.pages ? `${file.pages} pages` : null, fmtBytes(file.size)]
    .filter(Boolean).join(", ");
  const body = (
    <>
      <span className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-[8px] bg-sunk text-ink-2">
        {file.kind === "image" && file.previewUrl
          ? // eslint-disable-next-line @next/next/no-img-element
            <img src={file.previewUrl} alt="" className="h-full w-full object-cover" />
          : <Icon size={20} aria-hidden />}
      </span>
      <span className="flex min-w-0 flex-col">
        <span className="truncate text-base font-medium text-ink">{file.name}</span>
        <span className="text-sm text-ink-2 tnum">{meta}</span>
      </span>
    </>
  );
  return (
    <div className={cn("flex min-h-[60px] items-center gap-3", className)}>
      {onOpen ? (
        <button type="button" onClick={() => onOpen(file.id)} className="flex min-w-0 flex-1 items-center gap-3 rounded-control text-left">{body}</button>
      ) : (
        <div className="flex min-w-0 flex-1 items-center gap-3">{body}</div>
      )}
      {onRemove && (
        <button type="button" aria-label={`Remove ${file.name}`} onClick={() => onRemove(file.id)}
          className="grid h-touch w-touch shrink-0 place-items-center rounded-control text-ink-2 hover:bg-sunk hover:text-ink">
          <X size={18} aria-hidden />
        </button>
      )}
    </div>
  );
}

function Tool({ icon, label, onClick }: { icon: ReactNode; label: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick}
      className="flex min-h-[64px] flex-1 flex-col items-center justify-center gap-1.5 rounded-control border border-edge bg-sheet text-sm font-semibold text-ink transition-[background-color] duration-[var(--ts-dur-quick)] ease-out hover:bg-sunk">
      {icon}{label}
    </button>
  );
}

/**
 * Optional evidence. Audio is recorded in place; photos come from the camera or library;
 * "File" accepts PDFs, documents and spreadsheets.
 */
export function AttachmentPicker({ files, onRecord, onPhoto, onFile, onRemove, className }: {
  files: Attachment[]; onRecord: () => void; onPhoto: () => void; onFile: () => void;
  onRemove?: (id: string) => void; className?: string;
}) {
  return (
    <fieldset className={cn("flex flex-col gap-2", className)}>
      <legend className="mb-2 text-sm font-semibold text-ink">Attachments <span className="font-normal text-ink-2">(optional)</span></legend>
      <div className="flex gap-2">
        <Tool icon={<Mic size={20} aria-hidden />} label="Record audio" onClick={onRecord} />
        <Tool icon={<ImageIcon size={20} aria-hidden />} label="Photo" onClick={onPhoto} />
        <Tool icon={<Paperclip size={20} aria-hidden />} label="File" onClick={onFile} />
      </div>
      {files.length > 0 && (
        <ul className="mt-1 divide-y divide-rule">
          {files.map((f) => <li key={f.id}><AttachmentTile file={f} onRemove={onRemove} /></li>)}
        </ul>
      )}
      <p className="text-sm text-ink-2">PDFs, documents and spreadsheets work. Files are sealed with the entry.</p>
    </fieldset>
  );
}

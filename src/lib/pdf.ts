import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import { formatUtcStamp } from "./attestation";
import { formatBytes, formatDuration } from "./files";
import { categoryLabel, formatLocal, timestampLabel } from "./format";
import type { AttachmentMeta, Child, SealedEntry } from "./types";

const PAGE = { width: 595.28, height: 841.89 };
const MARGIN = 48;
const INK = rgb(0.12, 0.14, 0.12);
const MUTED = rgb(0.35, 0.33, 0.3);
const RULE = rgb(0.82, 0.78, 0.72);
const MOSS = rgb(0.18, 0.29, 0.24);

interface PdfCtx {
  doc: PDFDocument;
  font: PDFFont;
  bold: PDFFont;
  children: Child[];
}

function childName(ctx: PdfCtx, id: string): string {
  return ctx.children.find((c) => c.id === id)?.name ?? "Child";
}

function wrap(font: PDFFont, text: string, size: number, width: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(next, size) > width && current) {
      lines.push(current);
      current = word;
    } else {
      current = next;
    }
  }
  if (current) {
    lines.push(current);
  }
  return lines.length ? lines : [""];
}

function newPage(ctx: PdfCtx): { page: PDFPage; y: number } {
  const page = ctx.doc.addPage([PAGE.width, PAGE.height]);
  return { page, y: PAGE.height - MARGIN };
}

function ensure(ctx: PdfCtx, page: PDFPage, y: number, need: number): { page: PDFPage; y: number } {
  if (y - need < MARGIN + 24) {
    return newPage(ctx);
  }
  return { page, y };
}

function line(page: PDFPage, y: number) {
  page.drawLine({
    start: { x: MARGIN, y },
    end: { x: PAGE.width - MARGIN, y },
    thickness: 0.6,
    color: RULE,
  });
}

async function embedImage(
  ctx: PdfCtx,
  attachment: AttachmentMeta,
  bytes: Uint8Array,
): Promise<{ width: number; height: number; draw: (page: PDFPage, x: number, y: number) => void } | null> {
  try {
    const mime = attachment.mimeType.toLowerCase();
    const name = attachment.name.toLowerCase();
    const img =
      mime.includes("png") || name.endsWith(".png")
        ? await ctx.doc.embedPng(bytes)
        : mime.includes("jpeg") || mime.includes("jpg") || name.endsWith(".jpg") || name.endsWith(".jpeg")
          ? await ctx.doc.embedJpg(bytes)
          : null;
    if (!img) {
      return null;
    }
    const maxW = PAGE.width - MARGIN * 2;
    const maxH = 280;
    const scale = Math.min(maxW / img.width, maxH / img.height, 1);
    const width = img.width * scale;
    const height = img.height * scale;
    return {
      width,
      height,
      draw: (page, x, y) => page.drawImage(img, { x, y: y - height, width, height }),
    };
  } catch {
    return null;
  }
}

function fileLine(attachment: AttachmentMeta): string {
  const bits = [
    attachment.name,
    attachment.mimeType || attachment.kind,
    formatBytes(attachment.size),
    `sha256 ${attachment.sha256.slice(0, 16)}…`,
  ];
  if (attachment.kind === "audio" && attachment.durationSeconds != null) {
    bits.splice(3, 0, `duration ${formatDuration(attachment.durationSeconds)}`);
  }
  return bits.join(" · ");
}

export interface PdfInput {
  entries: SealedEntry[];
  children: Child[];
  rangeLabel: string;
  generatedAt: string;
  fileBytes: Record<string, Uint8Array>;
}

export async function buildRecordPdf(input: PdfInput): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.TimesRoman);
  const bold = await doc.embedFont(StandardFonts.TimesRomanBold);
  const ctx: PdfCtx = { doc, font, bold, children: input.children };

  let { page, y } = newPage(ctx);
  page.drawText("TrueStatement", { x: MARGIN, y, size: 26, font: bold, color: MOSS });
  y -= 28;
  page.drawText("Parenting record export", { x: MARGIN, y, size: 14, font, color: INK });
  y -= 22;
  page.drawText(input.rangeLabel, { x: MARGIN, y, size: 11, font, color: MUTED });
  y -= 18;
  page.drawText(`Generated ${formatLocal(input.generatedAt)}`, {
    x: MARGIN,
    y,
    size: 11,
    font,
    color: MUTED,
  });
  y -= 28;
  line(page, y);
  y -= 24;
  const disclaimer = [
    "Record-keeping only. Not legal advice.",
    "This export is a copy of sealed local records. Independent timestamps, when present,",
    "are listed in the verification appendix. Original files live in the encrypted backup.",
  ];
  for (const row of disclaimer) {
    page.drawText(row, { x: MARGIN, y, size: 10, font, color: INK });
    y -= 14;
  }
  y -= 8;
  page.drawText(`${input.entries.length} sealed ${input.entries.length === 1 ? "entry" : "entries"}`, {
    x: MARGIN,
    y,
    size: 11,
    font: bold,
    color: INK,
  });

  for (const entry of input.entries) {
    ({ page, y } = newPage(ctx));
    page.drawText(formatLocal(entry.payload.occurredAt), {
      x: MARGIN,
      y,
      size: 12,
      font: bold,
      color: MOSS,
    });
    y -= 18;
    page.drawText(categoryLabel(entry.payload.category), { x: MARGIN, y, size: 11, font, color: MUTED });
    y -= 16;
    if (entry.payload.attestation) {
      page.drawText("Recorded later", { x: MARGIN, y, size: 11, font: bold, color: rgb(0.45, 0.3, 0.1) });
      y -= 16;
    }
    if (entry.payload.incident) {
      page.drawText("Incident flag", { x: MARGIN, y, size: 11, font: bold, color: rgb(0.45, 0.18, 0.16) });
      y -= 16;
    }
    if (entry.payload.isImport) {
      page.drawText("Imported record (event time kept separate from seal time)", {
        x: MARGIN,
        y,
        size: 10,
        font,
        color: MUTED,
      });
      y -= 16;
    }
    const who = entry.payload.childIds.map((id) => childName(ctx, id)).join(", ");
    if (who) {
      page.drawText(`Child: ${who}`, { x: MARGIN, y, size: 10, font, color: INK });
      y -= 14;
    }
    if (entry.payload.people.length) {
      const people = entry.payload.people.map((p) => `${p.name} (${p.role})`).join(", ");
      for (const row of wrap(font, `People: ${people}`, 10, PAGE.width - MARGIN * 2)) {
        page.drawText(row, { x: MARGIN, y, size: 10, font, color: INK });
        y -= 14;
      }
    }
    if (entry.payload.place) {
      page.drawText(`Place: ${entry.payload.place}`, { x: MARGIN, y, size: 10, font, color: INK });
      y -= 14;
    }
    y -= 6;
    for (const row of wrap(font, entry.payload.body, 11, PAGE.width - MARGIN * 2)) {
      ({ page, y } = ensure(ctx, page, y, 16));
      page.drawText(row, { x: MARGIN, y, size: 11, font, color: INK });
      y -= 15;
    }
    if (entry.payload.attestation) {
      y -= 8;
      ({ page, y } = ensure(ctx, page, y, 60));
      page.drawText("After-the-fact attestation", { x: MARGIN, y, size: 10, font: bold, color: INK });
      y -= 14;
      for (const row of wrap(font, entry.payload.attestation.statement, 9, PAGE.width - MARGIN * 2)) {
        ({ page, y } = ensure(ctx, page, y, 12));
        page.drawText(row, { x: MARGIN, y, size: 9, font, color: MUTED });
        y -= 12;
      }
      page.drawText(`Signed: ${entry.payload.attestation.signerName}`, {
        x: MARGIN,
        y,
        size: 9,
        font,
        color: INK,
      });
      y -= 14;
    }
    for (const attachment of entry.attachments) {
      const bytes = input.fileBytes[attachment.id];
      if (attachment.kind === "image" && bytes) {
        const embedded = await embedImage(ctx, attachment, bytes);
        if (embedded) {
          ({ page, y } = ensure(ctx, page, y, embedded.height + 20));
          embedded.draw(page, MARGIN, y);
          y -= embedded.height + 8;
        }
      }
      ({ page, y } = ensure(ctx, page, y, 28));
      for (const row of wrap(font, fileLine(attachment), 9, PAGE.width - MARGIN * 2)) {
        page.drawText(row, { x: MARGIN, y, size: 9, font, color: MUTED });
        y -= 12;
      }
    }
    if (entry.attachments.length) {
      ({ page, y } = ensure(ctx, page, y, 16));
      page.drawText("Original files are stored in the encrypted backup.", {
        x: MARGIN,
        y,
        size: 8,
        font,
        color: MUTED,
      });
    }
  }

  ({ page, y } = newPage(ctx));
  page.drawText("Verification appendix", { x: MARGIN, y, size: 18, font: bold, color: MOSS });
  y -= 22;
  page.drawText("Recompute each hash from the canonical JSON to verify this copy.", {
    x: MARGIN,
    y,
    size: 10,
    font,
    color: MUTED,
  });
  y -= 24;

  for (const [index, entry] of input.entries.entries()) {
    ({ page, y } = ensure(ctx, page, y, 110));
    page.drawText(`${index + 1}. ${formatLocal(entry.payload.occurredAt)} · ${entry.payload.id.slice(0, 8)}`, {
      x: MARGIN,
      y,
      size: 10,
      font: bold,
      color: INK,
    });
    y -= 14;
    const rows = [
      `Hash: ${entry.hash}`,
      `Previous: ${entry.prevHash ?? "(genesis)"}`,
      `Sealed: ${formatUtcStamp(entry.sealedAt)}`,
      `Timestamp: ${timestampLabel(entry.timestamp.status)}${entry.timestamp.method ? ` (${entry.timestamp.method})` : ""}`,
    ];
    if (entry.payload.attestation) {
      rows.push(
        "Recorded later: yes",
        `Attestation: ${entry.payload.attestation.statement}`,
        `Signer: ${entry.payload.attestation.signerName}`,
        `Event time: ${entry.payload.attestation.occurredAt}`,
        `Seal time: ${entry.payload.attestation.sealedAt}`,
        `Gap: ${entry.payload.attestation.gapMs} ms`,
      );
    } else {
      rows.push("Recorded later: no");
    }
    for (const attachment of entry.attachments) {
      rows.push(`File ${attachment.name}: ${attachment.sha256}`);
    }
    for (const row of rows) {
      for (const wrapped of wrap(font, row, 8, PAGE.width - MARGIN * 2)) {
        ({ page, y } = ensure(ctx, page, y, 11));
        page.drawText(wrapped, { x: MARGIN, y, size: 8, font, color: MUTED });
        y -= 11;
      }
    }
    y -= 10;
  }

  return doc.save();
}

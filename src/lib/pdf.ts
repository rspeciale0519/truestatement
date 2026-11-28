import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import { formatUtcStamp } from "./attestation";
import { formatBytes, formatDuration } from "./files";
import { categoryLabel, groupHash } from "./format";
import type { AttachmentMeta, Child, IntegrityReport, SealedEntry } from "./types";

const PAGE = { width: 612, height: 792 };
const MARGIN = 54;
const INK = rgb(23 / 255, 33 / 255, 45 / 255);
const INK2 = rgb(74 / 255, 88 / 255, 102 / 255);
const SEAL = rgb(140 / 255, 36 / 255, 51 / 255);
const VERIFIED = rgb(36 / 255, 100 / 255, 74 / 255);
const LATER = rgb(127 / 255, 77 / 255, 0);
const ALERT = rgb(163 / 255, 38 / 255, 27 / 255);
const RULE = rgb(205 / 255, 213 / 255, 221 / 255);
const SUNK = rgb(238 / 255, 241 / 255, 244 / 255);

interface PdfCtx {
  doc: PDFDocument;
  sans: PDFFont;
  sansBold: PDFFont;
  serif: PDFFont;
  serifBold: PDFFont;
  children: Child[];
}

function childName(ctx: PdfCtx, id: string): string {
  return ctx.children.find((child) => child.id === id)?.name ?? "Child";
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
  if (current) lines.push(current);
  return lines.length ? lines : [""];
}

function newPage(ctx: PdfCtx): { page: PDFPage; y: number } {
  const page = ctx.doc.addPage([PAGE.width, PAGE.height]);
  return { page, y: PAGE.height - MARGIN };
}

function ensure(ctx: PdfCtx, page: PDFPage, y: number, need: number): { page: PDFPage; y: number } {
  if (y - need < MARGIN + 28) return newPage(ctx);
  return { page, y };
}

function stamp(iso: string): string {
  const date = new Date(iso);
  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

function fileLine(attachment: AttachmentMeta): string {
  const bits = [attachment.name, attachment.kind, formatBytes(attachment.size)];
  if (attachment.kind === "audio" && attachment.durationSeconds != null) {
    bits.splice(2, 0, formatDuration(attachment.durationSeconds));
  }
  return `${bits.join(", ")} · SHA-256 ${groupHash(attachment.sha256, 4)}`;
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
    if (!img) return null;
    const maxW = PAGE.width - MARGIN * 2 - 80;
    const maxH = 220;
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

export interface PdfInput {
  entries: SealedEntry[];
  children: Child[];
  owner: string;
  generatedAt: string;
  fileBytes: Record<string, Uint8Array>;
  report: IntegrityReport;
  exportHash: string;
}

function drawCover(ctx: PdfCtx, input: PdfInput): void {
  const { page } = newPage(ctx);
  let y = PAGE.height - MARGIN;
  page.drawText("TrueStatement", { x: MARGIN, y, size: 12, font: ctx.serifBold, color: INK });
  y -= 170;
  page.drawText("Parenting record", { x: MARGIN, y, size: 30, font: ctx.serifBold, color: INK });
  y -= 28;
  const lede = wrap(
    ctx.sans,
    `Entries recorded by ${input.owner}, in the order they happened, with a verification appendix.`,
    14,
    PAGE.width - MARGIN * 2,
  );
  for (const row of lede) {
    page.drawText(row, { x: MARGIN, y, size: 14, font: ctx.sans, color: INK2 });
    y -= 18;
  }
  y -= 18;
  page.drawLine({ start: { x: MARGIN, y }, end: { x: PAGE.width - MARGIN, y }, thickness: 1, color: INK });
  y -= 22;
  const files = input.entries.reduce((n, e) => n + e.attachments.length, 0);
  const incidents = input.entries.filter((e) => e.payload.incident).length;
  const times = input.entries.map((e) => e.payload.occurredAt).sort();
  const period =
    times.length > 0
      ? `${new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" }).format(new Date(times[0]))} to ${new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" }).format(new Date(times[times.length - 1]))}`
      : "—";
  const facts: [string, string][] = [
    ["Recorded by", input.owner],
    ["Children", input.children.map((c) => c.name).join(", ") || "—"],
    ["Period", period],
    ["Contents", `${input.entries.length} entries, ${incidents} marked as incidents, ${files} attached files`],
    ["Exported", stamp(input.generatedAt)],
  ];
  for (const [label, value] of facts) {
    page.drawText(label, { x: MARGIN, y, size: 10, font: ctx.sans, color: INK2 });
    page.drawText(value, { x: MARGIN + 110, y, size: 10, font: ctx.sansBold, color: INK });
    y -= 16;
  }
  const boxY = MARGIN + 70;
  page.drawRectangle({ x: MARGIN, y: boxY, width: PAGE.width - MARGIN * 2, height: 64, color: SUNK });
  page.drawText("Integrity check passed at export", {
    x: MARGIN + 16,
    y: boxY + 38,
    size: 11,
    font: ctx.sansBold,
    color: input.report.ok ? VERIFIED : ALERT,
  });
  const head = `Every entry and file matched its seal, and each seal links to the one before it. Record head ${groupHash(input.report.headHash ?? "", 4)}. Full details in the appendix.`;
  let lineY = boxY + 22;
  for (const row of wrap(ctx.sans, input.report.ok ? head : "Integrity check failed. See the appendix.", 9, PAGE.width - MARGIN * 2 - 32)) {
    page.drawText(row, { x: MARGIN + 16, y: lineY, size: 9, font: ctx.sans, color: INK2 });
    lineY -= 11;
  }
  page.drawText("This document was produced by a personal record-keeping app. It is not legal advice. Entries are the recording person's own account.", {
    x: MARGIN,
    y: MARGIN + 36,
    size: 9,
    font: ctx.sans,
    color: INK2,
  });
}

export async function buildRecordPdf(input: PdfInput): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const sans = await doc.embedFont(StandardFonts.Helvetica);
  const sansBold = await doc.embedFont(StandardFonts.HelveticaBold);
  const serif = await doc.embedFont(StandardFonts.TimesRoman);
  const serifBold = await doc.embedFont(StandardFonts.TimesRomanBold);
  const ctx: PdfCtx = { doc, sans, sansBold, serif, serifBold, children: input.children };
  const contentWidth = PAGE.width - MARGIN * 2 - 80;

  drawCover(ctx, input);

  let { page, y } = newPage(ctx);
  page.drawText("Entries", { x: MARGIN, y, size: 14, font: ctx.sansBold, color: INK });
  page.drawText("In the order they happened", { x: PAGE.width - MARGIN - 140, y, size: 9, font: ctx.sans, color: INK2 });
  y -= 8;
  page.drawLine({ start: { x: MARGIN, y }, end: { x: PAGE.width - MARGIN, y }, thickness: 1, color: INK });
  y -= 18;

  const chronological = [...input.entries].sort((a, b) => a.payload.occurredAt.localeCompare(b.payload.occurredAt));
  let lastDay = "";
  for (const [index, entry] of chronological.entries()) {
    const day = new Intl.DateTimeFormat("en-US", {
      weekday: "long",
      month: "long",
      day: "numeric",
      year: "numeric",
    }).format(new Date(entry.payload.occurredAt));
    ({ page, y } = ensure(ctx, page, y, 90));
    if (day !== lastDay) {
      page.drawText(day, { x: MARGIN, y, size: 9, font: ctx.sansBold, color: INK2 });
      y -= 6;
      page.drawLine({ start: { x: MARGIN, y }, end: { x: PAGE.width - MARGIN, y }, thickness: 0.5, color: RULE });
      y -= 16;
      lastDay = day;
    }
    const time = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" }).format(
      new Date(entry.payload.occurredAt),
    );
    page.drawText(time, { x: MARGIN, y, size: 11, font: ctx.sansBold, color: INK });
    page.drawText(`Entry ${index + 1}`, { x: MARGIN, y: y - 12, size: 8, font: ctx.sans, color: INK2 });
    const col = MARGIN + 80;
    let bodyY = y;
    if (entry.payload.incident) {
      page.drawText("Incident", { x: col, y: bodyY, size: 9, font: ctx.sansBold, color: ALERT });
      bodyY -= 14;
    }
    if (entry.payload.attestation) {
      page.drawText(`Recorded later, ${stamp(entry.sealedAt)}`, {
        x: col,
        y: bodyY,
        size: 9,
        font: ctx.sansBold,
        color: LATER,
      });
      bodyY -= 14;
    }
    const who = entry.payload.childIds.map((id) => childName(ctx, id)).join(", ");
    const meta = [
      categoryLabel(entry.payload.category),
      who ? `Child: ${who}` : null,
      entry.payload.people.length ? `People: ${entry.payload.people.map((p) => `${p.name} (${p.role})`).join(", ")}` : null,
      entry.payload.place ? `Place: ${entry.payload.place}` : null,
    ]
      .filter(Boolean)
      .join("   ");
    for (const row of wrap(ctx.sans, meta, 9, contentWidth)) {
      ({ page, y: bodyY } = ensure(ctx, page, bodyY, 12));
      page.drawText(row, { x: col, y: bodyY, size: 9, font: ctx.sans, color: INK2 });
      bodyY -= 12;
    }
    bodyY -= 4;
    for (const row of wrap(ctx.serif, entry.payload.body, 11, contentWidth)) {
      ({ page, y: bodyY } = ensure(ctx, page, bodyY, 14));
      page.drawText(row, { x: col, y: bodyY, size: 11, font: ctx.serif, color: INK });
      bodyY -= 14;
    }
    if (entry.payload.attestation) {
      bodyY -= 4;
      page.drawText(`Time confirmed by ${entry.payload.attestation.signerName} on ${stamp(entry.sealedAt)}.`, {
        x: col,
        y: bodyY,
        size: 9,
        font: ctx.sans,
        color: INK2,
      });
      bodyY -= 14;
    }
    for (const attachment of entry.attachments) {
      const bytes = input.fileBytes[attachment.id];
      if (attachment.kind === "image" && bytes) {
        const embedded = await embedImage(ctx, attachment, bytes);
        if (embedded) {
          ({ page, y: bodyY } = ensure(ctx, page, bodyY, embedded.height + 16));
          embedded.draw(page, col, bodyY);
          bodyY -= embedded.height + 8;
        }
      }
      ({ page, y: bodyY } = ensure(ctx, page, bodyY, 14));
      for (const row of wrap(ctx.sans, fileLine(attachment), 8, contentWidth)) {
        page.drawText(row, { x: col, y: bodyY, size: 8, font: ctx.sans, color: INK2 });
        bodyY -= 11;
      }
    }
    ({ page, y: bodyY } = ensure(ctx, page, bodyY, 16));
    page.drawText(`Sealed ${stamp(entry.sealedAt)}. SHA-256 ${groupHash(entry.hash, 4)}`, {
      x: col,
      y: bodyY,
      size: 8,
      font: ctx.sans,
      color: SEAL,
    });
    y = Math.min(bodyY, y) - 18;
    page.drawLine({ start: { x: MARGIN, y: y + 8 }, end: { x: PAGE.width - MARGIN, y: y + 8 }, thickness: 0.5, color: RULE });
  }

  ({ page, y } = newPage(ctx));
  page.drawText("Verification appendix", { x: MARGIN, y, size: 14, font: ctx.sansBold, color: INK });
  page.drawText(`${input.entries.length} entries`, {
    x: PAGE.width - MARGIN - 70,
    y,
    size: 9,
    font: ctx.sans,
    color: INK2,
  });
  y -= 8;
  page.drawLine({ start: { x: MARGIN, y }, end: { x: PAGE.width - MARGIN, y }, thickness: 1, color: INK });
  y -= 16;
  const intro =
    "Each entry was sealed when it was saved: its text, details and files were hashed with SHA-256, and that hash includes the hash of the entry before it. Changing any entry would change its hash and break every link after it. Independent timestamps show that a hash existed at a given time.";
  for (const row of wrap(ctx.sans, intro, 10, PAGE.width - MARGIN * 2)) {
    page.drawText(row, { x: MARGIN, y, size: 10, font: ctx.sans, color: INK2 });
    y -= 13;
  }
  y -= 8;
  page.drawRectangle({
    x: MARGIN,
    y: y - 52,
    width: PAGE.width - MARGIN * 2,
    height: 64,
    borderColor: INK,
    borderWidth: 1,
  });
  const box = [
    ["Record head", groupHash(input.report.headHash ?? "", 16)],
    ["This export", groupHash(input.exportHash, 16)],
    ["Integrity check", `${input.report.ok ? "Passed" : "Failed"}, ${stamp(input.generatedAt)}`],
  ];
  let boxY = y - 16;
  for (const [label, value] of box) {
    page.drawText(label, { x: MARGIN + 12, y: boxY, size: 9, font: ctx.sans, color: INK2 });
    page.drawText(value, { x: MARGIN + 110, y: boxY, size: 9, font: ctx.sansBold, color: INK });
    boxY -= 14;
  }
  y -= 76;
  const steps = [
    "Open the record export file (.json) that came with this PDF.",
    "Hash that JSON with SHA-256 and compare it with “This export” above.",
    "Check that each entry's previous hash matches the entry above it.",
    "Check independent timestamps with the OpenTimestamps or RFC 3161 tools listed in the export file.",
  ];
  for (const [i, step] of steps.entries()) {
    page.drawText(`${i + 1}. ${step}`, { x: MARGIN, y, size: 10, font: ctx.sans, color: INK2 });
    y -= 14;
  }
  y -= 8;
  page.drawText("Entry", { x: MARGIN, y, size: 8, font: ctx.sansBold, color: INK });
  page.drawText("Happened", { x: MARGIN + 50, y, size: 8, font: ctx.sansBold, color: INK });
  page.drawText("Sealed", { x: MARGIN + 160, y, size: 8, font: ctx.sansBold, color: INK });
  page.drawText("Timestamp", { x: MARGIN + 270, y, size: 8, font: ctx.sansBold, color: INK });
  page.drawText("Previous hash", { x: MARGIN + 390, y, size: 8, font: ctx.sansBold, color: INK });
  y -= 6;
  page.drawLine({ start: { x: MARGIN, y }, end: { x: PAGE.width - MARGIN, y }, thickness: 1, color: INK });
  y -= 14;
  for (const [index, entry] of chronological.entries()) {
    ({ page, y } = ensure(ctx, page, y, 32));
    page.drawText(String(index + 1), { x: MARGIN, y, size: 8, font: ctx.sans, color: INK });
    page.drawText(formatUtcStamp(entry.payload.occurredAt), { x: MARGIN + 50, y, size: 8, font: ctx.sans, color: INK });
    page.drawText(formatUtcStamp(entry.sealedAt), { x: MARGIN + 160, y, size: 8, font: ctx.sans, color: INK });
    const ts =
      entry.timestamp.status === "confirmed"
        ? "Confirmed"
        : entry.timestamp.status === "failed"
          ? "Failed"
          : "Pending at export";
    page.drawText(ts, {
      x: MARGIN + 270,
      y,
      size: 8,
      font: ctx.sansBold,
      color: entry.timestamp.status === "confirmed" ? VERIFIED : INK2,
    });
    page.drawText(entry.prevHash ? groupHash(entry.prevHash, 2) : "None, first entry", {
      x: MARGIN + 390,
      y,
      size: 8,
      font: ctx.sans,
      color: INK,
    });
    y -= 12;
    page.drawText(`SHA-256 ${groupHash(entry.hash, 16)}`, { x: MARGIN + 50, y, size: 8, font: ctx.sans, color: INK2 });
    y -= 16;
  }
  y -= 8;
  page.drawText("Record-keeping only. Not legal advice.", { x: MARGIN, y, size: 9, font: ctx.sans, color: INK2 });

  return doc.save();
}

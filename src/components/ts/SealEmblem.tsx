"use client";

import { useId, type CSSProperties } from "react";
import { cn } from "./cn";
import { scallopPath } from "./SealMark";

/**
 * The large seal: a wax disc whose rim is lettered with the entry's own SHA-256 hash.
 * The ring text is the real data, so no two seals are alike. Used on the lock screen
 * (record head hash) and in the seal moment (entry hash).
 */
export function SealEmblem({ hash, label = "SHA-256", size = 176, className, style, parts }: {
  hash: string;
  label?: string;
  size?: number;
  className?: string;
  style?: CSSProperties;
  /** Per-part inline styles, used by SealAnimation to choreograph the ring and text. */
  parts?: { ring?: CSSProperties; text?: CSSProperties; lock?: CSSProperties };
}) {
  const id = useId().replace(/:/g, "");
  const groups = (hash.toUpperCase().match(/.{4}/g) ?? []).slice(0, 12).join("  ");
  const ringText = `${label}   ${groups}`;
  return (
    <svg width={size} height={size} viewBox="0 0 200 200" role="img" aria-label={`Seal, ${label} ${hash.slice(0, 16)}`}
      className={cn("overflow-visible", className)} style={style}>
      <defs>
        <radialGradient id={`${id}-wax`} cx="38%" cy="32%" r="78%">
          <stop offset="0%" stopColor="var(--ts-seal-fill)" stopOpacity="1" />
          <stop offset="62%" stopColor="var(--ts-seal-fill)" />
          <stop offset="100%" stopColor="var(--ts-seal-deep)" />
        </radialGradient>
        <radialGradient id={`${id}-press`} cx="50%" cy="50%" r="50%">
          <stop offset="70%" stopColor="#000" stopOpacity="0" />
          <stop offset="100%" stopColor="#000" stopOpacity="0.22" />
        </radialGradient>
        <path id={`${id}-arc`} d="M 100 100 m -71 0 a 71 71 0 1 1 142 0 a 71 71 0 1 1 -142 0" />
      </defs>
      {/* wax disc */}
      <path d={scallopPath(100, 100, 86, 30, 9.6)} fill={`url(#${id}-wax)`} />
      {/* pressed face */}
      <circle cx="100" cy="100" r="80" fill={`url(#${id}-press)`} />
      <circle cx="100" cy="100" r="80" fill="none" stroke="var(--ts-seal-on)" strokeOpacity="0.28" strokeWidth="1" />
      <circle cx="100" cy="100" r="60" fill="none" stroke="var(--ts-seal-on)" strokeOpacity="0.55" strokeWidth="1.4"
        pathLength={600} strokeDasharray="600" style={parts?.ring} />
      <text fill="var(--ts-seal-on)" fillOpacity="0.88" fontFamily="var(--ts-font-ui)" fontSize="9.2" fontWeight="600"
        letterSpacing="0.08em" style={{ fontVariantNumeric: "tabular-nums", ...parts?.text }}>
        <textPath href={`#${id}-arc`} startOffset="0" textLength={2 * Math.PI * 71 - 6} lengthAdjust="spacing">{ringText}</textPath>
      </text>
      {/* lock */}
      <g style={parts?.lock}>
        <path d="M86 98v-9a14 14 0 0 1 28 0v9" fill="none" stroke="var(--ts-seal-on)" strokeWidth="6.5" strokeLinecap="round" />
        <rect x="79" y="96" width="42" height="33" rx="7" fill="var(--ts-seal-on)" />
        <circle cx="100" cy="109" r="4.4" fill="var(--ts-seal-fill)" />
        <rect x="98" y="110" width="4" height="9" rx="2" fill="var(--ts-seal-fill)" />
      </g>
    </svg>
  );
}

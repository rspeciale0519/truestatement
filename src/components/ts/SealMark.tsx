import { cn } from "./cn";

/** Scalloped wax-seal outline: n lobes around radius r, centred in a box of size 2*(r+lobe). */
export function scallopPath(cx: number, cy: number, r: number, lobes: number, lobe: number): string {
  const pts = Array.from({ length: lobes }, (_, i) => {
    const a = (i / lobes) * Math.PI * 2 - Math.PI / 2;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  });
  let d = `M ${pts[0][0].toFixed(2)} ${pts[0][1].toFixed(2)}`;
  for (let i = 1; i <= lobes; i++) {
    const [x, y] = pts[i % lobes];
    d += ` A ${lobe} ${lobe} 0 0 1 ${x.toFixed(2)} ${y.toFixed(2)}`;
  }
  return `${d} Z`;
}

/**
 * The small seal shown on every sealed entry: a wax disc with a keyhole lock.
 * Sealed = filled oxblood. Pending (not yet sealed) = outline only.
 */
export function SealMark({ sealed = true, size = 28, className, label }: {
  sealed?: boolean; size?: number; className?: string; label?: string;
}) {
  const c = 16;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      role="img"
      aria-label={label ?? (sealed ? "Sealed" : "Not sealed yet")}
      className={cn("shrink-0", className)}
    >
      <path
        d={scallopPath(c, c, 13, 14, 3.1)}
        className={sealed ? "fill-seal-fill" : "fill-none stroke-edge"}
        strokeWidth={sealed ? 0 : 1.5}
      />
      <circle cx={c} cy={c} r={9.2} fill="none" className={sealed ? "stroke-seal-on/45" : "stroke-edge"} strokeWidth={0.9} />
      {/* lock: shackle + body */}
      <path
        d="M12.6 15.2v-2a3.4 3.4 0 0 1 6.8 0v2"
        fill="none"
        className={sealed ? "stroke-seal-on" : "stroke-ink-2"}
        strokeWidth={1.7}
        strokeLinecap="round"
      />
      <rect x={11.2} y={15} width={9.6} height={7.4} rx={1.6} className={sealed ? "fill-seal-on" : "fill-ink-2"} />
      <circle cx={c} cy={18.4} r={1.1} className={sealed ? "fill-seal-fill" : "fill-sheet"} />
    </svg>
  );
}

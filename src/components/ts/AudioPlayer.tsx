"use client";

import { Pause, Play } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { cn } from "./cn";
import { fmtDuration } from "./format";

/** Real peaks from decoded audio, or a plain bar when decoding is unavailable. */

/**
 * Plays an attached recording. Works with a real src, or as a static preview
 * (pass durationSec and progress) for mockups.
 */
export function AudioPlayer({ src, name, durationSec, progress: initial = 0, peaks, className }: {
  src?: string; name: string; durationSec: number; progress?: number; peaks?: number[]; className?: string;
}) {
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [t, setT] = useState(initial * durationSec);
  const data = useMemo(() => peaks, [peaks]);
  const frac = durationSec ? t / durationSec : 0;

  useEffect(() => {
    const a = audio.current;
    if (!a) return;
    const on = () => setT(a.currentTime);
    const end = () => setPlaying(false);
    a.addEventListener("timeupdate", on);
    a.addEventListener("ended", end);
    return () => { a.removeEventListener("timeupdate", on); a.removeEventListener("ended", end); };
  }, []);

  const toggle = () => {
    const a = audio.current;
    if (a) { if (playing) a.pause(); else void a.play(); }
    setPlaying(!playing);
  };

  return (
    <div className={cn("flex items-center gap-3 rounded-sheet bg-sunk p-3 pr-4", className)}>
      {src && <audio ref={audio} src={src} preload="metadata" />}
      <button
        type="button"
        onClick={toggle}
        aria-label={playing ? `Pause ${name}` : `Play ${name}`}
        className="grid h-touch w-touch shrink-0 place-items-center rounded-pill bg-ink text-ink-on transition-transform duration-[var(--ts-dur-quick)] ease-out active:scale-95"
      >
        {playing ? <Pause size={18} fill="currentColor" aria-hidden /> : <Play size={18} fill="currentColor" className="translate-x-px" aria-hidden />}
      </button>
      <div className="relative flex h-touch min-w-0 flex-1 items-center">
        {data && data.length > 0 ? (
          <div aria-hidden className="flex h-8 w-full items-center gap-[2px]">
            {data.map((v, i) => (
              <span
                key={i}
                className={cn("flex-1 rounded-pill", i / data.length < frac ? "bg-ink" : "bg-edge")}
                style={{ height: `${v * 100}%` }}
              />
            ))}
          </div>
        ) : (
          <div aria-hidden className="h-1.5 w-full overflow-hidden rounded-pill bg-edge">
            <div className="h-full rounded-pill bg-ink" style={{ width: `${Math.min(100, frac * 100)}%` }} />
          </div>
        )}
        <input
          type="range"
          min={0}
          max={durationSec}
          step={0.1}
          value={t}
          aria-label={`Position in ${name}`}
          aria-valuetext={`${fmtDuration(t)} of ${fmtDuration(durationSec)}`}
          onChange={(e) => { const v = Number(e.target.value); setT(v); if (audio.current) audio.current.currentTime = v; }}
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
        />
      </div>
      <span className="shrink-0 text-sm text-ink-2 tnum">{fmtDuration(t)} / {fmtDuration(durationSec)}</span>
    </div>
  );
}

"use client";

import { TimelineView, NewEntryButton } from "@/components/TimelineView";
import { ScreenTitle } from "@/components/ts/TopBar";
import { Disclaimer } from "@/components/Disclaimer";

export default function HomePage() {
  return (
    <div className="lg:grid lg:grid-cols-[minmax(320px,26rem)_1fr] lg:min-h-dvh">
      <div className="relative min-h-dvh lg:border-r lg:border-rule">
        <ScreenTitle>Log</ScreenTitle>
        <TimelineView />
        <div className="px-gutter pb-6 pt-8">
          <Disclaimer compact />
        </div>
        <NewEntryButton />
      </div>
      <div className="hidden bg-paper lg:flex lg:items-center lg:justify-center">
        <p className="max-w-[24ch] text-center text-base text-ink-2">Select an entry to read it beside the log.</p>
      </div>
    </div>
  );
}

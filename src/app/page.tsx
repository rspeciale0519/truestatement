"use client";

import Link from "next/link";
import { TimelineView } from "@/components/TimelineView";
import { Button, Page } from "@/components/ui";
import { Disclaimer } from "@/components/Disclaimer";

export default function HomePage() {
  return (
    <Page
      title="Log"
      actions={
        <Link href="/log">
          <Button data-testid="new-entry">New entry</Button>
        </Link>
      }
    >
      <TimelineView />
      <Disclaimer compact />
    </Page>
  );
}

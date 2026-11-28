"use client";

import { usePathname, useRouter } from "next/navigation";
import { TabBar, type TabId } from "./ts/TabBar";

const href: Record<TabId, string> = { log: "/", record: "/record", you: "/you" };

function activeTab(pathname: string): TabId {
  if (pathname.startsWith("/record")) return "record";
  if (pathname.startsWith("/you")) return "you";
  return "log";
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const hideTabs = pathname.startsWith("/log");

  return (
    <div className="mx-auto min-h-dvh max-w-6xl bg-paper">
      <div className={hideTabs ? "pb-8" : "pb-[calc(5.5rem+env(safe-area-inset-bottom))]"}>{children}</div>
      {!hideTabs && (
        <div className="fixed inset-x-0 bottom-0 z-20">
          <TabBar active={activeTab(pathname)} onChange={(tab) => router.push(href[tab])} />
        </div>
      )}
    </div>
  );
}

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const tabs = [
  { href: "/", label: "Log" },
  { href: "/record", label: "Record" },
  { href: "/you", label: "You" },
];

export function BottomNav() {
  const pathname = usePathname();
  return (
    <nav className="fixed inset-x-0 bottom-0 z-10 border-t border-border bg-surface pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2">
      <ul className="mx-auto grid max-w-lg grid-cols-3">
        {tabs.map((tab) => {
          const active = tab.href === "/" ? pathname === "/" : pathname.startsWith(tab.href);
          return (
            <li key={tab.href} className="text-center">
              <Link
                href={tab.href}
                data-testid={`tab-${tab.label.toLowerCase()}`}
                className={`block py-2 text-sm ${active ? "font-semibold text-accent" : "text-muted"}`}
              >
                {tab.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

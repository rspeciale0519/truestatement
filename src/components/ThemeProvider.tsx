"use client";

import { useEffect } from "react";
import type { Appearance } from "@/lib/types";

const KEY = "ts-appearance";

export function readAppearance(): Appearance {
  if (typeof window === "undefined") return "system";
  const stored = window.localStorage.getItem(KEY);
  if (stored === "light" || stored === "dark" || stored === "system") return stored;
  return "system";
}

export function writeAppearance(value: Appearance) {
  window.localStorage.setItem(KEY, value);
}

function isDark(pref: Appearance): boolean {
  if (pref === "dark") return true;
  if (pref === "light") return false;
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

export function applyAppearance(pref: Appearance) {
  const dark = isDark(pref);
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  document.documentElement.classList.toggle("dark", dark);
}

export function ThemeProvider({
  appearance,
  children,
}: {
  appearance?: Appearance;
  children: React.ReactNode;
}) {
  useEffect(() => {
    const pref = appearance ?? readAppearance();
    applyAppearance(pref);
    if (pref !== "system") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => applyAppearance("system");
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [appearance]);

  return children;
}

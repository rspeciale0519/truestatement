import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import localFont from "next/font/local";
import { Providers } from "@/components/Providers";
import "./globals.css";

const publicSans = localFont({
  src: [
    { path: "./fonts/public-sans-latin-wght-normal.woff2", weight: "100 900", style: "normal" },
    { path: "./fonts/public-sans-latin-wght-italic.woff2", weight: "100 900", style: "italic" },
  ],
  variable: "--font-public-sans",
  display: "swap",
});

const sourceSerif = localFont({
  src: [
    { path: "./fonts/source-serif-4-latin-opsz-normal.woff2", weight: "200 900", style: "normal" },
    { path: "./fonts/source-serif-4-latin-opsz-italic.woff2", weight: "200 900", style: "italic" },
  ],
  variable: "--font-source-serif",
  display: "swap",
});

export const metadata: Metadata = {
  title: "TrueStatement",
  description: "Private parenting record. Record-keeping only. Not legal advice.",
  applicationName: "TrueStatement",
  appleWebApp: {
    capable: true,
    title: "TrueStatement",
    statusBarStyle: "default",
  },
  formatDetection: { telephone: false },
  icons: {
    icon: "/icon-192.png",
    apple: "/icon-192.png",
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ECEFF3" },
    { media: "(prefers-color-scheme: dark)", color: "#0D131A" },
  ],
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return (
    <html lang="en" className={`${publicSans.variable} ${sourceSerif.variable} h-full antialiased`}>
      <head>
        {nonce ? <meta property="csp-nonce" content={nonce} /> : null}
      </head>
      <body className="min-h-full bg-paper font-ui text-ink">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}

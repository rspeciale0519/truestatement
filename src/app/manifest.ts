import type { MetadataRoute } from "next";
import { FILE_ACCEPT } from "@/lib/files";

const accept = FILE_ACCEPT.split(",").map((s) => s.trim());

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "TrueStatement",
    short_name: "TrueStatement",
    description: "Private parenting record. Record-keeping only. Not legal advice.",
    start_url: "/",
    display: "standalone",
    background_color: "#f3eee4",
    theme_color: "#2c4a3e",
    lang: "en",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    share_target: {
      action: "/share",
      method: "POST",
      enctype: "multipart/form-data",
      params: {
        title: "title",
        text: "text",
        url: "url",
        files: [{ name: "files", accept }],
      },
    },
  } as MetadataRoute.Manifest;
}

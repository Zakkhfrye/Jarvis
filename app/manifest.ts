import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "JARVIS — Command Center",
    short_name: "JARVIS",
    description: "Zakk’s personal AI command center",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#0b0b0d",
    theme_color: "#0b0b0d",
    icons: [
      { src: "/icons/jarvis-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/jarvis-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/jarvis-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}

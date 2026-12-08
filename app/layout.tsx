import type { Metadata, Viewport } from "next";
import "@fontsource-variable/manrope";
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/500.css";
import "./globals.css";
import { AppearanceProvider } from "../components/appearance-provider";

export const metadata: Metadata = {
  title: "JARVIS | Command Center",
  description: "Zakk’s personal AI command center.",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/icons/jarvis-192.png", apple: "/icons/jarvis-180.png" },
  appleWebApp: { capable: true, title: "JARVIS", statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#0b0b0d" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body><AppearanceProvider>{children}</AppearanceProvider></body></html>;
}

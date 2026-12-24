import type { Metadata, Viewport } from "next";
import "@fontsource-variable/baloo-2";
import "@fontsource/mukta/400.css";
import "@fontsource/mukta/600.css";
import "@fontsource/mukta/700.css";
import { indexable, siteUrl } from "@/lib/site";
import "@game/globals.css";

export const metadata: Metadata = {
  metadataBase: siteUrl ?? undefined,
  robots: indexable ? undefined : { index: false, follow: false },
  title: "The Great Indian Auto Chaos",
  description: "India is chaotic. Your auto is even worse. A browser party game for four friends in one auto.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#241547",
};

/** The game keeps its own layout, so none of its styles reach the website and none of the website's reach the game. */
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="font-sans">{children}</body>
    </html>
  );
}

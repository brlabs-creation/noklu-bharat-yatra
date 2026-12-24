import type { Metadata, Viewport } from "next";
import { Anek_Latin, Modak } from "next/font/google";
import { MotionProvider } from "@/components/motion/motion-provider";
import { campaign } from "@/content/campaign";
import { indexable, siteUrl } from "@/lib/site";
import "./globals.css";

// Only the Latin files are preloaded. Modak's Devanagari file downloads when Hindi text is on the page.
const modak = Modak({ weight: "400", subsets: ["latin"], variable: "--font-modak" });
const anek = Anek_Latin({ subsets: ["latin"], variable: "--font-anek" });

export const metadata: Metadata = {
  title: { default: "NoKlu Bharat Yatra", template: "%s | NoKlu Bharat Yatra" },
  description: campaign.summary,
  metadataBase: siteUrl ?? undefined,
  robots: indexable ? undefined : { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#7bea9d" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN" className={`${modak.variable} ${anek.variable} antialiased`}>
      <body className="flex min-h-dvh flex-col">
        <a
          href="#main"
          className="sr-only z-50 rounded-control bg-ink px-4 py-3 font-bold text-white focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
        >
          Skip to content
        </a>
        <MotionProvider>{children}</MotionProvider>
      </body>
    </html>
  );
}

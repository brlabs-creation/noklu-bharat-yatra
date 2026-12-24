import type { Metadata } from "next";
import { SiteHeader } from "@/components/layout/site-header";
import { Viewer } from "./viewer";

export const metadata: Metadata = { title: "Every state", robots: { index: false } };

export default function StatesPage() {
  return (
    <>
      <SiteHeader links={[{ href: "/", label: "Home page" }, { href: "/design-system", label: "Design system" }]} />
      <main id="main" className="flex-1 bg-sky">
        <Viewer />
      </main>
    </>
  );
}

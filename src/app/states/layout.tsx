import { notFound } from "next/navigation";
import { showSamples } from "@/lib/preview";

/** Full of sample content, so the live site does not have it. */
export default function PreviewOnly({ children }: { children: React.ReactNode }) {
  if (!showSamples) notFound();
  return children;
}

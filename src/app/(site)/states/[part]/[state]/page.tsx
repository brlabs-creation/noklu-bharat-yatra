import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { catalogue } from "../../catalogue";
import { Stage } from "./stage";

export const metadata: Metadata = { title: "State preview", robots: { index: false } };

// The whole page depends on its address, and it only ever loads inside the viewer's frame.
export const instant = false;

export function generateStaticParams() {
  return catalogue.flatMap((part) => part.states.map((state) => ({ part: part.id, state: state.id })));
}

export default async function StatePage({ params }: PageProps<"/states/[part]/[state]">) {
  const { part, state } = await params;
  const known = catalogue.find((p) => p.id === part)?.states.some((s) => s.id === state);
  if (!known) notFound();
  return <Stage part={part} state={state} />;
}

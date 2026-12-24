"use client";

import { useSyncExternalStore, useState } from "react";
import { Container } from "@/components/layout/section";
import { CampaignButton } from "@/components/primitives/campaign-button";
import { cn } from "@/lib/cn";
import { catalogue } from "./catalogue";

const all = catalogue.flatMap((part) => part.states.map((state) => ({ ...state, part: part.title, path: `${part.id}/${state.id}` })));

/** The state on show lives in the address, so a link can point at one: /states#dares/picked */
const onHash = (notify: () => void) => {
  window.addEventListener("hashchange", notify);
  return () => window.removeEventListener("hashchange", notify);
};
const readHash = () => window.location.hash.slice(1);
const show = (path: string) => window.location.replace(`#${path}`);

export function Viewer() {
  const hash = useSyncExternalStore(onHash, readHash, () => "");
  const [wide, setWide] = useState(false);
  const index = Math.max(0, all.findIndex((state) => state.path === hash));
  const shown = all[index];
  const step = (by: number) => show(all[(index + by + all.length) % all.length].path);

  return (
    <Container className="grid gap-x-10 gap-y-6 py-8 lg:grid-cols-[17rem_minmax(0,1fr)] lg:py-12">
      <div>
        <h1 className="font-display text-title text-cobalt">Every state</h1>
        <p className="mt-3 max-w-copy">Every part of the site, with sample data. Everything in the frame works.</p>
        <label className="mt-5 block font-bold lg:hidden">
          Show
          <select
            value={shown.path}
            onChange={(event) => show(event.target.value)}
            className="mt-2 block min-h-13 w-full rounded-control border-2 border-cobalt-deep bg-white px-3 font-normal"
          >
            {catalogue.map((part) => (
              <optgroup key={part.id} label={part.title}>
                {part.states.map((state) => <option key={state.id} value={`${part.id}/${state.id}`}>{state.label}</option>)}
              </optgroup>
            ))}
          </select>
        </label>
        <nav aria-label="States" className="mt-8 hidden lg:block">
          {catalogue.map((part) => (
            <div key={part.id} className="mb-6">
              <h2 className="text-lead font-bold">{part.title}</h2>
              <ul className="mt-1 -ml-3">
                {part.states.map((state) => {
                  const path = `${part.id}/${state.id}`;
                  const current = path === shown.path;
                  return (
                    <li key={state.id}>
                      <a
                        href={`#${path}`}
                        aria-current={current ? "true" : undefined}
                        className={cn("flex min-h-11 items-center rounded-control px-3", current ? "bg-ink font-bold text-white" : "hover:bg-white")}
                      >
                        {state.label}
                      </a>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>
      </div>

      <div className="min-w-0 lg:sticky lg:top-24 lg:self-start">
        <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-3">
          <p aria-live="polite" className="min-w-0 flex-1 basis-60"><b>{shown.part}: {shown.label}.</b> {shown.note}.</p>
          <div className="flex flex-wrap gap-2">
            <CampaignButton variant="secondary" size="compact" onClick={() => step(-1)}>Previous</CampaignButton>
            <CampaignButton variant="secondary" size="compact" onClick={() => step(1)}>Next</CampaignButton>
            <CampaignButton variant="secondary" size="compact" aria-pressed={wide} onClick={() => setWide(!wide)} className="max-lg:hidden">
              {wide ? "Phone width" : "Full width"}
            </CampaignButton>
          </div>
        </div>
        <iframe
          key={shown.path}
          src={`/states/${shown.path}`}
          title={`${shown.part}, ${shown.label}`}
          className={cn("h-[844px] w-full rounded-cell bg-white lg:h-[max(36rem,calc(100svh-13rem))]", !wide && "mx-auto max-w-[390px]")}
        />
      </div>
    </Container>
  );
}

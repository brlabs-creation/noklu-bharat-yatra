"use client";

import { CLASSIC_ID, placeById, placeName } from "@auto-chaos/game-core";
import { MapPinned, X } from "lucide-react";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { audio } from "../audio/engine";
import { director } from "../director";
import { placePicture } from "../india/picture";
import { online } from "../online/client";
import { me, type Room } from "../online/store";
import { useGame } from "../store";

// The map is only downloaded by people who open it.
const Explorer = dynamic(() => import("../india/Explorer").then((m) => m.Explorer), { ssr: false, loading: () => <p className="p-6 text-center font-semibold">Unfolding the map</p> });

/** Where the next run goes. Alone you choose, in a crew everybody has a vote. */
export function Destination({ room }: { room: Room | null }) {
  const alone = useGame((s) => s.place);
  const [open, setOpen] = useState(false);
  const here = room?.place || alone;
  const place = placeById(here);
  const host = room?.crew.find((p) => p.id === room.hostId);
  const mine = me(room);
  const wishes = room && !room.challenge ? [...new Set(room.crew.map((p) => p.vote).filter(Boolean))] : [];
  const votes = wishes.map((id) => [id, room!.crew.filter((p) => p.vote === id)] as const).sort((a, b) => b[1].length - a[1].length);
  const contested = votes.length > 1;
  const vote = (id: string) => void online.ask("destination", { place: id });

  return (
    <section aria-label="Where to" className="min-w-0 rounded-2xl bg-white p-2">
      <div className="flex items-center gap-2.5">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={placePicture(here)} alt="" width={96} height={60} className="h-14 w-22 shrink-0 rounded-xl bg-ink/15 object-cover short:h-11 short:w-16" />
        <div className="min-w-0 flex-1 leading-tight">
          <h2 className="font-display text-lg leading-tight font-bold short:text-base">{place.cityName}</h2>
          <p className="text-sm text-ink-soft">{here === CLASSIC_ID ? "Or pick any state in India" : place.cityName === place.stateName ? place.terrain : place.stateName}</p>
        </div>
        {!room?.challenge && (
          <button type="button" className="btn shrink-0 px-3! text-base!" onClick={() => (audio.unlock(), audio.tap(), setOpen(true))}>
            <MapPinned aria-hidden="true" className="size-5" />
            {room && room.hostId !== room.meId ? "Suggest" : "Change"}
          </button>
        )}
      </div>
      {contested && (
        <ul aria-label="Votes" className="mt-2 grid gap-1">
          {votes.map(([id, people]) => (
            <li key={id}>
              <button type="button" aria-pressed={mine?.vote === id} className="flex min-h-11 w-full cursor-pointer items-center justify-between gap-2 rounded-xl border-3 border-ink/20 px-2.5 py-1.5 text-left leading-tight font-semibold aria-pressed:border-pink-deep" onClick={() => vote(id)}>
                <span className="min-w-0 flex-1">
                  {placeName(id)}
                  <span className="block text-sm font-medium text-ink-soft">{people.map((p) => (p.id === room!.meId ? "you" : p.name)).join(", ")}</span>
                </span>
                <span className="shrink-0 font-display text-lg font-extrabold">{people.length}</span>
              </button>
            </li>
          ))}
          <li className="text-sm text-ink-soft">Most votes wins. {host?.id === room!.meId ? "You decide" : `${host?.name ?? "The host"} decides`} a tie.</li>
        </ul>
      )}
      {open && (
        <MapDialog onClose={() => setOpen(false)}>
          <Explorer
            start={here === CLASSIC_ID ? undefined : here}
            source={room ? "lobby" : "practice"}
            action={(p) => (
              <button
                type="button"
                className="btn btn-main w-full shrink-0 short:min-h-11"
                onClick={() => {
                  if (room) vote(p.id);
                  else director.travel(p.id);
                  setOpen(false);
                }}
              >
                {!room ? "Play here" : room.hostId === room.meId ? "Take the crew here" : "Vote for this place"}
              </button>
            )}
          />
        </MapDialog>
      )}
    </section>
  );
}

function MapDialog({ onClose, children }: { onClose: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog ref={ref} aria-label="Choose where to drive" onClose={onClose} className="fixed inset-0 m-auto h-[min(52rem,96dvh)] max-h-none w-[min(80rem,97vw)] max-w-none overflow-hidden rounded-[22px] bg-cream p-3 text-ink backdrop:bg-ink/70 sm:p-5 short:h-dvh short:w-screen short:rounded-none short:p-2">
      <div className="flex size-full min-h-0 flex-col gap-2">
        <div className="flex shrink-0 items-center justify-between gap-3">
          <h2 className="font-display text-2xl leading-none font-extrabold text-pink-deep short:text-lg">Where to?</h2>
          <button type="button" className="grid size-11 cursor-pointer place-content-center rounded-full hover:bg-white short:size-9" aria-label="Close the map" onClick={() => ref.current?.close()}>
            <X aria-hidden="true" className="size-6" />
          </button>
        </div>
        <div className="min-h-0 flex-1">{children}</div>
        <p className="shrink-0 text-center text-xs text-ink-soft short:hidden">Boundaries: DataMeet India community, CC BY 4.0, simplified.</p>
      </div>
    </dialog>
  );
}

import type { ActionError, Challenge, JoinError, Look, PlayerStatus, ResultStatus, RoomPhase } from "@auto-chaos/shared";
import type { Role } from "@auto-chaos/game-core";
import { create } from "zustand";

export type CrewMember = { id: string; name: string; look: Look; role: Role | ""; /** The place this player wants. */ vote: string; ready: boolean; status: PlayerStatus; autopilot: boolean; graceEndsAt: number };

export type Room = {
  code: string;
  phase: RoomPhase;
  meId: string;
  hostId: string;
  crewName: string;
  /** Id of the place with the most votes. The next run is there. */
  place: string;
  /** Autopilot takes the empty seats. */
  autofill: boolean;
  /** The challenge this crew is playing. */
  challenge: Challenge | null;
  /** What became of the last result. */
  saved: ResultStatus | null;
  /** The challenge made from this crew's own result. */
  madeChallenge: string;
  /** In the order they joined. */
  crew: CrewMember[];
};

/** `off` means practice mode. */
export type Link = "off" | "connecting" | "online" | "reconnecting" | "lost";
export type LostReason = "connection" | "expired" | "server";

type OnlineStore = {
  link: Link;
  room: Room | null;
  joinError: JoinError | null;
  actionError: ActionError | null;
  lost: LostReason | null;
  /** Round trip in ms. 0 until measured. */
  ping: number;
  /** Server clock minus this device's clock. */
  clockOffset: number;
  /** When this player's own seat is given up while reconnecting, in local time. */
  seatHeldUntil: number;
};

export const offline = { link: "off", room: null, joinError: null, actionError: null, lost: null, ping: 0, clockOffset: 0, seatHeldUntil: 0 } as const;

export const useOnline = create<OnlineStore>(() => ({ ...offline }));
export const serverNow = () => Date.now() + useOnline.getState().clockOffset;
export const me = (room: Room | null) => room?.crew.find((p) => p.id === room.meId);

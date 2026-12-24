import type { ActionError, JoinError } from "@auto-chaos/shared";
import type { LostReason } from "../online/store";

export const JOIN_ERROR: Record<JoinError, string> = {
  not_found: "No auto has that code. Check it with your friend. Codes stop working when a room closes.",
  full: "That auto is full. All four seats are taken.",
  playing: "That crew has already left. Ask them to let you in after this run.",
  too_many_requests: "Too many tries. Wait a minute, then try again.",
  server_full: "Every auto is on the road right now. Try again in a few minutes.",
  challenge_not_found: "That challenge does not exist. Check the link with your friend.",
  challenge_over: "That challenge has ended. Make a room and set your own score.",
  challenge_rules: "That challenge was set in an older version of the game, so the scores cannot be compared.",
  challenge_unavailable: "Challenges are not answering right now. Make a normal room, or try again in a minute.",
  unreachable: "The game server did not answer. Check your connection, then try again.",
};

export const ACTION_ERROR: Record<ActionError, string> = {
  role_taken: "Someone took that seat first.",
  no_role: "Pick a seat first.",
  not_host: "Only the host can do that.",
  crew_not_ready: "Everyone must be ready first.",
  needs_four: "A challenge needs a person in all four seats.",
  wrong_phase: "Too late for that now.",
  rate_limited: "Slow down a little.",
  unknown_player: "That player has left.",
  rude_name: "Pick a kinder name. Other crews will see it.",
  not_counted: "Autopilot held a seat for too long in this run, so it cannot be a challenge.",
  no_score: "You need some points before you can challenge anyone.",
  switched_off: "New challenges are switched off right now.",
  unavailable: "The challenge could not be made. Try again in a moment.",
  place_fixed: "A challenge is always on the road it was set on.",
  bad_payload: "That did not work. Try something else.",
};

export const LOST: Record<LostReason, [string, string]> = {
  connection: ["You lost the crew", "Your seat could not be held any longer. Use the room code to get back in after this run."],
  expired: ["This room has closed", "Nobody did anything for a while. Make a new one to play again."],
  server: ["The game server restarted", "That run is gone. Make a new room to play again."],
};

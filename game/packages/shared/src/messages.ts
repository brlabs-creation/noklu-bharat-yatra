import { ROLES, isPlace } from "@auto-chaos/game-core";
import { z } from "zod";
import { deviceClass } from "./analytics";
import { CHALLENGE_ID } from "./challenge";
import { LOOKS } from "./looks";
import { ROAD_CODE } from "./protocol";

/**
 * Runtime checks for everything a client can send. Kept out of the main entry so browsers do not download zod.
 * The `input` body is checked against the sender's role by parseRoleInput in game-core.
 */
const role = z.enum(ROLES);

export const inputMessage = z.strictObject({ role, seq: z.int().nonnegative(), input: z.unknown() });
export const claimMessage = z.strictObject({ role });
export const readyMessage = z.strictObject({ ready: z.boolean() });
export const autofillMessage = z.strictObject({ on: z.boolean() });
const place = z.string().max(48).refine(isPlace);
export const destinationMessage = z.strictObject({ place });
export const renameMessage = z.strictObject({ name: z.string().max(80) });
export const assignMessage = z.strictObject({ playerId: z.string().max(32), role: role.nullable() });
export const emptyMessage = z.union([z.undefined(), z.null(), z.strictObject({})]);

const guest = { name: z.string().max(80).optional(), look: z.enum(LOOKS).optional(), device: deviceClass.optional() };
export const lookMessage = z.strictObject({ look: z.enum(LOOKS) });
export const createOptions = z.object({ ...guest, road: z.string().regex(ROAD_CODE).optional(), challenge: z.string().regex(CHALLENGE_ID).optional(), campaign: z.string().max(48).regex(/^[a-z0-9-]*$/).optional(), place: place.optional() });
export const joinOptions = z.object(guest);

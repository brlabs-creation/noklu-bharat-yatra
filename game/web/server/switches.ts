import "server-only";
import { db } from "./db";

/** New challenges can be stopped without a new release: see "Running it" in game/README.md. */
export async function challengesOn(): Promise<boolean> {
  const [row] = await (await db()).query<{ value: unknown }>("select value from settings where key = 'challenges_enabled'");
  return row?.value !== false;
}

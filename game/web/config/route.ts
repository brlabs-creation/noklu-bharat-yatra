/**
 * The real journey, stop by stop. Leave it empty until the client has confirmed the cities and dates in writing.
 * The page shows exactly what is here, so nothing made up can look like live progress.
 */
export type Stop = { city: string; status: "done" | "now" | "next" };
export const ROUTE: Stop[] = [];

export const points = (n: number) => n.toLocaleString("en-IN");
export const seconds = (ms: number) => `${Math.round(ms / 1000)} s`;

const india = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", ...options });
const day = india({ day: "numeric", month: "long" });
const full = india({ day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });
export const onDay = (d: Date | number) => day.format(d);
export const atTime = (d: Date | number) => `${full.format(d)} IST`;
/** For a datetime-local field, in India time. */
export const forInput = (d: Date) => new Date(d.getTime() + 5.5 * 3_600_000).toISOString().slice(0, 16);

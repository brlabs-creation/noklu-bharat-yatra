/** Indian time on the server and in every browser, or the two would disagree. */
export const inIst = (iso: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-GB", { ...options, timeZone: "Asia/Kolkata" }).format(new Date(iso));

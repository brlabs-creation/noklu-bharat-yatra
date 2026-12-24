/**
 * The campaign's real journey, from Jammu to Kanyakumari, as the website says. The brand fills this in. Nothing here may be guessed:
 * a stop without a confirmed date and place stays out, and the page then says that it will be announced.
 */
export type JourneyStop = { place: string; /** Such as "12 January". Leave it out until it is confirmed. */ when?: string; reached: boolean };

export const JOURNEY: { start: JourneyStop; stops: JourneyStop[]; finish: JourneyStop; confirmed: boolean } = {
  start: { place: "jammu", reached: false },
  stops: [],
  finish: { place: "kanyakumari", reached: false },
  confirmed: false,
};

export const journeyStops = () => [JOURNEY.start, ...JOURNEY.stops, JOURNEY.finish];

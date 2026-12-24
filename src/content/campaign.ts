/**
 * Everything the campaign team edits lives here.
 * `confirmed: false` means a founder still has to sign it off: see docs/founder-decisions.md.
 *
 * `sample: true` marks placeholder content from the website brief, or written to stand in for it.
 * Wherever it is shown, the page says so. Swap in the real values and set `sample` to false.
 */

export const campaign = {
  name: "Bharat Yatra",
  headline: ["Ek auto.", "Poora India.", "Full masti."],
  summary: "The Bharat Yatra is one pink auto driving across India, city by city, with NoKlu jelly on board.",
} as const;

export const preorder = {
  /** The approved checkout link. While this is null, every pre-order button goes to the jellies section. */
  url: null as string | null,
};

export const preorderHref = preorder.url ?? "/#jellies";

export type ProductId = "pulp-fiction" | "electric-currant" | "cheeky-lychee";

export type Product = {
  id: ProductId;
  name: string;
  /** What it tastes of, in the brief's words. */
  flavour: string;
  /** One line that sells it to someone who scrolled straight here. No health claims. */
  pitch: string;
  kind: string;
  /** Wording printed on the pouch. Do not add claims that are not on the pack. */
  onPack: readonly string[];
  /** Client packshot with the studio background cut away. The pack itself is untouched. */
  photo: { src: string; width: number; height: number };
};

export const products: readonly Product[] = [
  {
    id: "pulp-fiction",
    name: "Pulp Fiction",
    flavour: "Orange",
    pitch: "Orange jelly you sip straight from the spout.",
    kind: "Hydration Jelly",
    onPack: ["Zero added sugar", "150 ml"],
    photo: { src: "/assets/products/pulp-fiction.webp", width: 700, height: 1153 },
  },
  {
    id: "electric-currant",
    name: "Electric Currant",
    flavour: "Black currant",
    pitch: "Black currant jelly that wobbles on the way out.",
    kind: "Energy Jelly",
    onPack: ["Zero added sugar", "150 ml"],
    photo: { src: "/assets/products/electric-currant.webp", width: 703, height: 1166 },
  },
  {
    id: "cheeky-lychee",
    name: "Cheeky Lychee",
    flavour: "Lychee",
    pitch: "Lychee jelly for sharing, in theory.",
    kind: "Vitamin Jelly",
    onPack: ["Zero added sugar", "150 ml"],
    photo: { src: "/assets/products/cheeky-lychee.webp", width: 690, height: 1133 },
  },
];

/** What is for sale. The brief prices one assorted box, so every flavour card sells that box. */
export const box = {
  sample: true,
  name: "Assorted box of 6",
  price: 420,
  /** Two of each is our reading of "assorted". */
  packSize: "6 pouches of 150 ml, all three flavours",
  /** From the back of the pack, once NoKlu sends it. Never fill this in by guessing. */
  ingredients: null as string | null,
};

export type Milestone = { goal: number; /** Under four words, for the crew to do and everyone to watch. */ reward: string };

export const preorders = {
  sample: true,
  count: 640,
  milestones: [
    { goal: 100, reward: "Crew karaoke" },
    { goal: 250, reward: "Bells for auto" },
    { goal: 500, reward: "Bhangra at Amritsar" },
    { goal: 1000, reward: "Buyer names auto" },
    { goal: 2500, reward: "Extra city stop" },
    { goal: 5000, reward: "Kanyakumari jelly party" },
  ] satisfies Milestone[] as readonly Milestone[],
};

export type Stop = { city: string; lat: number; lon: number; date: string; happening: string };

/**
 * NoKlu's own page confirms the start, the end, 16 cities and 27 days from 2 January. The city list is the
 * brief's placeholder. Dates and happenings are stand-ins. The coordinates are real.
 */
export const route = {
  sample: true,
  /** Index of the city the auto is in. The crew changes this by hand, a few hours late, for their safety. */
  current: 3,
  stops: [
    { city: "Jammu", lat: 32.73, lon: 74.87, date: "2 January", happening: "The auto sets off" },
    { city: "Dharamshala", lat: 32.22, lon: 76.32, date: "4 January", happening: "Jelly with a mountain view" },
    { city: "Amritsar", lat: 31.63, lon: 74.87, date: "5 January", happening: "Jelly before lassi, then after" },
    { city: "Delhi", lat: 28.61, lon: 77.21, date: "7 January", happening: "A campus stop, between classes" },
    { city: "Jaipur", lat: 26.91, lon: 75.79, date: "9 January", happening: "One pink auto meets the Pink City" },
    { city: "Kota", lat: 25.18, lon: 75.84, date: "11 January", happening: "A study break for the whole hostel" },
    { city: "Ahmedabad", lat: 23.02, lon: 72.57, date: "12 January", happening: "Kites up, jelly down" },
    { city: "Vadodara", lat: 22.31, lon: 73.18, date: "14 January", happening: "A lap of the campus, slowly" },
    { city: "Mumbai", lat: 19.08, lon: 72.88, date: "16 January", happening: "Pouches at Marine Drive at sunrise" },
    { city: "Pune", lat: 18.52, lon: 73.86, date: "18 January", happening: "The crew takes on a dare" },
    { city: "Goa", lat: 15.49, lon: 73.83, date: "19 January", happening: "Parked by the sea, sand in everything" },
    { city: "Bangalore", lat: 12.97, lon: 77.59, date: "21 January", happening: "Stuck in traffic with jelly" },
    { city: "Pondicherry", lat: 11.94, lon: 79.81, date: "23 January", happening: "Pink auto, yellow street" },
    { city: "Kochi", lat: 9.93, lon: 76.27, date: "25 January", happening: "Jelly by the fishing nets" },
    { city: "Thiruvananthapuram", lat: 8.52, lon: 76.94, date: "26 January", happening: "The longest name on the route" },
    { city: "Kanyakumari", lat: 8.09, lon: 77.54, date: "28 January", happening: "The road runs out" },
  ] satisfies Stop[] as readonly Stop[],
};

export type Dare = { text: string; /** Set once a picked dare has turned into something real. */ became?: "Milestone" | "Event" };

/** Letters in a dare. Kept apart from the sample dares, so the browser never downloads those on the live site. */
export const dareLimit = 80;

export const dares = {
  sample: true,
  /** The first three are the brief's own samples. */
  wall: [
    { text: "Get a truck artist to paint the back of the auto", became: "Event" },
    { text: "Name the auto after the 1,000th buyer", became: "Milestone" },
    { text: "Hand out pouches at Marine Drive at sunrise", became: "Event" },
    { text: "Order chai in every city's own language" },
    { text: "Sing one full song with a stranger's dhol" },
    { text: "Let a grandmother pick the next flavour name" },
  ] satisfies Dare[] as readonly Dare[],
};

export type Postcard = {
  id: string;
  city: string;
  /** ISO day, such as "2027-01-02". */
  date: string;
  note: string;
  /** A client photo. A postcard can also be words only. */
  photo?: { src: string; width: number; height: number; alt: string };
};

/** Real updates come from the crew, through the database. These stand in for them in previews. */
export const postcards = {
  sample: true,
  cards: [
    {
      id: "sample-delhi", city: "Delhi", date: "2027-01-07", note: "Fog till eleven. The auto waited, the chai did not.",
      photo: { src: "/assets/auto/real-auto-paint.webp", width: 1120, height: 800, alt: "The front corner of the auto, painted with paisley, flowers and flames" },
    },
    { id: "sample-amritsar", city: "Amritsar", date: "2027-01-05", note: "Three people asked if the jelly was a drink. Two of them were already drinking it." },
    { id: "sample-jammu", city: "Jammu", date: "2027-01-02", note: "Engine on. Sixteen cities to go." },
  ] satisfies Postcard[] as readonly Postcard[],
};

export type Faq = { question: string; /** Null until NoKlu answers. An unanswered question is only ever shown in previews. */ answer: string | null };

/** Every answer here comes from NoKlu's own page, the packs, or how this site works. */
export const faqs: readonly Faq[] = [
  { question: "What is the Bharat Yatra?", answer: "One pink auto driving from Jammu to Kanyakumari with NoKlu jelly on board. It leaves on 2 January and plans 16 cities in 27 days." },
  { question: "What are the three jellies?", answer: "Pulp Fiction is the Hydration Jelly, Electric Currant is the Energy Jelly and Cheeky Lychee is the Vitamin Jelly. Each pouch is 150 ml, with zero added sugar." },
  { question: "Can I track the auto live?", answer: "No. The crew updates the city by hand, a little late, so nobody chases them down the highway." },
  { question: "Who can send a dare?", answer: null },
  { question: "How do I order, and how can I pay?", answer: null },
  { question: "When will my jelly arrive, and what does delivery cost?", answer: null },
  { question: "Can I cancel or return an order?", answer: null },
  { question: "What is in the jelly?", answer: null },
  { question: "How do I reach NoKlu?", answer: null },
];

/** Filled in once NoKlu supplies the pages. A link without an address is not shown. */
export const legalLinks: readonly { label: string; href: string | null }[] = [
  { label: "Privacy", href: null },
  { label: "Terms", href: null },
  { label: "Shipping and returns", href: null },
  { label: "Contact", href: null },
];

export const instagram = "https://www.instagram.com/noklu.in/";

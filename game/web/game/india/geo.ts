import map from "./states.json";

export type Box = readonly [number, number, number, number];
export const MAP = map as unknown as { width: number; height: number; projection: { n: number; f: number; r0: number; lon0: number; x0: number; y0: number; scale: number; pad: number }; states: Record<string, { d: string; box: Box }> };

const RAD = Math.PI / 180;
/** Where a place is on the map. The same projection as in tools/india-map.mjs. */
export function project(lat: number, lon: number): [number, number] {
  const { n, f, r0, lon0, x0, y0, scale, pad } = MAP.projection;
  const r = f / Math.tan(Math.PI / 4 + (lat * RAD) / 2) ** n;
  const turn = n * (lon - lon0) * RAD;
  return [(r * Math.sin(turn) - x0) * scale + pad, (-(r0 - r * Math.cos(turn)) - y0) * scale + pad];
}

/** Flat poster colours. No two neighbours share one. */
export const STATE_COLORS: Record<string, string> = {
  ladakh: "#c9a27a",
  "jammu-and-kashmir": "#9fc8ee",
  "himachal-pradesh": "#5fae82",
  punjab: "#f2c22e",
  chandigarh: "#ff7aa8",
  haryana: "#a9c74f",
  delhi: "#e4572e",
  uttarakhand: "#7a9fd6",
  rajasthan: "#f0a04b",
  "uttar-pradesh": "#e98a9b",
  gujarat: "#f4e0b0",
  "madhya-pradesh": "#7fb560",
  bihar: "#c58bd1",
  sikkim: "#f08a5d",
  "west-bengal": "#f5b93c",
  assam: "#66b98f",
  "arunachal-pradesh": "#8f9fe0",
  nagaland: "#e87f6e",
  manipur: "#f3cf63",
  mizoram: "#79b8c9",
  tripura: "#d884b4",
  meghalaya: "#8fc6e8",
  jharkhand: "#b98a5e",
  odisha: "#5cb8b2",
  chhattisgarh: "#d9b04a",
  maharashtra: "#e27d60",
  goa: "#3fb6c8",
  telangana: "#b596d9",
  "andhra-pradesh": "#ef9ab0",
  karnataka: "#e9b44c",
  "tamil-nadu": "#d96c75",
  kerala: "#4fae5c",
  puducherry: "#ffd84a",
  "andaman-and-nicobar-islands": "#3fa58f",
  lakshadweep: "#35b9b0",
  "dadra-and-nagar-haveli-and-daman-and-diu": "#a07be0",
};

/** Names written on the map: text and centre. The others are too small and show their name on hover. */
export const LABELS: Record<string, readonly [string, number, number, number?]> = {
  ladakh: ["Ladakh", 332, 112],
  "jammu-and-kashmir": ["J & K", 251, 150],
  "himachal-pradesh": ["Himachal", 330, 208, 0.8],
  punjab: ["Punjab", 268, 254, 0.9],
  haryana: ["Haryana", 298, 312, 0.75],
  uttarakhand: ["Uttarakhand", 392, 285, 0.75],
  rajasthan: ["Rajasthan", 205, 400, 1.2],
  "uttar-pradesh": ["Uttar Pradesh", 440, 400, 1.1],
  gujarat: ["Gujarat", 135, 560, 1.1],
  "madhya-pradesh": ["Madhya Pradesh", 345, 540, 1.1],
  bihar: ["Bihar", 605, 447],
  jharkhand: ["Jharkhand", 595, 520, 0.9],
  "west-bengal": ["W. Bengal", 685, 540, 0.8],
  assam: ["Assam", 805, 402, 0.9],
  "arunachal-pradesh": ["Arunachal", 885, 325, 0.9],
  chhattisgarh: ["Chhattisgarh", 497, 610, 0.85],
  odisha: ["Odisha", 580, 632],
  maharashtra: ["Maharashtra", 300, 680, 1.2],
  telangana: ["Telangana", 388, 740],
  "andhra-pradesh": ["Andhra Pradesh", 375, 850, 0.85],
  karnataka: ["Karnataka", 268, 850],
  kerala: ["Kerala", 282, 1010, 0.8],
  "tamil-nadu": ["Tamil Nadu", 365, 985, 0.95],
};

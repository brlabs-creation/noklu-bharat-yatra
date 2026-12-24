import { readFile } from "node:fs/promises";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { parseEvent } from "@auto-chaos/shared/analytics";
import { BRAND, brandLogo, checkBrand, type Brand } from "../brand";

const file = (src: string) => `public${src}`;

describe("the brand settings", () => {
  it("never lets the grey test block reach players", () => {
    const test: Brand = { ...BRAND, testBlock: true };
    expect(() => checkBrand(test, true)).toThrow(/LOGO/);
    expect(() => checkBrand(test, false)).not.toThrow();
    expect(() => checkBrand(BRAND, true)).not.toThrow();
  });

  it("refuses products without a written approval", () => {
    const early: Brand = { ...BRAND, products: [{ id: "x", name: "x", image: "/x.webp", line: "x", approvedBy: "" }] };
    expect(() => checkBrand(early, true)).toThrow(/approval/);
    expect(() => checkBrand({ ...early, approval: { ...early.approval, products: "approved" } }, true)).not.toThrow();
  });

  it("puts the full-colour logo on a plain plate when another version is missing", () => {
    expect(brandLogo("white")).toMatchObject({ src: BRAND.logos.full!.src, plate: true });
    expect(brandLogo("full")).toMatchObject({ plate: false });
  });

  it("keeps the logo round, undistorted and see-through outside the circle", async () => {
    const { src, width, height } = BRAND.logos.full!;
    const { data, info } = await sharp(await readFile(file(src))).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    expect([info.width, info.height]).toEqual([width, height]);
    const alpha = (x: number, y: number) => data[(y * info.width + x) * 4 + 3];
    expect([alpha(2, 2), alpha(477, 2), alpha(2, 477), alpha(477, 477)]).toEqual([0, 0, 0, 0]);
    expect([alpha(240, 240), alpha(240, 4), alpha(4, 240)]).toEqual([255, 255, 255]);
  });
});

describe("brand events", () => {
  it("accepts only known places and buttons, and nothing about the player", () => {
    expect(parseEvent({ name: "brand_logo_seen", props: { place: "landing" } })).not.toBeNull();
    expect(parseEvent({ name: "brand_logo_seen", props: { place: "everywhere" } })).toBeNull();
    expect(parseEvent({ name: "brand_cta_clicked", props: { cta: "discover" } })).not.toBeNull();
    expect(parseEvent({ name: "brand_cta_clicked", props: { cta: "discover", name: "Asha" } })).toBeNull();
    expect(parseEvent({ name: "destination_selected", props: { state: "rajasthan", city: "jaipur", source: "explore" } })).not.toBeNull();
    expect(parseEvent({ name: "destination_selected", props: { state: "rajasthan", city: "26.9 75.8", source: "explore" } })).toBeNull();
  });
});

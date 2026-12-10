import { describe, expect, it } from "vitest";
import { STEEL_SECTIONS, searchSections, type SteelSection } from "./steel-sections";

/** Relative difference between a tabulated and a computed value. */
const drift = (tabulated: number, computed: number) =>
  Math.abs(tabulated - computed) / computed;

/** I and H sections computed exactly from plates plus four root fillets. */
function doublySymmetric(s: SteelSection) {
  const { h, b, tw, tf, r } = s;
  const web = h - 2 * tf;
  const filletArea = (1 - Math.PI / 4) * r * r;
  const filletOffset = 0.2234 * r; // centroid from the two flat faces
  const filletOwn = 0.007545 * r ** 4;

  const area = 2 * b * tf + web * tw + 4 * filletArea;
  const dx = web / 2 - filletOffset;
  const dy = tw / 2 + filletOffset;
  const Ix = (b * h ** 3 - (b - tw) * web ** 3) / 12 + 4 * (filletOwn + filletArea * dx * dx);
  const Iy = (2 * tf * b ** 3 + web * tw ** 3) / 12 + 4 * (filletOwn + filletArea * dy * dy);
  return { area: area / 100, Ix: Ix / 1e4, Iy: Iy / 1e4 };
}

/** Channels approximated with parallel flanges of the mean thickness. */
function channel(s: SteelSection) {
  const { h, b, tw, tf } = s;
  const web = h - 2 * tf;
  const area = 2 * b * tf + web * tw;
  const Ix = (b * h ** 3 - (b - tw) * web ** 3) / 12;
  return { area: area / 100, Ix: Ix / 1e4 };
}

describe("steel section table", () => {
  it("holds 68 sections with unique ids", () => {
    expect(STEEL_SECTIONS).toHaveLength(68);
    expect(new Set(STEEL_SECTIONS.map((s) => s.id)).size).toBe(68);
  });

  it.each(STEEL_SECTIONS.filter((s) => s.family !== "UPN"))(
    "$designation matches properties computed from its dimensions",
    (s) => {
      const computed = doublySymmetric(s);
      expect(drift(s.area, computed.area)).toBeLessThan(0.01);
      expect(drift(s.Ix, computed.Ix)).toBeLessThan(0.01);
      expect(drift(s.Iy, computed.Iy)).toBeLessThan(0.015);
      expect(drift(s.Wy, s.Iy / (s.b / 20))).toBeLessThan(0.01);
    },
  );

  it.each(STEEL_SECTIONS.filter((s) => s.family === "UPN"))(
    "$designation is consistent with a parallel-flange approximation",
    (s) => {
      const computed = channel(s);
      expect(drift(s.area, computed.area)).toBeLessThan(0.03);
      expect(drift(s.Ix, computed.Ix)).toBeLessThan(0.04);
      expect(s.Iy).toBeLessThan(s.Ix);
    },
  );

  it.each(STEEL_SECTIONS)("$designation has consistent mass and strong-axis modulus", (s) => {
    expect(drift(s.mass, s.area * 0.785)).toBeLessThan(0.012);
    expect(drift(s.Wx, s.Ix / (s.h / 20))).toBeLessThan(0.01);
  });
});

describe("searchSections", () => {
  it("accepts any spelling of a designation", () => {
    for (const query of ["ipe 200", "IPE200", "ipe-200"]) {
      expect(searchSections(query).map((s) => s.id)).toEqual(["IPE200"]);
    }
    expect(searchSections("heb200").map((s) => s.id)).toEqual(["HEB200"]);
    expect(searchSections("HE 200 B").map((s) => s.id)).toEqual(["HEB200"]);
  });

  it("matches a bare size across families and honours the family filter", () => {
    expect(searchSections("300").map((s) => s.id)).toEqual(["IPE300", "HEA300", "HEB300", "UPN300"]);
    expect(searchSections("300", "UPN").map((s) => s.id)).toEqual(["UPN300"]);
    expect(searchSections("", "HEA")).toHaveLength(19);
  });
});

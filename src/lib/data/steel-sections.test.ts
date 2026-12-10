import { describe, expect, it } from "vitest";
import {
  STEEL_SECTIONS,
  angleProperties,
  findSection,
  iShapeProperties,
  lippedChannelProperties,
  searchSections,
} from "./steel-sections";

const drift = (value: number, reference: number) => Math.abs(value - reference) / reference;
const family = (name: string) => STEEL_SECTIONS.filter((s) => s.family === name);

describe("steel section table", () => {
  it("holds every family with unique ids", () => {
    expect(family("W")).toHaveLength(83);
    expect(family("C")).toHaveLength(19);
    expect(family("H")).toHaveLength(27);
    expect(family("L")).toHaveLength(12);
    expect(family("LC")).toHaveLength(12);
    expect(new Set(STEEL_SECTIONS.map((s) => s.id)).size).toBe(STEEL_SECTIONS.length);
  });

  // The root fillet is solved from the unit mass. A wrong dimension or mass shows up
  // as a fillet no mill would roll, which makes this a check on every data row.
  it.each(family("W"))("$designation has plausible rolled dimensions", (s) => {
    const { radius } = iShapeProperties(s.h, s.b, s.tw, s.tf, s.area * 100);
    expect(radius).toBeGreaterThan(3);
    expect(radius).toBeLessThan(24);
    expect(radius / s.tf).toBeLessThan(2.2);
  });

  it.each(family("H"))("$designation has plausible rolled dimensions", (s) => {
    const { radius } = iShapeProperties(s.h, s.b, s.tw, s.tf, s.area * 100);
    expect(radius).toBeGreaterThan(5);
    expect(radius).toBeLessThan(28);
  });

  it("reproduces AISC handbook values for W shapes", () => {
    // Designation, Ix and Iy in in⁴ from the AISC Steel Construction Manual.
    const handbook: [string, number, number][] = [
      ["W6X15", 29.1, 9.32],
      ["W8X31", 110, 37.1],
      ["W10X49", 272, 93.4],
      ["W12X26", 204, 17.3],
      ["W14X22", 199, 7.0],
      ["W16X40", 518, 28.9],
      ["W18X35", 510, 15.3],
      ["W21X44", 843, 20.7],
      ["W24X55", 1350, 29.1],
    ];
    for (const [id, Ix, Iy] of handbook) {
      const s = findSection(id)!;
      expect(drift(s.Ix, Ix * 41.623143), id).toBeLessThan(0.015);
      expect(drift(s.Iy, Iy * 41.623143), id).toBeLessThan(0.02);
    }
  });

  it("reproduces JIS table values for H-beams", () => {
    // Designation, Ix and Iy in cm⁴ from JIS G 3192.
    const table: [string, number, number][] = [
      ["H100X100", 383, 134],
      ["H150X150", 1640, 563],
      ["H200X100", 1840, 134],
      ["H200X200", 4720, 1600],
      ["H300X150", 7210, 508],
      ["H400X200", 23700, 1740],
    ];
    for (const [id, Ix, Iy] of table) {
      const s = findSection(id)!;
      expect(drift(s.Ix, Ix), id).toBeLessThan(0.02);
      expect(drift(s.Iy, Iy), id).toBeLessThan(0.02);
    }
  });

  it.each(family("C"))("$designation is internally consistent", (s) => {
    // Handbook values against a parallel-flange estimate from the same dimensions.
    const web = s.h - 2 * s.tf;
    const estimate = (s.b * s.h ** 3 - (s.b - s.tw) * web ** 3) / 12 / 1e4;
    expect(drift(s.Ix, estimate)).toBeLessThan(0.05);
    expect(drift(s.Wx, s.Ix / (s.h / 20))).toBeLessThan(0.012);
    expect(drift(s.mass, s.area * 0.785)).toBeLessThan(0.02);
    expect(s.Iy).toBeLessThan(s.Ix);
    expect(s.Wy).toBeLessThan(s.Wx);
  });

  it("computes angle bars close to JIS values", () => {
    // L 50×50×6: A 5.644 cm², Ix 12.6 cm⁴ with rounded corners.
    const { area, I, centroid } = angleProperties(50, 6);
    expect(area / 100).toBeCloseTo(5.64, 2);
    expect(drift(I / 1e4, 12.6)).toBeLessThan(0.06);
    expect(drift(centroid, 14.4)).toBeLessThan(0.04);
    expect(findSection("L50X50X6")!.mass).toBeCloseTo(4.43, 2);
  });

  it("computes lipped channels close to JIS values", () => {
    // LC 100×50×20×2.3: A 5.172 cm², Ix 80.7 cm⁴, Iy 19.0 cm⁴ with rounded corners.
    const p = lippedChannelProperties(100, 50, 20, 2.3);
    expect(drift(p.area / 100, 5.172)).toBeLessThan(0.04);
    expect(drift(p.Ix / 1e4, 80.7)).toBeLessThan(0.05);
    expect(drift(p.Iy / 1e4, 19.0)).toBeLessThan(0.08);
  });

  it.each(STEEL_SECTIONS)("$designation has positive, ordered properties", (s) => {
    for (const value of [s.h, s.b, s.tw, s.tf, s.area, s.mass, s.Ix, s.Wx, s.Iy, s.Wy]) {
      expect(value).toBeGreaterThan(0);
    }
    expect(s.Ix).toBeGreaterThanOrEqual(s.Iy);
  });
});

describe("searchSections", () => {
  it("accepts any spelling of a designation", () => {
    for (const query of ["w8x31", "W 8 x 31", "W8×31"]) {
      expect(searchSections(query).map((s) => s.id)).toEqual(["W8X31"]);
    }
    expect(searchSections("c6x8.2").map((s) => s.id)).toEqual(["C6X8.2"]);
    expect(searchSections("L50x50x6").map((s) => s.id)).toEqual(["L50X50X6"]);
    expect(searchSections("200x100", "H").map((s) => s.id)).toEqual(["H200X100"]);
  });

  it("honours the family filter and an empty query", () => {
    expect(searchSections("", "LC")).toHaveLength(12);
    expect(searchSections("w12").every((s) => s.family === "W")).toBe(true);
    expect(searchSections("zzz")).toHaveLength(0);
  });
});

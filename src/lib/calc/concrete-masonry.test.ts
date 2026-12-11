import { describe, expect, it } from "vitest";
import { mixEstimate } from "./concrete";
import { chbEstimate, plasterEstimate } from "./masonry";
import {
  compressionDevelopment,
  compressionLap,
  hookDevelopment,
  spliceLengths,
  tensionDevelopment,
  tensionLap,
} from "./rebar";

describe("concrete by class of mixture", () => {
  const cube = { length: 1, width: 1, thickness: 1, count: 1, wastagePct: 0 };

  it("matches the per cubic metre table for 40 kg bags", () => {
    const a = mixEstimate({ ...cube, concreteClass: "A", bagKg: 40 })!;
    expect(a.cementBags).toBe(9);
    expect(a.sandVolume).toBe(0.5);
    expect(a.gravelVolume).toBe(1);
    expect(mixEstimate({ ...cube, concreteClass: "AA", bagKg: 40 })!.cementBags).toBe(12);
    expect(mixEstimate({ ...cube, concreteClass: "B", bagKg: 40 })!.cementBags).toBe(7.5);
    expect(mixEstimate({ ...cube, concreteClass: "C", bagKg: 40 })!.cementBags).toBe(6);
  });

  it("matches the table for 50 kg bags", () => {
    expect(mixEstimate({ ...cube, concreteClass: "AA", bagKg: 50 })!.cementBags).toBe(9.5);
    expect(mixEstimate({ ...cube, concreteClass: "A", bagKg: 50 })!.cementBags).toBe(7);
  });

  it("scales by volume, member count and wastage", () => {
    // Ten 0.30 x 0.30 x 3.0 m columns, class A, 5% wastage.
    const r = mixEstimate({
      length: 0.3,
      width: 0.3,
      thickness: 3,
      count: 10,
      concreteClass: "A",
      wastagePct: 5,
      bagKg: 40,
    })!;
    expect(r.volume).toBeCloseTo(2.7, 9);
    expect(r.orderVolume).toBeCloseTo(2.835, 9);
    expect(r.cementBags).toBeCloseTo(25.515, 9);
    expect(r.cementBagsWhole).toBe(26);
    expect(r.sandVolume).toBeCloseTo(1.4175, 9);
    expect(r.gravelVolume).toBeCloseTo(2.835, 9);
  });

  it("rejects empty input", () => {
    expect(mixEstimate({ ...cube, thickness: 0, concreteClass: "A", bagKg: 40 })).toBeNull();
    expect(mixEstimate({ ...cube, count: NaN, concreteClass: "A", bagKg: 40 })).toBeNull();
  });
});

describe("splices to NSCP 2015", () => {
  const bar = { fc: 20.7, fy: 415, topBar: false, epoxy: false, wellSpaced: true };

  it("develops small and large bars with the short equation", () => {
    // fy / (2.1 sqrt f'c) = 43.4 diameters up to 20 mm, fy / (1.7 sqrt f'c) = 53.7 above.
    expect(tensionDevelopment({ ...bar, diameter: 16 })).toBeCloseTo(695.0, 0);
    expect(tensionDevelopment({ ...bar, diameter: 20 })).toBeCloseTo(868.7, 0);
    expect(tensionDevelopment({ ...bar, diameter: 25 })).toBeCloseTo(1341.4, 0);
  });

  it("makes Class B 1.3 times Class A", () => {
    expect(tensionLap({ ...bar, diameter: 16 }, "A")).toBeCloseTo(695.0, 0);
    expect(tensionLap({ ...bar, diameter: 16 }, "B")).toBeCloseTo(903.5, 0);
    expect(tensionLap({ ...bar, diameter: 25 }, "B")).toBeCloseTo(1743.8, 0);
  });

  it("lengthens top bars, epoxy bars and tight spacing", () => {
    const base = tensionDevelopment({ ...bar, diameter: 16 });
    expect(tensionDevelopment({ ...bar, diameter: 16, topBar: true })).toBeCloseTo(base * 1.3, 6);
    // Top and epoxy together are capped at 1.7.
    expect(tensionDevelopment({ ...bar, diameter: 16, topBar: true, epoxy: true })).toBeCloseTo(base * 1.7, 6);
    expect(tensionDevelopment({ ...bar, diameter: 16, wellSpaced: false })).toBeCloseTo(base * 1.5, 6);
  });

  it("never goes under 300 mm in tension", () => {
    const small = { ...bar, fy: 230, fc: 41.4, diameter: 10 };
    expect(tensionDevelopment(small)).toBe(300);
    expect(tensionLap(small, "B")).toBe(300);
  });

  it("follows the compression rules", () => {
    expect(compressionDevelopment(16, 20.7, 415)).toBeCloseTo(350.3, 0);
    // 0.071 fy db, one third longer because f'c is under 21 MPa.
    expect(compressionLap(16, 20.7, 415)).toBeCloseTo(0.071 * 415 * 16 * (4 / 3), 6);
    expect(compressionLap(16, 27.6, 415)).toBeCloseTo(471.4, 0);
    // Above 420 MPa: (0.13 fy - 24) db.
    expect(compressionLap(25, 27.6, 520)).toBeCloseTo((0.13 * 520 - 24) * 25, 6);
    expect(compressionLap(10, 27.6, 230)).toBe(300);
  });

  it("develops a standard hook", () => {
    expect(hookDevelopment(16, 20.7, 415)).toBeCloseTo(350.0, 0);
    expect(hookDevelopment(10, 41.4, 230)).toBe(150);
  });

  it("refuses laps above 36 mm", () => {
    expect(spliceLengths({ ...bar, diameter: 36 })!.lapPermitted).toBe(true);
    expect(spliceLengths({ ...bar, diameter: 40 })!.lapPermitted).toBe(false);
    expect(spliceLengths({ ...bar, diameter: NaN })).toBeNull();
  });
});

describe("CHB wall", () => {
  const wall = {
    wallLength: 6,
    wallHeight: 3,
    openingsArea: 0,
    thickness: "150" as const,
    mortarClass: "B" as const,
    plasterSides: 0,
    plasterThickness: 16,
    plasterClass: "B" as const,
    verticalSpacing: "80" as const,
    horizontalLayers: "3" as const,
    barDiameter: 10,
    barLength: 6,
    wastagePct: 0,
    bagKg: 40 as const,
  };

  it("counts 12.5 blocks per square metre", () => {
    const r = chbEstimate(wall)!;
    expect(r.netArea).toBe(18);
    expect(r.blocks).toBe(225);
    expect(r.blocksToOrder).toBe(225);
  });

  it("fills the cells: about one bag per square metre for 15 cm blocks", () => {
    const r = chbEstimate(wall)!;
    // 18 m² x 0.0844 m³ x 12 bags = 18.23 bags; the book lists 1.018 bags per m².
    expect(r.layingCementBags).toBeCloseTo(18.23, 2);
    expect(Math.abs(r.layingCementBags / r.netArea - 1.018)).toBeLessThan(0.01);
    expect(r.layingSand).toBeCloseTo(1.519, 3);
  });

  it("matches the 10 cm and 20 cm table rows", () => {
    expect(chbEstimate({ ...wall, thickness: "100" })!.layingCementBags / 18).toBeCloseTo(0.522, 3);
    expect(chbEstimate({ ...wall, thickness: "200" })!.layingCementBags / 18).toBeCloseTo(1.5, 9);
  });

  it("adds plaster on both faces", () => {
    const r = chbEstimate({ ...wall, plasterSides: 2 })!;
    // 36 m² x 16 mm = 0.576 m³; class B is 0.192 bags per m².
    expect(r.plasterCementBags).toBeCloseTo(36 * 0.192, 6);
    expect(r.plasterSand).toBeCloseTo(0.576, 9);
    expect(r.cementBags).toBeCloseTo(r.layingCementBags + r.plasterCementBags, 9);
  });

  it("takes off the reinforcement", () => {
    const r = chbEstimate(wall)!;
    expect(r.verticalBarLength).toBeCloseTo(18 * 1.6, 9);
    expect(r.horizontalBarLength).toBeCloseTo(18 * 2.15, 9);
    expect(r.barLengthTotal).toBeCloseTo(67.5, 9);
    expect(r.barPieces).toBe(12);
    expect(r.barKg).toBeCloseTo(67.5 * 0.617, 1);
  });

  it("deducts openings and adds wastage", () => {
    const r = chbEstimate({ ...wall, openingsArea: 2, wastagePct: 5 })!;
    expect(r.netArea).toBe(16);
    expect(r.blocksToOrder).toBe(210);
    expect(chbEstimate({ ...wall, openingsArea: 18 })).toBeNull();
  });
});

describe("plaster", () => {
  it("uses area x thickness and the mortar class", () => {
    const r = plasterEstimate(10, 16, "A", 40)!;
    expect(r.volume).toBeCloseTo(0.16, 9);
    expect(r.cementBags).toBeCloseTo(2.88, 9);
    expect(r.sand).toBeCloseTo(0.16, 9);
    expect(plasterEstimate(10, 16, "C", 50)!.cementBags).toBeCloseTo(1.12, 9);
    expect(plasterEstimate(0, 16, "A", 40)).toBeNull();
  });
});

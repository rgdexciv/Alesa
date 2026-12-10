import { describe, expect, it } from "vitest";
import {
  BOARD_FOOT_M3,
  CONCRETE_STRENGTHS_PSI,
  NOMINAL_SIZES,
  UNIT_GROUPS,
  boardFeet,
  convert,
  convertAll,
  lumberSize,
  lumberTally,
  nominalToMm,
} from "./units";

describe("unit conversion", () => {
  it("converts concrete strength and pressure", () => {
    expect(convert("pressure", 3000, "psi", "mpa")).toBeCloseTo(20.68, 2);
    expect(convert("pressure", 3000, "psi", "ksi")).toBeCloseTo(3, 9);
    expect(convert("pressure", 20.7, "mpa", "kpa")).toBeCloseTo(20700, 6);
    expect(convert("pressure", 1, "kgcm2", "mpa")).toBeCloseTo(0.0980665, 9);
    expect(convert("pressure", 3000, "psi", "kgcm2")).toBeCloseTo(210.92, 2);
  });

  it("matches the table of common concrete strengths", () => {
    const mpa = CONCRETE_STRENGTHS_PSI.map(
      (psi) => Math.round(convert("pressure", psi, "psi", "mpa")! * 10) / 10,
    );
    expect(mpa).toEqual([13.8, 17.2, 20.7, 24.1, 27.6, 34.5, 41.4]);
  });

  it("converts length", () => {
    expect(convert("length", 1, "m", "ft")).toBeCloseTo(3.28084, 5);
    expect(convert("length", 1, "ft", "in")).toBeCloseTo(12, 9);
    expect(convert("length", 1, "in", "mm")).toBeCloseTo(25.4, 9);
  });

  it("converts area", () => {
    expect(convert("area", 1, "ha", "m2")).toBe(10000);
    expect(convert("area", 1, "m2", "ft2")).toBeCloseTo(10.7639, 4);
  });

  it("converts volume", () => {
    expect(convert("volume", 1, "m3", "ft3")).toBeCloseTo(35.3147, 4);
    expect(convert("volume", 1, "m3", "l")).toBeCloseTo(1000, 9);
    expect(convert("volume", 1, "gal", "l")).toBeCloseTo(3.785411784, 9);
  });

  it("converts weight and force", () => {
    expect(convert("weight", 100, "kg", "lb")).toBeCloseTo(220.462, 3);
    expect(convert("weight", 1, "kn", "kg")).toBeCloseTo(101.9716, 4);
    expect(convert("weight", 1, "t", "kg")).toBe(1000);
  });

  it("converts to every unit of a group at once", () => {
    const all = convertAll("pressure", 3000, "psi")!;
    expect(Object.keys(all)).toEqual(["psi", "mpa", "kpa", "ksi", "kgcm2"]);
    expect(all.psi).toBeCloseTo(3000, 9);
    expect(all.mpa).toBeCloseTo(20.684, 3);
    expect(all.kpa).toBeCloseTo(20684.3, 1);
  });

  it("round-trips every unit", () => {
    for (const group of UNIT_GROUPS) {
      for (const unit of group.units) {
        const all = convertAll(group.id, 7, unit.id)!;
        for (const other of group.units) {
          expect(convert(group.id, all[other.id], other.id, unit.id)).toBeCloseTo(7, 9);
        }
      }
    }
  });

  it("rejects unknown units and empty input", () => {
    expect(convert("length", 1, "m", "psi")).toBeNull();
    expect(convert("length", NaN, "m", "ft")).toBeNull();
    expect(convertAll("length", 1, "furlong")).toBeNull();
    expect(convertAll("length", NaN, "m")).toBeNull();
  });
});

describe("board feet", () => {
  it("measures thickness × width × length / 12", () => {
    expect(boardFeet({ thickness: 2, width: 4, length: 12, pieces: 10 })).toBeCloseTo(80, 9);
    expect(boardFeet({ thickness: 1, width: 12, length: 1, pieces: 1 })).toBe(1);
    expect(boardFeet({ thickness: 2, width: 4, length: 0, pieces: 10 })).toBeNull();
    expect(boardFeet({ thickness: 2, width: 4, length: 12, pieces: NaN })).toBeNull();
  });

  it("is 144 cubic inches", () => {
    expect(BOARD_FOOT_M3).toBeCloseTo(144 * 0.0254 ** 3, 9);
  });

  it("totals a lumber list and skips incomplete lines", () => {
    const r = lumberTally(
      [
        { thickness: 2, width: 4, length: 12, pieces: 10 },
        { thickness: 2, width: 6, length: 16, pieces: 5 },
        { thickness: 1, width: NaN, length: 8, pieces: 4 },
      ],
      60,
    )!;
    expect(r.lines[0]).toBeCloseTo(80, 9);
    expect(r.lines[1]).toBeCloseTo(80, 9);
    expect(r.lines[2]).toBeNull();
    expect(r.pieces).toBe(15);
    expect(r.boardFeet).toBeCloseTo(160, 9);
    expect(r.volume).toBeCloseTo(160 * 0.002359737, 9);
    expect(r.cost).toBeCloseTo(9600, 9);
  });

  it("leaves the cost out without a price", () => {
    const line = { thickness: 2, width: 4, length: 12, pieces: 10 };
    expect(lumberTally([line])!.cost).toBeNull();
    expect(lumberTally([line], null)!.cost).toBeNull();
    expect(lumberTally([line])!.volume).toBeCloseTo(0.18878, 5);
    expect(lumberTally([{ ...line, pieces: 0 }])).toBeNull();
    expect(lumberTally([])).toBeNull();
  });
});

describe("lumber sizes", () => {
  it("converts nominal inches to whole millimetres", () => {
    expect([1, 2, 3, 4, 6, 8, 10, 12].map(nominalToMm)).toEqual([
      25, 51, 76, 102, 152, 203, 254, 305,
    ]);
  });

  it("describes a 2 × 4", () => {
    const r = lumberSize(2, 4, 12)!;
    expect(r.metricThickness).toBe(51);
    expect(r.metricWidth).toBe(102);
    expect(r.boardFeetPerPiece).toBeCloseTo(8, 9);
    expect(r.boardFeetPerMetre).toBeCloseTo(2.187, 3);
    expect(lumberSize(2, 4, 0)).toBeNull();
  });

  it("lists eighteen nominal sizes", () => {
    expect(NOMINAL_SIZES).toHaveLength(18);
    expect(NOMINAL_SIZES[0]).toEqual([1, 2]);
    expect(NOMINAL_SIZES[17]).toEqual([4, 6]);
  });
});

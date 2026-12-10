import { describe, expect, it } from "vitest";
import {
  elevationOnCurve,
  formatStation,
  horizontalCurve,
  radiusFromDegree,
  verticalCurve,
} from "./curves";

describe("horizontal curve", () => {
  it("matches the worked example: I = 60°, R = 200 m", () => {
    const r = horizontalCurve(60, 200)!;
    expect(r.tangent).toBeCloseTo(115.47, 3);
    expect(r.length).toBeCloseTo(209.44, 3);
    expect(r.external).toBeCloseTo(30.94, 3);
    expect(r.middleOrdinate).toBeCloseTo(26.795, 3);
    expect(r.longChord).toBeCloseTo(200, 9);
    expect(r.degreeOfCurve).toBeCloseTo(5.72958, 5);
    expect(r.pcStation).toBeNull();
    expect(r.ptStation).toBeNull();
  });

  it("stations the PC and PT from the PI", () => {
    const r = horizontalCurve(60, 200, 1234.56)!;
    // PC = PI − T and PT = PC + L: 1+119.09 and 1+328.53.
    expect(r.pcStation).toBeCloseTo(1119.09, 2);
    expect(r.ptStation).toBeCloseTo(1328.53, 2);
    expect(r.ptStation! - r.pcStation!).toBeCloseTo(r.length, 9);
    expect(horizontalCurve(60, 200, 0)!.pcStation).toBeCloseTo(-115.47, 3);
  });

  it("converts the degree of curve on a 20 m arc", () => {
    expect(radiusFromDegree(1)).toBeCloseTo(1145.916, 9);
    expect(radiusFromDegree(4)).toBeCloseTo(286.479, 9);
    expect(horizontalCurve(60, radiusFromDegree(5.72958)!)!.radius).toBeCloseTo(200, 4);
    expect(radiusFromDegree(0)).toBeNull();
    expect(radiusFromDegree(NaN)).toBeNull();
  });

  it("rejects angles and radii out of range", () => {
    expect(horizontalCurve(0, 200)).toBeNull();
    expect(horizontalCurve(180, 200)).toBeNull();
    expect(horizontalCurve(-10, 200)).toBeNull();
    expect(horizontalCurve(60, 0)).toBeNull();
    expect(horizontalCurve(NaN, 200)).toBeNull();
    expect(horizontalCurve(179.9, 200)).not.toBeNull();
  });
});

describe("vertical curve", () => {
  const crest = { g1: 3, g2: -2, length: 200, pviStation: 1000, pviElevation: 50 };

  it("matches the worked crest: +3% to −2% over 200 m", () => {
    const r = verticalCurve(crest)!;
    expect(r.kind).toBe("crest");
    expect(r.gradeChange).toBe(-5);
    expect(r.pvc.station).toBe(900);
    expect(r.pvc.elevation).toBeCloseTo(47, 9);
    expect(r.pvt.station).toBe(1100);
    expect(r.pvt.elevation).toBeCloseTo(48, 9);
    expect(r.turning!.distance).toBeCloseTo(120, 9);
    expect(r.turning!.station).toBeCloseTo(1020, 9);
    expect(r.turning!.elevation).toBeCloseTo(48.8, 9);
    expect(r.k).toBeCloseTo(40, 9);
  });

  it("finds the low point of a sag", () => {
    const r = verticalCurve({ g1: -4, g2: 2, length: 120, pviStation: 500, pviElevation: 20 })!;
    expect(r.kind).toBe("sag");
    expect(r.gradeChange).toBe(6);
    expect(r.k).toBeCloseTo(20, 9);
    expect(r.pvc.elevation).toBeCloseTo(22.4, 9);
    expect(r.pvt.elevation).toBeCloseTo(21.2, 9);
    // x = 4 × 120 / 6 = 80 m from the PVC at station 440.
    expect(r.turning!.station).toBeCloseTo(520, 9);
    expect(r.turning!.elevation).toBeCloseTo(22.4 - 0.04 * 80 + (6 / (200 * 120)) * 80 * 80, 9);
  });

  it("has no high or low point when both grades run the same way", () => {
    const r = verticalCurve({ g1: 1, g2: 4, length: 150, pviStation: 300, pviElevation: 10 })!;
    expect(r.kind).toBe("sag");
    expect(r.turning).toBeNull();
    expect(r.k).toBeCloseTo(50, 9);
  });

  it("puts the turning point at the PVC when the grade in is level", () => {
    const r = verticalCurve({ g1: 0, g2: -2, length: 100, pviStation: 200, pviElevation: 30 })!;
    expect(r.turning!.distance).toBe(0);
    expect(r.turning!.station).toBe(r.pvc.station);
    expect(r.turning!.elevation).toBeCloseTo(30, 9);
  });

  it("gives elevations along the curve and none off it", () => {
    const r = verticalCurve(crest)!;
    expect(elevationOnCurve(r, 900)).toBeCloseTo(47, 9);
    expect(elevationOnCurve(r, 1000)).toBeCloseTo(48.75, 9);
    expect(elevationOnCurve(r, 1020)).toBeCloseTo(48.8, 9);
    expect(elevationOnCurve(r, 1100)).toBeCloseTo(48, 9);
    expect(elevationOnCurve(r, 899.99)).toBeNull();
    expect(elevationOnCurve(r, 1100.01)).toBeNull();
    expect(elevationOnCurve(r, NaN)).toBeNull();
  });

  it("rejects equal grades and missing input", () => {
    expect(verticalCurve({ ...crest, g2: 3 })).toBeNull();
    expect(verticalCurve({ ...crest, length: 0 })).toBeNull();
    expect(verticalCurve({ ...crest, g1: NaN })).toBeNull();
    expect(verticalCurve({ ...crest, pviElevation: NaN })).toBeNull();
  });
});

describe("station format", () => {
  it("writes kilometres + metres", () => {
    expect(formatStation(1234.56)).toBe("1+234.56");
    expect(formatStation(900)).toBe("0+900.00");
    expect(formatStation(5.5)).toBe("0+005.50");
    expect(formatStation(12345.678)).toBe("12+345.68");
    expect(formatStation(1020, 0)).toBe("1+020");
    expect(formatStation(1234.56, 1)).toBe("1+234.6");
  });

  it("carries rounding into the kilometres and keeps the sign", () => {
    expect(formatStation(999.996)).toBe("1+000.00");
    expect(formatStation(-115.47)).toBe("−0+115.47");
    expect(formatStation(-0.001)).toBe("0+000.00");
  });
});

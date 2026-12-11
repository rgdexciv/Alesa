import { describe, expect, it } from "vitest";
import {
  baseShear,
  exposureCoefficient,
  loadCombinations,
  nearSourceFactors,
  seismicCoefficients,
  velocityPressure,
  wallPressures,
} from "./nscp";
import {
  beamFlexure,
  beamShear,
  beta1,
  columnAxial,
  flexurePhi,
  oneWaySlab,
  requiredSteel,
  slabMinThickness,
  squareFooting,
  factoredGravity,
  temperatureRatio,
} from "./rc";

describe("load combinations", () => {
  const loads = { D: 100, L: 60, Lr: 10, W: 40, E: 80 };

  it("factors the strength combinations", () => {
    const r = loadCombinations(loads, 0.5)!;
    const value = (label: string) => r.strength.find((c) => c.label === label)!.value;
    expect(value("1.4D")).toBeCloseTo(140, 9);
    expect(value("1.2D + 1.6L + 0.5Lr")).toBeCloseTo(221, 9);
    expect(value("1.2D + 1.6Lr + 0.5L")).toBeCloseTo(166, 9);
    expect(value("1.2D + 1.6Lr + 0.5W")).toBeCloseTo(156, 9);
    expect(value("1.2D + 1.0W + 0.5L + 0.5Lr")).toBeCloseTo(195, 9);
    expect(value("1.2D + 1.0E + 0.5L")).toBeCloseTo(230, 9);
    expect(value("0.9D − 1.0W")).toBeCloseTo(50, 9);
    expect(value("0.9D − 1.0E")).toBeCloseTo(10, 9);
    expect(r.maxStrength.label).toBe("1.2D + 1.0E + 0.5L");
    expect(r.minStrength.label).toBe("0.9D − 1.0E");
  });

  it("uses f1 = 1.0 for assembly and heavy live load", () => {
    const r = loadCombinations(loads, 1)!;
    expect(r.strength.find((c) => c.label === "1.2D + 1.0E + 1.0L")!.value).toBeCloseTo(260, 9);
  });

  it("gives the allowable stress combinations", () => {
    const r = loadCombinations(loads, 0.5)!;
    const value = (label: string) => r.allowable.find((c) => c.label === label)!.value;
    expect(value("D + L")).toBe(160);
    expect(value("D + 0.75(L + Lr)")).toBeCloseTo(152.5, 9);
    expect(value("D + 0.6W")).toBeCloseTo(124, 9);
    expect(value("D + E/1.4")).toBeCloseTo(157.14, 2);
    expect(value("0.6D − E/1.4")).toBeCloseTo(2.857, 3);
    expect(r.maxAllowable.label).toBe("D + L");
  });

  it("rejects missing loads", () => {
    expect(loadCombinations({ ...loads, D: NaN }, 0.5)).toBeNull();
  });
});

describe("seismic base shear", () => {
  it("interpolates near-source factors", () => {
    expect(nearSourceFactors("A", 2)).toEqual({ Na: 1.5, Nv: 2.0 });
    expect(nearSourceFactors("A", 5)).toEqual({ Na: 1.2, Nv: 1.6 });
    expect(nearSourceFactors("A", 3.5).Na).toBeCloseTo(1.35, 9);
    expect(nearSourceFactors("A", 12.5).Nv).toBeCloseTo(1.1, 9);
    expect(nearSourceFactors("B", 1)).toEqual({ Na: 1.3, Nv: 1.6 });
    expect(nearSourceFactors("C", 1)).toEqual({ Na: 1, Nv: 1 });
    expect(nearSourceFactors("A", 30)).toEqual({ Na: 1, Nv: 1 });
  });

  it("reads Ca and Cv by zone and soil", () => {
    expect(seismicCoefficients("4", "SD", 1.2, 1.6).Ca).toBeCloseTo(0.528, 9);
    expect(seismicCoefficients("4", "SD", 1.2, 1.6).Cv).toBeCloseTo(1.024, 9);
    expect(seismicCoefficients("2", "SC", 1.2, 1.6)).toEqual({ Ca: 0.24, Cv: 0.32 });
    // Soft soil in Zone 4 is 0.44Na as printed in NSCP 2015 Table 208-7, not the 0.36Na of UBC-97.
    expect(seismicCoefficients("4", "SE", 1, 1)).toEqual({ Ca: 0.44, Cv: 0.96 });
  });

  const frame = {
    zone: "4" as const,
    soil: "SD" as const,
    source: "A" as const,
    distanceKm: 5,
    importance: 1,
    R: 8.5,
    frame: "concrete" as const,
    height: 12,
    weight: 10_000,
  };

  it("caps a short concrete frame at the upper limit", () => {
    const r = baseShear(frame)!;
    expect(r.T).toBeCloseTo(0.0731 * 12 ** 0.75, 9);
    expect(r.T).toBeCloseTo(0.471, 3);
    expect(r.byPeriod).toBeCloseTo((1.024 * 10_000) / (8.5 * r.T), 6);
    expect(r.upper).toBeCloseTo((2.5 * 0.528 * 10_000) / 8.5, 6);
    expect(r.V).toBeCloseTo(1552.9, 1);
    expect(r.governs).toBe("upper");
    expect(r.coefficient).toBeCloseTo(0.1553, 4);
  });

  it("lets the period govern a tall frame", () => {
    const r = baseShear({ ...frame, height: 60 })!;
    expect(r.governs).toBe("period");
    expect(r.V).toBeCloseTo((1.024 * 10_000) / (8.5 * r.T), 6);
  });

  it("applies the Zone 4 floor to a very tall frame", () => {
    const r = baseShear({ ...frame, height: 300 })!;
    expect(r.lowerZone4).toBeCloseTo((0.8 * 0.4 * 1.6 * 10_000) / 8.5, 6);
    expect(r.governs).toBe("lowerZone4");
    expect(r.V).toBeCloseTo(602.35, 1);
  });

  it("ignores near-source factors in Zone 2", () => {
    const r = baseShear({ ...frame, zone: "2" })!;
    expect(r.Na).toBe(1);
    expect(r.Ca).toBe(0.28);
    expect(r.lowerZone4).toBe(0);
  });
});

describe("wind pressure", () => {
  it("matches the tabulated exposure coefficients", () => {
    expect(exposureCoefficient("B", 4.6)).toBeCloseTo(0.57, 1);
    expect(exposureCoefficient("B", 2)).toBe(exposureCoefficient("B", 4.6));
    expect(exposureCoefficient("C", 4.6)).toBeCloseTo(0.85, 2);
    expect(exposureCoefficient("C", 9.1)).toBeCloseTo(0.98, 2);
    expect(exposureCoefficient("D", 4.6)).toBeCloseTo(1.03, 2);
  });

  it("computes velocity pressure in kPa from km/h", () => {
    const r = velocityPressure(250, "C", 10)!;
    expect(r.Kz).toBeCloseTo(1.0, 2);
    expect(r.q).toBeCloseTo(0.613 * r.Kz * 0.85 * (250 / 3.6) ** 2 / 1000, 9);
    expect(r.q).toBeCloseTo(2.515, 2);
  });

  it("builds wall pressures for an enclosed building", () => {
    const r = wallPressures({
      speedKph: 250,
      exposure: "C",
      roofHeight: 10,
      z: 10,
      Kzt: 1,
      Kd: 0.85,
      G: 0.85,
      leewardCp: -0.5,
      GCpi: 0.18,
    })!;
    expect(r.windward).toBeCloseTo(r.qh * 0.85 * 0.8, 9);
    expect(r.leeward).toBeCloseTo(-r.qh * 0.85 * 0.5, 9);
    expect(r.combined).toBeCloseTo(r.qh * 0.85 * 1.3, 9);
    expect(r.internal).toBeCloseTo(r.qh * 0.18, 9);
    expect(wallPressures({ ...{ speedKph: 250, exposure: "C" as const, roofHeight: 10, z: 12, Kzt: 1, Kd: 0.85, G: 0.85, leewardCp: -0.5, GCpi: 0.18 } })).toBeNull();
  });
});

describe("RC beam", () => {
  const As = 3 * (Math.PI / 4) * 20 ** 2; // three 20 mm bars

  it("computes flexural strength of a singly reinforced section", () => {
    const r = beamFlexure(300, 440, 27.6, 415, As)!;
    expect(r.a).toBeCloseTo(55.57, 1);
    expect(r.c).toBeCloseTo(65.38, 1);
    expect(r.strain).toBeCloseTo(0.0172, 3);
    expect(r.phi).toBe(0.9);
    expect(r.Mn).toBeCloseTo(161.2, 0);
    expect(r.phiMn).toBeCloseTo(145.1, 0);
    expect(r.AsMin).toBeCloseTo(445.3, 0);
    expect(r.meetsMinimum).toBe(true);
    expect(r.ductile).toBe(true);
  });

  it("recovers the steel from the moment it resists", () => {
    const r = beamFlexure(300, 440, 27.6, 415, As)!;
    expect(requiredSteel(r.phiMn, 300, 440, 27.6, 415)!).toBeCloseTo(As, 3);
    expect(requiredSteel(2000, 300, 440, 27.6, 415)).toBeNull();
  });

  it("lowers phi for a heavily reinforced section", () => {
    const heavy = beamFlexure(300, 440, 20.7, 415, 3200)!;
    expect(heavy.strain).toBeLessThan(0.005);
    expect(heavy.phi).toBeLessThan(0.9);
    expect(flexurePhi(0.002, 415)).toBe(0.65);
    expect(beta1(20.7)).toBe(0.85);
    expect(beta1(35)).toBeCloseTo(0.8, 9);
    expect(beta1(70)).toBe(0.65);
  });

  it("computes shear strength with stirrups", () => {
    const Av = 2 * (Math.PI / 4) * 10 ** 2; // 10 mm stirrup, two legs
    const r = beamShear(300, 440, 27.6, 275, Av, 150)!;
    expect(r.Vc).toBeCloseTo(117.9, 1);
    expect(r.Vs).toBeCloseTo(126.7, 1);
    expect(r.phiVn).toBeCloseTo(183.4, 0);
    expect(r.maxSpacing).toBe(220);
    expect(r.spacingOk).toBe(true);
    expect(r.minimumOk).toBe(true);
    expect(beamShear(300, 440, 27.6, 275, Av, 250)!.spacingOk).toBe(false);
  });
});

describe("one-way slab", () => {
  it("sets minimum thickness by support and steel grade", () => {
    expect(slabMinThickness(3000, "simple", 420)).toBeCloseTo(150, 9);
    // Grade 275 reads the table as Grade 280: 150 x (0.4 + 280 / 700).
    expect(slabMinThickness(3000, "simple", 275)).toBeCloseTo(120, 9);
    expect(slabMinThickness(3000, "both-ends", 420)).toBeCloseTo(107.1, 1);
    expect(slabMinThickness(1500, "cantilever", 420)).toBeCloseTo(150, 9);
    expect(temperatureRatio(275)).toBe(0.002);
    expect(factoredGravity(10, 0)).toBe(14);
    expect(factoredGravity(10, 5)).toBe(20);
    expect(temperatureRatio(420)).toBeCloseTo(0.0018, 9);
    // Grade 415 is the older name of the code's Grade 420.
    expect(temperatureRatio(415)).toBeCloseTo(0.0018, 9);
  });

  it("designs a simply supported slab strip", () => {
    const r = oneWaySlab({
      span: 3,
      support: "simple",
      thickness: 125,
      cover: 20,
      fc: 20.7,
      fy: 275,
      barDiameter: 12,
      tempBarDiameter: 10,
      deadLoad: 1.5,
      liveLoad: 1.9,
      momentDenominator: 8,
    })!;
    expect(r.selfWeight).toBeCloseTo(3.0, 9);
    expect(r.wu).toBeCloseTo(1.2 * 4.5 + 1.6 * 1.9, 9);
    expect(r.Mu).toBeCloseTo((r.wu * 9) / 8, 9);
    expect(r.d).toBe(99);
    expect(r.AsMin).toBeCloseTo(250, 9);
    // Steel found must resist the moment.
    expect(beamFlexure(1000, 99, 20.7, 275, r.AsRequired)!.phiMn).toBeCloseTo(r.Mu, 3);
    expect(r.spacing % 25).toBe(0);
    expect((113.1 * 1000) / r.spacing).toBeGreaterThanOrEqual(r.As);
    expect(r.spacing).toBeLessThanOrEqual(375);
    expect(r.tempSpacing).toBe(300);
    expect(r.thicknessOk).toBe(true);
    expect(r.shearOk).toBe(true);
  });
});

describe("RC column", () => {
  it("computes the axial strength of a tied column", () => {
    const r = columnAxial("tied", 400 * 400, 400, 8, 20, 10, 27.6, 415)!;
    expect(r.Ast).toBeCloseTo(2513.3, 1);
    expect(r.rho).toBeCloseTo(0.01571, 5);
    expect(r.ratioOk).toBe(true);
    expect(r.phiPn).toBeCloseTo(2463.6, 0);
    expect(r.tieSpacing).toBe(320);
  });

  it("treats spiral columns and flags light steel", () => {
    const Ag = (Math.PI / 4) * 400 ** 2;
    const spiral = columnAxial("spiral", Ag, 400, 6, 20, 10, 27.6, 415)!;
    const Po = (0.85 * 27.6 * (Ag - spiral.Ast) + 415 * spiral.Ast) / 1000;
    expect(spiral.phiPn).toBeCloseTo(0.85 * 0.75 * Po, 6);
    expect(columnAxial("tied", 500 * 500, 500, 4, 16, 10, 27.6, 415)!.ratioOk).toBe(false);
  });
});

describe("isolated footing", () => {
  const footing = {
    dead: 400,
    live: 300,
    allowable: 150,
    column: 400,
    side: 0,
    thickness: 450,
    fc: 20.7,
    fy: 275,
    barDiameter: 16,
    cover: 75,
  };

  it("sizes the footing from the soil pressure", () => {
    const r = squareFooting(footing)!;
    expect(r.areaRequired).toBeCloseTo(4.667, 3);
    expect(r.sideRequired).toBeCloseTo(2.2, 9);
    expect(r.side).toBeCloseTo(2.2, 9);
    expect(r.pressure).toBeCloseTo(700 / 4.84, 6);
    expect(r.pressureOk).toBe(true);
    expect(r.qu).toBeCloseTo(960 / 4.84, 6);
    expect(r.d).toBe(359);
  });

  it("checks one-way and two-way shear", () => {
    const r = squareFooting(footing)!;
    const qu = 960 / 4.84;
    expect(r.oneWay.Vu).toBeCloseTo(qu * 2.2 * (0.9 - 0.359), 6);
    expect(r.oneWay.phiVc).toBeCloseTo((0.75 * 0.17 * Math.sqrt(20.7) * 2200 * 359) / 1000, 6);
    expect(r.twoWay.Vu).toBeCloseTo(qu * (4.84 - 0.759 ** 2), 6);
    expect(r.twoWay.phiVc).toBeCloseTo((0.75 * 0.33 * Math.sqrt(20.7) * 4 * 759 * 359) / 1000, 6);
    expect(r.oneWay.ok).toBe(true);
    expect(r.twoWay.ok).toBe(true);
  });

  it("finds the bottom steel", () => {
    const r = squareFooting(footing)!;
    expect(r.Mu).toBeCloseTo(((960 / 4.84) * 2.2 * 0.9 ** 2) / 2, 6);
    expect(r.AsMin).toBeCloseTo(0.002 * 2200 * 450, 6);
    expect(r.As).toBeGreaterThanOrEqual(r.AsRequired);
    expect(r.bars * 201.06).toBeGreaterThanOrEqual(r.As);
    expect(r.spacing).toBeCloseTo((2200 - 150 - 16) / (r.bars - 1), 6);
  });

  it("flags an undersized footing entered by hand", () => {
    const r = squareFooting({ ...footing, side: 1.8 })!;
    expect(r.pressureOk).toBe(false);
    expect(squareFooting({ ...footing, side: 0.3 })).toBeNull();
  });
});

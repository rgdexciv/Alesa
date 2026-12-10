import { describe, expect, it } from "vitest";
import { analyzeBeam, bendingStress, flexuralStiffness } from "./beam";
import { presumptiveBearing, terzaghiBearing, terzaghiFactors } from "./bearing";
import { endAreaVolume, gridVolume } from "./earthwork";
import { fromDegrees, fromPercent, fromRatio, slopeOverRun } from "./gradient";
import {
  RATIONAL_MAX_AREA_HA,
  channelGeometry,
  manning,
  rationalRunoff,
  toHectares,
} from "./hydraulics";
import { misclosure, reduceLevels } from "./leveling";
import { barSchedule, barUnitWeight } from "./rebar";

describe("rebar", () => {
  it("matches the standard unit weights", () => {
    expect(barUnitWeight(8)).toBeCloseTo(0.395, 3);
    expect(barUnitWeight(10)).toBeCloseTo(0.617, 3);
    expect(barUnitWeight(12)).toBeCloseTo(0.888, 3);
    expect(barUnitWeight(16)).toBeCloseTo(1.578, 3);
    expect(barUnitWeight(20)).toBeCloseTo(2.466, 3);
    expect(barUnitWeight(25)).toBeCloseTo(3.853, 3);
    expect(barUnitWeight(32)).toBeCloseTo(6.313, 3);
  });

  it("totals a bar schedule and skips incomplete lines", () => {
    const r = barSchedule([
      { diameter: 12, length: 12, count: 10 },
      { diameter: 16, length: 6, count: 20 },
      { diameter: 20, length: NaN, count: 4 },
    ]);
    expect(r.lines[2].valid).toBe(false);
    expect(r.totalLength).toBeCloseTo(240, 9);
    expect(r.totalKg).toBeCloseTo(120 * barUnitWeight(12) + 120 * barUnitWeight(16), 9);
    expect(r.totalTonnes).toBeCloseTo(r.totalKg / 1000, 12);
  });

});

describe("beam", () => {
  const EI = flexuralStiffness(200, 8356); // IPE 300

  it("converts stiffness and stress units", () => {
    expect(EI).toBeCloseTo(16712, 6);
    expect(bendingStress(45, 557)).toBeCloseTo(80.79, 2);
  });

  it("solves a uniform load in closed form", () => {
    const r = analyzeBeam({ span: 6, udl: 10, pointLoads: [], EI })!;
    expect(r.Ra).toBeCloseTo(30, 9);
    expect(r.Rb).toBeCloseTo(30, 9);
    expect(r.Vmax).toBeCloseTo(30, 9);
    expect(r.Mmax).toBeCloseTo(45, 9);
    expect(r.xM).toBeCloseTo(3, 9);
    expect(r.deflection!).toBeCloseTo((5 * 10 * 6 ** 4) / (384 * EI), 9);
    expect(r.xDeflection!).toBeCloseTo(3, 4);
  });

  it("solves a central point load in closed form", () => {
    const r = analyzeBeam({ span: 6, udl: 0, pointLoads: [{ P: 20, a: 3 }], EI })!;
    expect(r.Ra).toBeCloseTo(10, 9);
    expect(r.Mmax).toBeCloseTo(30, 9);
    expect(r.deflection!).toBeCloseTo((20 * 6 ** 3) / (48 * EI), 9);
    expect(r.spanRatio!).toBeCloseTo(6 / r.deflection!, 9);
  });

  it("solves an off-centre point load in closed form", () => {
    const L = 8;
    const a = 6;
    const b = 2;
    const P = 50;
    const r = analyzeBeam({ span: L, udl: 0, pointLoads: [{ P, a }], EI })!;
    expect(r.Ra).toBeCloseTo((P * b) / L, 9);
    expect(r.Rb).toBeCloseTo((P * a) / L, 9);
    expect(r.Vmax).toBeCloseTo((P * a) / L, 9);
    expect(r.Mmax).toBeCloseTo((P * a * b) / L, 9);
    expect(r.xM).toBeCloseTo(a, 9);
    const expected = (P * b * (L * L - b * b) ** 1.5) / (9 * Math.sqrt(3) * L * EI);
    expect(r.deflection!).toBeCloseTo(expected, 9);
    expect(r.xDeflection!).toBeCloseTo(Math.sqrt((L * L - b * b) / 3), 4);
  });

  it("superposes a uniform load and a point load", () => {
    const r = analyzeBeam({ span: 6, udl: 10, pointLoads: [{ P: 20, a: 2 }], EI })!;
    // Ra = 30 + 20 x 4/6, Rb = 30 + 20 x 2/6
    expect(r.Ra).toBeCloseTo(43.3333, 3);
    expect(r.Rb).toBeCloseTo(36.6667, 3);
    // Shear crosses zero in the right segment: 43.333 - 20 - 10x = 0
    expect(r.xM).toBeCloseTo(2.3333, 3);
    expect(r.Mmax).toBeCloseTo(43.3333 * 2.3333 - 5 * 2.3333 ** 2 - 20 * 0.3333, 2);
    const udlOnly = analyzeBeam({ span: 6, udl: 10, pointLoads: [], EI })!;
    expect(r.deflection!).toBeGreaterThan(udlOnly.deflection!);
  });

  it("samples a shear diagram that steps at the point load", () => {
    const r = analyzeBeam({ span: 6, udl: 0, pointLoads: [{ P: 20, a: 3 }] })!;
    const at = r.samples.x.indexOf(3);
    expect(r.samples.x[at + 1]).toBe(3);
    expect(r.samples.V[at]).toBeCloseTo(10, 9);
    expect(r.samples.V[at + 1]).toBeCloseTo(-10, 9);
    expect(r.deflection).toBeNull();
  });

  it("rejects loads off the span and unloaded beams", () => {
    expect(analyzeBeam({ span: 6, udl: 0, pointLoads: [{ P: 20, a: 7 }] })).toBeNull();
    expect(analyzeBeam({ span: 6, udl: 0, pointLoads: [] })).toBeNull();
    expect(analyzeBeam({ span: 0, udl: 10, pointLoads: [] })).toBeNull();
  });
});

describe("earthwork", () => {
  it("averages end areas between stations", () => {
    const r = endAreaVolume([
      { chainage: 0, cut: 12, fill: 0 },
      { chainage: 20, cut: 8, fill: 2 },
      { chainage: 50, cut: 0, fill: 6 },
    ])!;
    expect(r.segments[0]).toEqual({ length: 20, cut: 200, fill: 20 });
    expect(r.cut).toBeCloseTo(200 + 120, 9);
    expect(r.fill).toBeCloseTo(20 + 120, 9);
    expect(r.net).toBeCloseTo(180, 9);
  });

  it("needs increasing chainage", () => {
    expect(endAreaVolume([{ chainage: 10, cut: 1, fill: 0 }, { chainage: 10, cut: 1, fill: 0 }])).toBeNull();
    expect(endAreaVolume([{ chainage: 0, cut: 1, fill: 0 }])).toBeNull();
  });

  it("takes area x mean depth for an all-cut grid", () => {
    const r = gridVolume([[1, 2, 1], [1, 2, 1]], 10, 10)!;
    expect(r.cut).toBeCloseTo(2 * 100 * 1.5, 9);
    expect(r.fill).toBe(0);
  });

  it("splits a mixed cell between cut and fill", () => {
    const r = gridVolume([[1, 1], [-1, -1]], 10, 10)!;
    expect(r.cut).toBeCloseTo((100 * 2 * 2) / (4 * 4), 9);
    expect(r.fill).toBeCloseTo(25, 9);
    expect(r.net).toBeCloseTo(0, 9);
  });

  it("rejects ragged grids", () => {
    expect(gridVolume([[1, 2], [1]], 10, 10)).toBeNull();
    expect(gridVolume([[1, 2], [1, NaN]], 10, 10)).toBeNull();
  });
});

describe("bearing capacity", () => {
  it("reproduces Terzaghi's factors", () => {
    const zero = terzaghiFactors(0)!;
    expect(zero.Nc).toBeCloseTo(5.71, 2);
    expect(zero.Nq).toBe(1);
    expect(zero.Ngamma).toBe(0);

    const cases: [number, number, number, number][] = [
      [20, 17.69, 7.44, 3.64],
      [25, 25.13, 12.72, 8.34],
      [30, 37.16, 22.46, 19.13],
      [35, 57.75, 41.44, 45.41],
      [40, 95.66, 81.27, 115.31],
    ];
    for (const [phi, Nc, Nq, Ngamma] of cases) {
      const f = terzaghiFactors(phi)!;
      expect(f.Nc).toBeCloseTo(Nc, 1);
      expect(f.Nq).toBeCloseTo(Nq, 1);
      expect(f.Ngamma).toBe(Ngamma);
    }
  });

  it("interpolates N-gamma between whole degrees", () => {
    expect(terzaghiFactors(30.5)!.Ngamma).toBeCloseTo((19.13 + 22.65) / 2, 9);
    expect(terzaghiFactors(51)).toBeNull();
  });

  it("computes a square footing on c-phi soil", () => {
    const r = terzaghiBearing({
      shape: "square",
      width: 1.5,
      depth: 1,
      cohesion: 10,
      phi: 30,
      unitWeight: 18,
      factorOfSafety: 3,
      load: 600,
    })!;
    const expected = 1.3 * 10 * r.Nc + 18 * r.Nq + 0.4 * 18 * 1.5 * 19.13;
    expect(r.qUltimate).toBeCloseTo(expected, 6);
    expect(r.qUltimate).toBeCloseTo(1094, 0);
    expect(r.qAllowable).toBeCloseTo(expected / 3, 6);
    expect(r.qNetAllowable).toBeCloseTo((expected - 18) / 3, 6);
    expect(r.pressure!).toBeCloseTo(600 / 2.25, 6);
    expect(r.utilization!).toBeCloseTo(600 / 2.25 / (expected / 3), 6);
  });

  it("uses the strip and circular shape factors", () => {
    const base = { width: 2, depth: 1, cohesion: 0, phi: 30, unitWeight: 18, factorOfSafety: 3 };
    const strip = terzaghiBearing({ ...base, shape: "strip" })!;
    const circular = terzaghiBearing({ ...base, shape: "circular" })!;
    expect(strip.qUltimate).toBeCloseTo(18 * strip.Nq + 0.5 * 18 * 2 * 19.13, 6);
    expect(circular.qUltimate).toBeCloseTo(18 * strip.Nq + 0.3 * 18 * 2 * 19.13, 6);
    expect(circular.area).toBeCloseTo(Math.PI, 9);
    expect(strip.pressure).toBeNull();
  });
});

describe("presumptive bearing pressure", () => {
  it("starts from the table value", () => {
    expect(presumptiveBearing("sand", 0.3, 0.3)).toMatchObject({ base: 75, steps: 0, factor: 1, allowable: 75, applicable: true });
    expect(presumptiveBearing("clay", 0.4, 0.5)!.allowable).toBe(50);
    expect(presumptiveBearing("intactSandstone", 0.3, 0.3)!.allowable).toBe(1000);
    expect(presumptiveBearing("weatheredSandstone", 0.3, 0.3)!.allowable).toBe(500);
    expect(presumptiveBearing("gravel", 0.3, 0.3)!.allowable).toBe(100);
  });

  it("adds 20% for each extra 300 mm of width or depth", () => {
    // 1.5 m wide is four steps, 1.2 m deep is three: 1 + 0.2 x 7 = 2.4.
    const r = presumptiveBearing("sand", 1.5, 1.2)!;
    expect(r.steps).toBe(7);
    expect(r.factor).toBeCloseTo(2.4, 9);
    expect(r.allowable).toBeCloseTo(180, 9);
    // Clay gains for depth only: one step, 50 x 1.2.
    expect(presumptiveBearing("clay", 0.6, 0.6)!.allowable).toBeCloseTo(60, 9);
  });

  it("stops at three times the table value", () => {
    expect(presumptiveBearing("intactSandstone", 3, 3)!.allowable).toBe(3000);
    expect(presumptiveBearing("sand", 2.4, 2.4)!.factor).toBe(3);
    expect(presumptiveBearing("clay", 2.4, 2.4)!.factor).toBeCloseTo(2.4, 9);
  });

  it("flags footings under the 300 mm minimum", () => {
    expect(presumptiveBearing("sand", 0.2, 0.6)!.applicable).toBe(false);
    expect(presumptiveBearing("sand", 1, 0)!.applicable).toBe(false);
    expect(presumptiveBearing("sand", NaN, 1)).toBeNull();
  });
});

describe("gradient", () => {
  it("converts between percent, ratio and degrees", () => {
    const g = fromPercent(5)!;
    expect(g.ratio).toBeCloseTo(20, 9);
    expect(g.degrees).toBeCloseTo(2.8624, 4);
    expect(fromRatio(20)!.percent).toBeCloseTo(5, 9);
    expect(fromDegrees(45)!.percent).toBeCloseTo(100, 9);
    expect(fromDegrees(45)!.ratio).toBeCloseTo(1, 9);
  });

  it("rejects flat and vertical input", () => {
    expect(fromPercent(0)).toBeNull();
    expect(fromRatio(-2)).toBeNull();
    expect(fromDegrees(90)).toBeNull();
  });

  it("gives rise and slope length over a run", () => {
    const r = slopeOverRun(fromRatio(2)!, 4)!;
    expect(r.rise).toBeCloseTo(2, 9);
    expect(r.slopeLength).toBeCloseTo(Math.sqrt(20), 9);
  });
});

describe("hydraulics", () => {
  it("computes a rectangular channel", () => {
    const r = manning({ shape: "rectangular", width: 2, depth: 1 }, 0.013, 0.001)!;
    expect(r.area).toBe(2);
    expect(r.perimeter).toBe(4);
    expect(r.hydraulicRadius).toBe(0.5);
    expect(r.velocity).toBeCloseTo((0.5 ** (2 / 3) * Math.sqrt(0.001)) / 0.013, 9);
    expect(r.velocity).toBeCloseTo(1.532, 3);
    expect(r.discharge).toBeCloseTo(3.065, 3);
    expect(r.froude!).toBeCloseTo(1.532 / Math.sqrt(9.81), 3);
    expect(r.regime).toBe("subcritical");
  });

  it("computes trapezoidal and triangular geometry", () => {
    const trapezoid = channelGeometry({ shape: "trapezoidal", width: 2, depth: 1, sideSlope: 1.5 })!;
    expect(trapezoid.area).toBeCloseTo(3.5, 9);
    expect(trapezoid.perimeter).toBeCloseTo(2 + 2 * Math.sqrt(3.25), 9);
    expect(trapezoid.topWidth).toBeCloseTo(5, 9);

    const triangle = channelGeometry({ shape: "triangular", depth: 0.5, sideSlope: 2 })!;
    expect(triangle.area).toBeCloseTo(0.5, 9);
    expect(triangle.topWidth).toBeCloseTo(2, 9);
  });

  it("computes a circular pipe half full and full", () => {
    const half = channelGeometry({ shape: "circular", diameter: 1, depth: 0.5 })!;
    expect(half.area).toBeCloseTo(Math.PI / 8, 9);
    expect(half.perimeter).toBeCloseTo(Math.PI / 2, 9);
    expect(half.hydraulicRadius).toBeCloseTo(0.25, 9);
    expect(half.topWidth).toBeCloseTo(1, 9);

    const full = manning({ shape: "circular", diameter: 1, depth: 1 }, 0.013, 0.01)!;
    expect(full.full).toBe(true);
    expect(full.hydraulicRadius).toBeCloseTo(0.25, 9);
    expect(full.froude).toBeNull();
    expect(channelGeometry({ shape: "circular", diameter: 1, depth: 1.2 })).toBeNull();
  });

  it("flags steep channels as supercritical", () => {
    expect(manning({ shape: "rectangular", width: 2, depth: 0.2 }, 0.013, 0.05)!.regime).toBe("supercritical");
  });

  it("computes rational-method runoff", () => {
    expect(rationalRunoff(0.8, 100, 2)!).toBeCloseTo(0.4444, 4);
    expect(rationalRunoff(1.2, 100, 2)).toBeNull();
    expect(toHectares(25_000, "m2")).toBe(2.5);
    expect(toHectares(0.5, "km2")).toBe(50);
    // The DPWH form: C i A / 3.6 with A in km².
    expect(rationalRunoff(0.63, 100, toHectares(1.5, "km2"))!).toBeCloseTo((0.63 * 100 * 1.5) / 3.6, 9);
    expect(toHectares(20, "km2")).toBe(RATIONAL_MAX_AREA_HA);
  });
});

describe("leveling", () => {
  const run = [
    { bs: 1.525, is: null, fs: null },
    { bs: null, is: 1.21, fs: null },
    { bs: 1.875, is: null, fs: 0.985 },
    { bs: null, is: null, fs: 1.43 },
  ];

  it("reduces levels by height of instrument", () => {
    const r = reduceLevels(100, run)!;
    expect(r.rows[0]).toMatchObject({ hi: 101.525, rl: 100 });
    expect(r.rows[1].rl).toBeCloseTo(100.315, 9);
    expect(r.rows[1].hi).toBeNull();
    expect(r.rows[2].rl).toBeCloseTo(100.54, 9);
    expect(r.rows[2].hi).toBeCloseTo(102.415, 9);
    expect(r.rows[3].rl).toBeCloseTo(100.985, 9);
    expect(r.sumBS).toBeCloseTo(3.4, 9);
    expect(r.sumFS).toBeCloseTo(2.415, 9);
    expect(r.lastRL!).toBeCloseTo(100.985, 9);
    expect(r.closed).toBe(true);
    expect(r.checkOk).toBe(true);
  });

  it("reports booking problems on the row that has them", () => {
    const r = reduceLevels(100, [
      { bs: null, is: null, fs: null },
      { bs: null, is: 1.2, fs: 1.1 },
      { bs: null, is: null, fs: null },
    ])!;
    expect(r.rows.map((row) => row.issue)).toEqual(["first-needs-backsight", "both-sights", "needs-sight"]);
    expect(r.closed).toBe(false);
    expect(r.checkDifference).toBeNull();
  });

  it("needs a new backsight after the instrument moves", () => {
    const r = reduceLevels(50, [
      { bs: 1, is: null, fs: null },
      { bs: null, is: null, fs: 2 },
      { bs: null, is: 1.5, fs: null },
    ])!;
    expect(r.rows[1].rl).toBe(49);
    expect(r.rows[2].issue).toBe("no-instrument");
  });

  it("compares misclosure with the allowable", () => {
    const m = misclosure(100.008, 100, 1, 12)!;
    expect(m.error).toBeCloseTo(0.008, 9);
    expect(m.allowable!).toBeCloseTo(0.012, 9);
    expect(m.ok).toBe(true);
    expect(misclosure(100.02, 100, 1, 12)!.ok).toBe(false);
    expect(misclosure(100.02, 100, null, 12)!.allowable).toBeNull();
  });
});

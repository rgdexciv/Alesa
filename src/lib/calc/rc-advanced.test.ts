import { describe, expect, it } from "vitest";
import { columnAxial } from "./rc";
import {
  columnCheck,
  columnLayers,
  interactionCurve,
  sectionAt,
  smfBeam,
  smfColumn,
  tiedAxialCap,
  twoWaySlab,
} from "./rc-advanced";

describe("special moment frame detailing", () => {
  it("spaces beam hoops by d/4, six bar diameters and 150 mm", () => {
    const r = smfBeam(300, 500, 440, 5000, 20)!;
    expect(r.hoopZone).toBe(1000);
    expect(r.firstHoop).toBe(50);
    expect(r.hoopSpacing).toBe(110);
    expect(r.spacingElsewhere).toBe(220);
    expect(r.spliceSpacing).toBe(100);
    // Second printing: at least 0.3h and at least 200 mm.
    expect(r.minWidth).toBe(200);
    expect(r.widthOk).toBe(true);
    expect(r.spanOk).toBe(true);
    expect(smfBeam(300, 500, 440, 5000, 16)!.hoopSpacing).toBe(96);
    expect(smfBeam(200, 900, 840, 3000, 25)!).toMatchObject({ widthOk: false, spanOk: false, hoopSpacing: 150 });
    expect(smfBeam(200, 400, 340, 3000, 16)!.widthOk).toBe(true);
    expect(smfBeam(190, 400, 340, 3000, 16)!.widthOk).toBe(false);
    // A deep beam must also be 0.3h wide: 250 mm is under 0.3 x 900.
    expect(smfBeam(250, 900, 840, 5000, 25)!).toMatchObject({ minWidth: 270, widthOk: false });
  });

  it("confines a column over lo with hoops sized for Ash", () => {
    const r = smfColumn({
      width: 400,
      depth: 400,
      clearHeight: 3000,
      barDiameter: 20,
      hoopDiameter: 10,
      hx: 200,
      cover: 40,
      fc: 27.6,
      fyt: 415,
    })!;
    expect(r.dimensionsOk).toBe(true);
    expect(r.confinedLength).toBe(500);
    expect(r.so).toBe(150);
    expect(r.hoopSpacing).toBe(100);
    expect(r.spacingElsewhere).toBe(120);
    // 0.3 s bc f'c / fyt (Ag/Ach - 1) = 0.3 x 100 x 320 x 27.6 / 415 x 0.5625
    expect(r.AshAcrossWidth).toBeCloseTo(359.1, 1);
    expect(r.legsAcrossWidth).toBe(5);
    // Not heavily loaded without Pu: 0.3 Ag f'c = 0.3 x 160000 x 27.6 N.
    expect(r).toMatchObject({ highAxial: false, hxLimit: 350, hxOk: true });
    expect(r.axialThreshold).toBeCloseTo(1324.8, 6);
  });

  it("adds the third hoop area expression to a heavily loaded column", () => {
    const base = { width: 500, depth: 500, clearHeight: 3000, barDiameter: 20, hoopDiameter: 10, hx: 150, cover: 40, fc: 27.6, fyt: 415 };
    const light = smfColumn({ ...base, Pu: 2000, supportedBars: 8 })!;
    expect(light.highAxial).toBe(false);
    const heavy = smfColumn({ ...base, Pu: 3000, supportedBars: 8 })!;
    expect(heavy).toMatchObject({ highAxial: true, hxLimit: 200, hxOk: true, hoopSpacing: 120 });
    // 0.2 kf kn Pu / (fyt Ach) x s x bc, with kf = 1 and kn = 8 / 6.
    expect(heavy.AshAcrossWidth).toBeCloseTo(((0.2 * (8 / 6) * 3_000_000) / (415 * 420 * 420)) * 120 * 420, 6);
    expect(heavy.AshAcrossWidth).toBeGreaterThan(light.AshAcrossWidth);
    // Fewer tied bars raise kn; a wide bar spacing no longer qualifies.
    expect(smfColumn({ ...base, Pu: 3000 })!.AshAcrossWidth).toBeGreaterThan(heavy.AshAcrossWidth);
    expect(smfColumn({ ...base, Pu: 3000, hx: 250 })!.hxOk).toBe(false);
    // Second printing: a 250 mm column qualifies, a 240 mm one does not.
    expect(smfColumn({ ...base, width: 250, depth: 250 })!.dimensionsOk).toBe(true);
    expect(smfColumn({ ...base, width: 240, depth: 240 })!.dimensionsOk).toBe(false);
  });

  it("flags slender or small columns and tightens so for wide bar spacing", () => {
    const r = smfColumn({ width: 250, depth: 700, clearHeight: 3000, barDiameter: 20, hoopDiameter: 10, hx: 350, cover: 40, fc: 27.6, fyt: 415 })!;
    expect(r.dimensionsOk).toBe(false);
    expect(r.so).toBe(100);
    expect(r.confinedLength).toBe(700);
    expect(r.hoopSpacing).toBe(62.5);
  });
});

describe("column interaction", () => {
  // 400 x 400 tied column, three 20 mm bars on each end face, 60 mm to bar centres.
  const section = { b: 400, h: 400, fc: 27.6, fy: 415, layers: columnLayers(400, 60, 3, 0, 20) };

  it("builds layers from the bar arrangement", () => {
    const layers = columnLayers(500, 60, 3, 2, 20);
    expect(layers.map((l) => Math.round(l.depth))).toEqual([60, 187, 313, 440]);
    expect(layers.map((l) => Math.round(l.area))).toEqual([942, 628, 628, 942]);
  });

  it("matches a hand calculation at the balanced point", () => {
    const cb = (0.003 * 340) / (0.003 + 415 / 200_000);
    const p = sectionAt(section, cb);
    expect(p.Pn).toBeCloseTo(1581.0, 0);
    expect(p.Mn).toBeCloseTo(290.1, 0);
    expect(p.phi).toBeCloseTo(0.65, 6);
  });

  it("reaches the squash load and the tied column cap", () => {
    const squash = sectionAt(section, 50 * 400);
    expect(squash.Pn).toBeCloseTo(4491.6, 0);
    expect(squash.Mn).toBeCloseTo(0, 6);
    const cap = tiedAxialCap(section);
    expect(cap).toBeCloseTo(0.8 * 0.65 * 4491.6, 0);
    // Same cap as the axial-only check.
    expect(cap).toBeCloseTo(columnAxial("tied", 160_000, 400, 6, 20, 10, 27.6, 415)!.phiPn, 6);
  });

  it("traces a curve from pure bending to the cap", () => {
    const curve = interactionCurve(section)!;
    expect(curve[0].Pn).toBeCloseTo(0, 3);
    expect(curve[0].phi).toBe(0.9);
    expect(curve[curve.length - 1].phiPn).toBeCloseTo(tiedAxialCap(section), 6);
    for (let i = 1; i < curve.length; i++) {
      expect(curve[i].phiPn).toBeGreaterThanOrEqual(curve[i - 1].phiPn - 1e-9);
    }
  });

  it("rates a load on the curve at 1.0", () => {
    const curve = interactionCurve(section)!;
    const cap = tiedAxialCap(section);
    for (const point of curve.filter((p) => p.phiPn > 50 && p.phiPn < cap - 1).filter((_, i) => i % 6 === 0)) {
      expect(columnCheck(section, point.phiPn, point.phiMn)!.ratio).toBeCloseTo(1, 3);
    }
  });

  it("handles pure axial load, pure bending and overload", () => {
    expect(columnCheck(section, 1000, 0)!.ratio).toBeCloseTo(1000 / tiedAxialCap(section), 4);
    const bending = columnCheck(section, 0, 100)!;
    expect(bending.eccentricity).toBe(Infinity);
    expect(bending.ratio).toBeCloseTo(100 / interactionCurve(section)![0].phiMn, 4);
    expect(columnCheck(section, 1500, 250)!.ratio).toBeGreaterThan(1);
    expect(columnCheck(section, 600, 80)!.ratio).toBeLessThan(1);
    expect(columnCheck(section, 0, 0)).toBeNull();
  });
});

describe("two-way slab, direct design method", () => {
  const panel = {
    l1: 6,
    l2: 5,
    supportWidth: 400,
    position: "interior" as const,
    thickness: 200,
    cover: 20,
    fc: 27.6,
    fy: 415,
    barDiameter: 12,
    deadLoad: 1,
    liveLoad: 2.4,
  };

  it("splits the static moment of a flat plate", () => {
    const r = twoWaySlab({ ...panel, system: "flat" })!;
    expect(r.ln).toBeCloseTo(5.6, 9);
    expect(r.wu).toBeCloseTo(10.8, 9);
    expect(r.Mo).toBeCloseTo(211.68, 2);
    expect(r.columnStripWidth).toBe(2.5);
    expect(r.middleStripWidth).toBe(2.5);
    const [mid, support] = r.strips;
    expect(mid.location).toBe("Midspan");
    expect(mid.panelMoment).toBeCloseTo(0.35 * 211.68, 2);
    expect(mid.columnStripMoment).toBeCloseTo((0.6 * 0.35 * 211.68) / 2.5, 2);
    expect(mid.middleStripMoment).toBeCloseTo((0.4 * 0.35 * 211.68) / 2.5, 2);
    expect(support.columnStripMoment).toBeCloseTo((0.75 * 0.65 * 211.68) / 2.5, 2);
    expect(support.beamMoment).toBe(0);
    expect(r.d).toBe(168);
    // Grade 415 reads the code tables as Grade 420: 0.0018 x 1000 x 200.
    expect(r.AsMin).toBeCloseTo(360, 9);
    expect(r.maxSpacing).toBe(400);
    expect(r.minThickness).toBeCloseTo(5600 / 33, 1);
    expect(r.thicknessOk).toBe(true);
  });

  it("sends most of the moment to stiff beams", () => {
    const r = twoWaySlab({ ...panel, system: "beams" })!;
    expect(r.columnStripShare).toBeCloseTo(0.8, 9);
    const mid = r.strips[0];
    expect(mid.beamMoment).toBeCloseTo(0.85 * 0.8 * 0.35 * 211.68, 2);
    expect(mid.columnStripMoment).toBeCloseTo((0.15 * 0.8 * 0.35 * 211.68) / 2.5, 2);
    expect(mid.middleStripMoment).toBeCloseTo((0.2 * 0.35 * 211.68) / 2.5, 2);
    expect(r.minThickness).toBeCloseTo(130.8, 0);
    // Light moments: minimum steel governs, 12 mm at 300.
    expect(mid.middleStripSpacing).toBe(300);
  });

  it("uses the end-span shares", () => {
    const flat = twoWaySlab({ ...panel, system: "flat", position: "end" })!;
    expect(flat.strips.map((s) => +(s.panelMoment / flat.Mo).toFixed(2))).toEqual([0.26, 0.52, 0.7]);
    expect(flat.strips[0].middleStripMoment).toBeCloseTo(0, 9);
    const beams = twoWaySlab({ ...panel, system: "beams", position: "end" })!;
    expect(beams.strips.map((s) => +(s.panelMoment / beams.Mo).toFixed(2))).toEqual([0.16, 0.57, 0.7]);
    // Exterior support on beams: the column strip and beam are sized for the whole
    // moment (edge beam weak in torsion), the middle strip for the stiff-beam share.
    const edge = beams.strips[0];
    expect(edge.beamMoment).toBeCloseTo(0.85 * edge.panelMoment, 9);
    expect(edge.columnStripMoment).toBeCloseTo((0.15 * edge.panelMoment) / 2.5, 9);
    expect(edge.middleStripMoment).toBeCloseTo((0.2 * edge.panelMoment) / 2.5, 9);
  });

  it("rejects a span shorter than its supports", () => {
    expect(twoWaySlab({ ...panel, system: "flat", l1: 0.3 })).toBeNull();
  });
});

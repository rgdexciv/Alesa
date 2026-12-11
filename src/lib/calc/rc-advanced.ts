/**
 * NSCP 2015 Chapter 4 (ACI 318-14), beyond single-member strength:
 * special moment frame detailing (Section 418, ACI Chapter 18), column
 * axial-moment interaction, and two-way slabs by the direct design method
 * (ACI 8.10). Units: mm, MPa, kN, kN·m unless noted.
 */
import { isNonNeg, isPos } from "./guards";
import {
  beta1,
  CONCRETE_UNIT_WEIGHT,
  factoredGravity,
  flexurePhi,
  requiredSteel,
  tableFy,
  temperatureRatio,
} from "./rc";
import { barArea } from "./rebar";

const ES = 200_000;
const floorTo25 = (value: number) => Math.max(25, Math.floor(value / 25 + 1e-9) * 25);

// ---------------------------------------------------------------------------
// Special moment frame detailing
// ---------------------------------------------------------------------------

export interface SmfBeamResult {
  /** Hoops are needed over this length from each support face, mm (2h) */
  hoopZone: number;
  /** First hoop no further than this from the support face, mm */
  firstHoop: number;
  /** Largest hoop spacing inside the zone, mm */
  hoopSpacing: number;
  /** Largest stirrup spacing elsewhere, mm (d/2) */
  spacingElsewhere: number;
  /** Largest hoop spacing over a lap splice, mm */
  spliceSpacing: number;
  /** Smallest web width allowed, mm */
  minWidth: number;
  widthOk: boolean;
  /** Clear span must be at least 4d */
  spanOk: boolean;
}

/** `barDiameter` is the smallest main flexural bar. Lengths in mm. */
export function smfBeam(
  width: number,
  depth: number,
  effectiveDepth: number,
  clearSpan: number,
  barDiameter: number,
): SmfBeamResult | null {
  if (!isPos(width, depth, effectiveDepth, clearSpan, barDiameter)) return null;
  // NSCP 2015 418.6.2.1 as the 2019 second printing reads: at least 0.3h and at
  // least 200 mm. The first printing asks for the smaller of 0.3h and 250 mm.
  const minWidth = Math.max(0.3 * depth, 200);
  return {
    hoopZone: 2 * depth,
    firstHoop: 50,
    hoopSpacing: Math.min(effectiveDepth / 4, 6 * barDiameter, 150),
    spacingElsewhere: effectiveDepth / 2,
    spliceSpacing: Math.min(effectiveDepth / 4, 100),
    minWidth,
    widthOk: width >= minWidth - 1e-9,
    spanOk: clearSpan >= 4 * effectiveDepth - 1e-9,
  };
}

export interface SmfColumnInput {
  width: number;
  depth: number;
  /** Clear height between beams, mm */
  clearHeight: number;
  /** Longitudinal bar diameter, mm */
  barDiameter: number;
  hoopDiameter: number;
  /** Largest centre-to-centre spacing of laterally supported bars around the perimeter, mm */
  hx: number;
  /** Clear cover to the hoops, mm */
  cover: number;
  fc: number;
  /** Hoop yield strength, MPa */
  fyt: number;
  /** Factored axial compression, kN. Needed only when it is above 0.3 Ag f'c. */
  Pu?: number;
  /** Bars around the core held by a hoop corner or a seismic hook, nl. At least 4. */
  supportedBars?: number;
}

export interface SmfColumnResult {
  /** Least side at least 250 mm and side ratio at least 0.4 */
  dimensionsOk: boolean;
  /** 0.3 Ag f'c, kN: above it the column counts as heavily loaded */
  axialThreshold: number;
  /** Pu above that threshold, or f'c above 70 MPa */
  highAxial: boolean;
  /** Largest hx allowed, mm: 350, or 200 when heavily loaded */
  hxLimit: number;
  hxOk: boolean;
  /** Confined length from each joint face, mm */
  confinedLength: number;
  /** so = 100 + (350 - hx) / 3, kept between 100 and 150 mm */
  so: number;
  /** Largest hoop spacing inside the confined length, mm */
  hoopSpacing: number;
  /** Largest hoop spacing elsewhere, mm */
  spacingElsewhere: number;
  /** Hoop and crosstie area needed across each direction at that spacing, mm² */
  AshAcrossWidth: number;
  AshAcrossDepth: number;
  /** Legs of the chosen hoop bar needed in each direction, at least 2 */
  legsAcrossWidth: number;
  legsAcrossDepth: number;
}

export function smfColumn(input: SmfColumnInput): SmfColumnResult | null {
  const { width, depth, clearHeight, barDiameter, hoopDiameter, hx, cover, fc, fyt } = input;
  const Pu = input.Pu ?? 0;
  if (!isPos(width, depth, clearHeight, barDiameter, hoopDiameter, hx, fc, fyt) || !isNonNeg(cover, Pu)) {
    return null;
  }
  const least = Math.min(width, depth);
  const coreWidth = width - 2 * cover;
  const coreDepth = depth - 2 * cover;
  if (coreWidth <= 0 || coreDepth <= 0) return null;

  const so = Math.min(150, Math.max(100, 100 + (350 - hx) / 3));
  const hoopSpacing = Math.min(least / 4, 6 * barDiameter, so);
  const areaRatio = (width * depth) / (coreWidth * coreDepth) - 1;
  // Table 418.7.5.4 adds a third expression for heavily loaded or high-strength columns.
  const axialThreshold = (0.3 * width * depth * fc) / 1000;
  const highAxial = Pu > axialThreshold || fc > 70;
  const kf = Math.max(fc / 175 + 0.6, 1);
  const nl = input.supportedBars != null && input.supportedBars >= 4 ? input.supportedBars : 4;
  const kn = nl / (nl - 2);
  const axialRatio = highAxial ? (0.2 * kf * kn * Pu * 1000) / (fyt * coreWidth * coreDepth) : 0;
  // Ash for hoop legs that cross a core dimension bc.
  const ash = (bc: number) =>
    Math.max(
      (0.3 * hoopSpacing * bc * fc * areaRatio) / fyt,
      (0.09 * hoopSpacing * bc * fc) / fyt,
      axialRatio * hoopSpacing * bc,
    );
  // 418.7.5.2(f): a heavily loaded column needs every bar tied and hx of 200 mm or less.
  const hxLimit = highAxial ? 200 : 350;
  const legs = (area: number) => Math.max(2, Math.ceil(area / barArea(hoopDiameter) - 1e-9));
  const AshAcrossWidth = ash(coreWidth);
  const AshAcrossDepth = ash(coreDepth);

  return {
    // 418.7.2.1 as the 2019 second printing reads: 250 mm. The first printing has 300 mm.
    dimensionsOk: least >= 250 && least / Math.max(width, depth) >= 0.4,
    axialThreshold,
    highAxial,
    hxLimit,
    hxOk: hx <= hxLimit + 1e-9,
    confinedLength: Math.max(width, depth, clearHeight / 6, 450),
    so,
    hoopSpacing,
    spacingElsewhere: Math.min(6 * barDiameter, 150),
    AshAcrossWidth,
    AshAcrossDepth,
    legsAcrossWidth: legs(AshAcrossWidth),
    legsAcrossDepth: legs(AshAcrossDepth),
  };
}

// ---------------------------------------------------------------------------
// Column axial load and moment interaction (rectangular, tied)
// ---------------------------------------------------------------------------

export interface SteelLayer {
  /** Distance from the compression face, mm */
  depth: number;
  /** Area of the bars in the layer, mm² */
  area: number;
}

export interface ColumnSection {
  /** Width of the compression face, mm */
  b: number;
  /** Depth in the direction of bending, mm */
  h: number;
  fc: number;
  fy: number;
  layers: SteelLayer[];
}

export interface InteractionPoint {
  /** Neutral axis depth, mm */
  c: number;
  /** kN and kN·m */
  Pn: number;
  Mn: number;
  phi: number;
  phiPn: number;
  phiMn: number;
}

/**
 * Bars for a tied column: `faceBars` on each end face and `sideBars` pairs spaced
 * evenly between them. `edge` is the distance from a face to the bar centres.
 */
export function columnLayers(
  h: number,
  edge: number,
  faceBars: number,
  sideBars: number,
  barDiameter: number,
): SteelLayer[] {
  const area = barArea(barDiameter);
  const layers: SteelLayer[] = [{ depth: edge, area: faceBars * area }];
  for (let k = 1; k <= sideBars; k++) {
    layers.push({ depth: edge + (k * (h - 2 * edge)) / (sideBars + 1), area: 2 * area });
  }
  layers.push({ depth: h - edge, area: faceBars * area });
  return layers;
}

/** Nominal strength for a neutral axis depth c, by strain compatibility. */
export function sectionAt(section: ColumnSection, c: number): InteractionPoint {
  const { b, h, fc, fy, layers } = section;
  const a = Math.min(beta1(fc) * c, h);
  const concrete = 0.85 * fc * a * b;
  let P = concrete;
  let M = concrete * (h / 2 - a / 2);
  for (const layer of layers) {
    const strain = (0.003 * (c - layer.depth)) / c;
    const stress = Math.max(-fy, Math.min(fy, strain * ES));
    // Bars inside the stress block displace concrete that was already counted.
    const force = layer.area * (stress - (layer.depth < a ? 0.85 * fc : 0));
    P += force;
    M += force * (h / 2 - layer.depth);
  }
  const deepest = Math.max(...layers.map((layer) => layer.depth));
  const phi = flexurePhi((0.003 * (deepest - c)) / c, fy);
  const Pn = P / 1000;
  const Mn = M / 1e6;
  return { c, Pn, Mn, phi, phiPn: phi * Pn, phiMn: phi * Mn };
}

/** Cap on design axial strength of a tied column, kN. */
export function tiedAxialCap(section: ColumnSection): number {
  const Ast = section.layers.reduce((sum, layer) => sum + layer.area, 0);
  return (0.8 * 0.65 * (0.85 * section.fc * (section.b * section.h - Ast) + section.fy * Ast)) / 1000;
}

function bisect(f: (x: number) => number, lo: number, hi: number): number {
  let low = lo;
  let high = hi;
  const sign = Math.sign(f(low));
  for (let i = 0; i < 80; i++) {
    const mid = (low + high) / 2;
    if (Math.sign(f(mid)) === sign) low = mid;
    else high = mid;
  }
  return (low + high) / 2;
}

/** Design-strength curve from pure bending up to the axial cap. */
export function interactionCurve(section: ColumnSection, steps = 48): InteractionPoint[] | null {
  if (!isPos(section.b, section.h, section.fc, section.fy) || section.layers.length < 2) return null;
  const cap = tiedAxialCap(section);
  const pureBending = bisect((c) => sectionAt(section, c).Pn, 1, section.h);
  const points: InteractionPoint[] = [];
  for (let i = 0; i <= steps; i++) {
    const c = pureBending + ((4 * section.h - pureBending) * (i / steps) ** 2);
    const point = sectionAt(section, c);
    points.push({ ...point, phiPn: Math.min(point.phiPn, cap) });
  }
  return points;
}

export interface ColumnCheckResult {
  /** Eccentricity Mu / Pu, mm (Infinity for pure bending) */
  eccentricity: number;
  /** Design strength along the load's eccentricity, kN and kN·m */
  phiPn: number;
  phiMn: number;
  /** Demand over capacity; adequate at 1.0 or less */
  ratio: number;
}

/** Checks a factored load pair (Pu kN, Mu kN·m) against the interaction curve. */
export function columnCheck(section: ColumnSection, Pu: number, Mu: number): ColumnCheckResult | null {
  if (!isNonNeg(Pu, Mu) || Pu + Mu === 0) return null;
  if (!isPos(section.b, section.h, section.fc, section.fy) || section.layers.length < 2) return null;
  const cap = tiedAxialCap(section);
  const pureBending = bisect((c) => sectionAt(section, c).Pn, 1, section.h);

  if (Pu < 1e-6) {
    const point = sectionAt(section, pureBending);
    return { eccentricity: Infinity, phiPn: 0, phiMn: point.phiMn, ratio: Mu / point.phiMn };
  }
  const e = (Mu * 1000) / Pu; // mm
  // Mn / Pn falls steadily as the neutral axis deepens.
  const ratioAt = (c: number) => {
    const p = sectionAt(section, c);
    return (p.Mn * 1000) / p.Pn - e;
  };
  const top = 50 * section.h;
  const c = ratioAt(top) > 0 ? top : bisect(ratioAt, pureBending * 1.0001, top);
  const point = sectionAt(section, c);
  const phiPn = Math.min(point.phiPn, cap);
  return { eccentricity: e, phiPn, phiMn: (phiPn * e) / 1000, ratio: Pu / phiPn };
}

// ---------------------------------------------------------------------------
// Two-way slab, direct design method, one direction at a time
// ---------------------------------------------------------------------------

export type SlabSystem = "beams" | "flat";
export type SpanPosition = "interior" | "end";

export interface TwoWayInput {
  /** Span in the direction being designed, centre to centre, m */
  l1: number;
  /** Span across it, centre to centre, m */
  l2: number;
  /** Width of the supports (columns or beams), mm */
  supportWidth: number;
  /** Beams on all four sides of the panel, or a flat plate on columns */
  system: SlabSystem;
  position: SpanPosition;
  /** mm */
  thickness: number;
  cover: number;
  fc: number;
  fy: number;
  barDiameter: number;
  /** Superimposed dead load, kPa */
  deadLoad: number;
  liveLoad: number;
}

export interface StripDesign {
  /** Where along the span */
  location: "Exterior support" | "Midspan" | "Interior support";
  /** Total moment across the panel width, kN·m */
  panelMoment: number;
  /** Share taken by the beam, kN·m (0 for a flat plate) */
  beamMoment: number;
  /** Slab moment in the column strip and in the middle strip, kN·m per metre */
  columnStripMoment: number;
  middleStripMoment: number;
  /** Bar spacing in each strip, mm, rounded down to 25 */
  columnStripSpacing: number;
  middleStripSpacing: number;
}

export interface TwoWayResult {
  /** Clear span, m */
  ln: number;
  /** Factored load, kPa */
  wu: number;
  /** Total static moment, kN·m */
  Mo: number;
  /** Strip widths, m */
  columnStripWidth: number;
  middleStripWidth: number;
  /** Share of each panel moment taken by the column strip */
  columnStripShare: number;
  /** Effective depth used, mm */
  d: number;
  /** mm² per metre */
  AsMin: number;
  /** Largest bar spacing allowed, mm */
  maxSpacing: number;
  minThickness: number;
  thicknessOk: boolean;
  strips: StripDesign[];
}

/** Flat plate span-to-thickness divisor, interpolated on fy between 280, 420 and 520 MPa. */
function flatPlateDivisor(fy: number, exterior: boolean): number {
  const table = exterior ? [33, 30, 28] : [36, 33, 31];
  const grade = tableFy(fy);
  if (grade <= 280) return table[0];
  if (grade <= 420) return table[0] + ((table[1] - table[0]) * (grade - 280)) / 140;
  if (grade <= 520) return table[1] + ((table[2] - table[1]) * (grade - 420)) / 100;
  return table[2];
}

export function twoWaySlab(input: TwoWayInput): TwoWayResult | null {
  const { l1, l2, supportWidth, system, position, thickness, cover, fc, fy, barDiameter } = input;
  if (
    !isPos(l1, l2, thickness, fc, fy, barDiameter) ||
    !isNonNeg(supportWidth, cover, input.deadLoad, input.liveLoad)
  ) {
    return null;
  }
  const ln = l1 - supportWidth / 1000;
  const lnAcross = l2 - supportWidth / 1000;
  // Mean depth of the two bar layers.
  const d = thickness - cover - barDiameter;
  if (ln <= 0 || lnAcross <= 0 || d <= 0) return null;

  const wu = factoredGravity((CONCRETE_UNIT_WEIGHT * thickness) / 1000 + input.deadLoad, input.liveLoad);
  const Mo = (wu * l2 * ln * ln) / 8;
  const beams = system === "beams";

  // Share of Mo at each section along the span.
  const shares: [StripDesign["location"], number][] =
    position === "interior"
      ? [
          ["Midspan", 0.35],
          ["Interior support", 0.65],
        ]
      : beams
        ? [
            ["Exterior support", 0.16],
            ["Midspan", 0.57],
            ["Interior support", 0.7],
          ]
        : [
            ["Exterior support", 0.26],
            ["Midspan", 0.52],
            ["Interior support", 0.7],
          ];

  // Column strip share. With stiff beams it depends on the panel shape.
  const aspect = l2 / l1;
  const stiffShare =
    aspect <= 0.5 ? 0.9 : aspect <= 1 ? 0.9 - (aspect - 0.5) * 0.3 : aspect <= 2 ? 0.75 - (aspect - 1) * 0.3 : 0.45;
  const shareAt = (location: StripDesign["location"]) =>
    beams ? stiffShare : location === "Midspan" ? 0.6 : location === "Interior support" ? 0.75 : 1;

  const columnStripWidth = Math.min(l1, l2) / 2;
  const middleStripWidth = l2 - columnStripWidth;
  const AsMin = temperatureRatio(fy) * 1000 * thickness;
  const maxSpacing = Math.min(2 * thickness, 450);
  const spacingFor = (momentPerMetre: number) => {
    const As = Math.max(requiredSteel(momentPerMetre, 1000, d, fc, fy) ?? Infinity, AsMin);
    return Math.min(floorTo25((barArea(barDiameter) * 1000) / As), floorTo25(maxSpacing));
  };

  const strips: StripDesign[] = [];
  for (const [location, share] of shares) {
    const panelMoment = share * Mo;
    // On beams at an exterior support the column strip share runs from the
    // stiff-beam value (edge beam with a torsion ratio βt of 2.5 or more) up to
    // 1.0 (βt = 0), NSCP 2015 Table 408.10.5.2. The edge beam's torsional
    // stiffness is not an input, so each strip takes the end of that range that
    // gives it more moment.
    const atEdgeBeam = beams && location === "Exterior support";
    const columnStrip = (atEdgeBeam ? 1 : shareAt(location)) * panelMoment;
    const beamMoment = beams ? 0.85 * columnStrip : 0;
    const columnStripMoment = (columnStrip - beamMoment) / columnStripWidth;
    const middleStripMoment = (panelMoment - shareAt(location) * panelMoment) / middleStripWidth;
    if (requiredSteel(Math.max(columnStripMoment, middleStripMoment), 1000, d, fc, fy) == null) return null;
    strips.push({
      location,
      panelMoment,
      beamMoment,
      columnStripMoment,
      middleStripMoment,
      columnStripSpacing: spacingFor(columnStripMoment),
      middleStripSpacing: spacingFor(middleStripMoment),
    });
  }

  const longClear = Math.max(ln, lnAcross) * 1000;
  const minThickness = beams
    ? Math.max((longClear * (0.8 + tableFy(fy) / 1400)) / (36 + (9 * Math.max(ln, lnAcross)) / Math.min(ln, lnAcross)), 90)
    : Math.max(longClear / flatPlateDivisor(fy, position === "end"), 125);

  return {
    ln,
    wu,
    Mo,
    columnStripWidth,
    middleStripWidth,
    columnStripShare: stiffShare,
    d,
    AsMin,
    maxSpacing,
    minThickness,
    thicknessOk: thickness >= minThickness - 1e-9,
    strips,
  };
}

/**
 * Reinforced concrete checks to NSCP 2015 Chapter 4 (ACI 318-14), strength design.
 * Units: mm, MPa, kN, kN·m unless noted. Normal-weight concrete.
 */
import { isNonNeg, isPos } from "./guards";
import { barArea } from "./rebar";

/** Unit weight of reinforced concrete, kN/m³. */
export const CONCRETE_UNIT_WEIGHT = 24;

/**
 * Yield strength to use when reading a code table. Grades 275 and 415 are the
 * older PNS names of the bars the code calls Grade 280 and Grade 420, so the
 * tables are read at 280 and 420. Strength calculations keep the entered value.
 */
export function tableFy(fy: number): number {
  return fy === 275 ? 280 : fy === 415 ? 420 : fy;
}

/** Factored gravity load: the larger of 1.4D and 1.2D + 1.6L (NSCP 2015 Table 405.3.1). */
export function factoredGravity(dead: number, live: number): number {
  return Math.max(1.4 * dead, 1.2 * dead + 1.6 * live);
}
const ES = 200_000;

/** Depth factor of the equivalent stress block. */
export function beta1(fc: number): number {
  return fc <= 28 ? 0.85 : Math.max(0.65, 0.85 - (0.05 * (fc - 28)) / 7);
}

/** Strength reduction factor for flexure from the net tensile strain. */
export function flexurePhi(strain: number, fy: number): number {
  const yieldStrain = fy / ES;
  if (strain >= 0.005) return 0.9;
  if (strain <= yieldStrain) return 0.65;
  return 0.65 + (0.25 * (strain - yieldStrain)) / (0.005 - yieldStrain);
}

export interface FlexureResult {
  /** Steel area, mm² */
  As: number;
  rho: number;
  /** Stress block depth, mm */
  a: number;
  /** Neutral axis depth, mm */
  c: number;
  /** Net tensile strain in the steel */
  strain: number;
  phi: number;
  /** Nominal moment strength, kN·m */
  Mn: number;
  /** Design moment strength, kN·m */
  phiMn: number;
  /** Minimum flexural steel, mm² */
  AsMin: number;
  meetsMinimum: boolean;
  /** Strain of at least 0.004, the limit for beams */
  ductile: boolean;
}

/** Singly reinforced rectangular section. b and d in mm, As in mm². */
export function beamFlexure(b: number, d: number, fc: number, fy: number, As: number): FlexureResult | null {
  if (!isPos(b, d, fc, fy, As)) return null;
  const a = (As * fy) / (0.85 * fc * b);
  const c = a / beta1(fc);
  if (c >= d) return null;
  const strain = (0.003 * (d - c)) / c;
  const phi = flexurePhi(strain, fy);
  const Mn = (As * fy * (d - a / 2)) / 1e6;
  const AsMin = Math.max((0.25 * Math.sqrt(fc)) / fy, 1.4 / fy) * b * d;
  return {
    As,
    rho: As / (b * d),
    a,
    c,
    strain,
    phi,
    Mn,
    phiMn: phi * Mn,
    AsMin,
    meetsMinimum: As >= AsMin - 1e-9,
    ductile: strain >= 0.004,
  };
}

/**
 * Steel needed for a factored moment Mu (kN·m), tension-controlled (phi 0.9).
 * Null when the section is too small to carry it singly reinforced.
 */
export function requiredSteel(Mu: number, b: number, d: number, fc: number, fy: number): number | null {
  if (!isPos(b, d, fc, fy) || !isNonNeg(Mu)) return null;
  const Rn = (Mu * 1e6) / (0.9 * b * d * d);
  const inside = 1 - (2 * Rn) / (0.85 * fc);
  if (inside < 0) return null;
  return ((0.85 * fc) / fy) * (1 - Math.sqrt(inside)) * b * d;
}

export interface ShearResult {
  /** Concrete contribution, kN */
  Vc: number;
  /** Stirrup contribution, kN */
  Vs: number;
  /** Design shear strength, kN */
  phiVn: number;
  /** Largest stirrup spacing allowed, mm */
  maxSpacing: number;
  spacingOk: boolean;
  /** Stirrups meet the minimum area for the spacing */
  minimumOk: boolean;
  /** Vs exceeds 0.67 sqrt(f'c) b d, NSCP 2015 Eq. 422.5.1.2: the section is too small */
  sectionTooSmall: boolean;
}

/** Av is the total area of stirrup legs crossing the crack, mm². */
export function beamShear(b: number, d: number, fc: number, fyt: number, Av: number, spacing: number): ShearResult | null {
  if (!isPos(b, d, fc, fyt, Av, spacing)) return null;
  const root = Math.sqrt(fc);
  const Vc = (0.17 * root * b * d) / 1000;
  const Vs = (Av * fyt * d) / spacing / 1000;
  const heavy = Vs > (0.33 * root * b * d) / 1000;
  const maxSpacing = heavy ? Math.min(d / 4, 300) : Math.min(d / 2, 600);
  const AvMin = Math.max((0.062 * root * b * spacing) / fyt, (0.35 * b * spacing) / fyt);
  return {
    Vc,
    Vs,
    phiVn: 0.75 * (Vc + Vs),
    maxSpacing,
    spacingOk: spacing <= maxSpacing + 1e-9,
    minimumOk: Av >= AvMin - 1e-9,
    sectionTooSmall: Vs > (0.67 * root * b * d) / 1000,
  };
}

// ---------------------------------------------------------------------------
// One-way slab, per metre strip
// ---------------------------------------------------------------------------

export type SlabSupport = "simple" | "one-end" | "both-ends" | "cantilever";

const SPAN_DEPTH: Record<SlabSupport, number> = {
  simple: 20,
  "one-end": 24,
  "both-ends": 28,
  cantilever: 10,
};

/** Minimum thickness without a deflection check, mm. Span in mm. */
export function slabMinThickness(span: number, support: SlabSupport, fy: number): number {
  return (span / SPAN_DEPTH[support]) * (0.4 + tableFy(fy) / 700);
}

/** Shrinkage and temperature steel ratio on the gross section. */
export function temperatureRatio(fy: number): number {
  const grade = tableFy(fy);
  return grade < 420 ? 0.002 : Math.max((0.0018 * 420) / grade, 0.0014);
}

export interface SlabInput {
  /** Clear span, m */
  span: number;
  support: SlabSupport;
  /** Thickness, mm */
  thickness: number;
  /** Clear cover, mm */
  cover: number;
  fc: number;
  fy: number;
  /** Main bar diameter, mm */
  barDiameter: number;
  /** Temperature bar diameter, mm */
  tempBarDiameter: number;
  /** Superimposed dead load, kPa (finishes, ceiling, partitions) */
  deadLoad: number;
  /** Live load, kPa */
  liveLoad: number;
  /** Mu = wu L² / denominator: 8 simple, 10 to 16 continuous, 2 cantilever */
  momentDenominator: number;
}

export interface SlabResult {
  minThickness: number;
  thicknessOk: boolean;
  /** kPa */
  selfWeight: number;
  /** Factored load, the larger of 1.4D and 1.2D + 1.6L, kPa */
  wu: number;
  /** kN·m per metre width */
  Mu: number;
  /** Effective depth, mm */
  d: number;
  /** mm² per metre */
  AsRequired: number;
  AsMin: number;
  As: number;
  /** Main bar spacing to use, mm, rounded down to 25 */
  spacing: number;
  maxSpacing: number;
  /** Temperature bar spacing, mm, rounded down to 25 */
  tempSpacing: number;
  /** Factored shear at the support, kN per metre */
  Vu: number;
  phiVc: number;
  shearOk: boolean;
}

const floorTo25 = (value: number) => Math.max(25, Math.floor(value / 25 + 1e-9) * 25);

export function oneWaySlab(input: SlabInput): SlabResult | null {
  const { span, thickness, cover, fc, fy, barDiameter, tempBarDiameter, momentDenominator } = input;
  if (
    !isPos(span, thickness, fc, fy, barDiameter, tempBarDiameter, momentDenominator) ||
    !isNonNeg(cover, input.deadLoad, input.liveLoad)
  ) {
    return null;
  }
  const d = thickness - cover - barDiameter / 2;
  if (d <= 0) return null;

  const selfWeight = (CONCRETE_UNIT_WEIGHT * thickness) / 1000;
  const wu = factoredGravity(selfWeight + input.deadLoad, input.liveLoad);
  const Mu = (wu * span * span) / momentDenominator;
  const AsRequired = requiredSteel(Mu, 1000, d, fc, fy);
  if (AsRequired == null) return null;

  const AsMin = temperatureRatio(fy) * 1000 * thickness;
  const As = Math.max(AsRequired, AsMin);
  const maxSpacing = Math.min(3 * thickness, 450);
  const spacing = Math.min(floorTo25((barArea(barDiameter) * 1000) / As), floorTo25(maxSpacing));
  const tempSpacing = Math.min(
    floorTo25((barArea(tempBarDiameter) * 1000) / AsMin),
    floorTo25(Math.min(5 * thickness, 450)),
  );

  const Vu = input.support === "cantilever" ? wu * span : (wu * span) / 2;
  const phiVc = (0.75 * 0.17 * Math.sqrt(fc) * 1000 * d) / 1000;
  const minThickness = slabMinThickness(span * 1000, input.support, fy);

  return {
    minThickness,
    thicknessOk: thickness >= minThickness - 1e-9,
    selfWeight,
    wu,
    Mu,
    d,
    AsRequired,
    AsMin,
    As,
    spacing,
    maxSpacing,
    tempSpacing,
    Vu,
    phiVc,
    shearOk: Vu <= phiVc,
  };
}

// ---------------------------------------------------------------------------
// Short column, axial load only
// ---------------------------------------------------------------------------

export type ColumnType = "tied" | "spiral";

export interface ColumnResult {
  /** Gross area, mm² */
  Ag: number;
  /** Longitudinal steel area, mm² */
  Ast: number;
  /** Steel ratio Ast / Ag */
  rho: number;
  ratioOk: boolean;
  /** Maximum design axial strength, kN */
  phiPn: number;
  /** Largest tie spacing, mm (tied columns) */
  tieSpacing: number;
}

/** Ag in mm². Tie spacing is the least of 16 bar diameters, 48 tie diameters and the least dimension. */
export function columnAxial(
  type: ColumnType,
  Ag: number,
  leastDimension: number,
  barCount: number,
  barDiameter: number,
  tieDiameter: number,
  fc: number,
  fy: number,
): ColumnResult | null {
  if (!isPos(Ag, leastDimension, barCount, barDiameter, tieDiameter, fc, fy)) return null;
  const Ast = barCount * barArea(barDiameter);
  if (Ast >= Ag) return null;
  const Po = (0.85 * fc * (Ag - Ast) + fy * Ast) / 1000;
  const phiPn = type === "tied" ? 0.8 * 0.65 * Po : 0.85 * 0.75 * Po;
  const rho = Ast / Ag;
  return {
    Ag,
    Ast,
    rho,
    ratioOk: rho >= 0.01 && rho <= 0.08,
    phiPn,
    tieSpacing: Math.min(16 * barDiameter, 48 * tieDiameter, leastDimension),
  };
}

// ---------------------------------------------------------------------------
// Square isolated footing under a concentric square column
// ---------------------------------------------------------------------------

export interface FootingInput {
  /** Service dead load, kN */
  dead: number;
  /** Service live load, kN */
  live: number;
  /** Net allowable soil pressure, kPa */
  allowable: number;
  /** Column side, mm */
  column: number;
  /** Footing side, m. Leave 0 or NaN to size it from the soil pressure. */
  side: number;
  /** Footing thickness, mm */
  thickness: number;
  fc: number;
  fy: number;
  barDiameter: number;
  /** Clear cover to the bottom bars, mm (75 against soil) */
  cover: number;
}

export interface FootingResult {
  /** m² */
  areaRequired: number;
  /** Smallest side that satisfies the soil pressure, rounded up to 0.05 m */
  sideRequired: number;
  /** Side used, m */
  side: number;
  /** Service pressure, kPa */
  pressure: number;
  pressureOk: boolean;
  /** Factored pressure, kPa */
  qu: number;
  /** Average effective depth, mm */
  d: number;
  oneWay: { Vu: number; phiVc: number; ok: boolean };
  twoWay: { Vu: number; phiVc: number; ok: boolean };
  /** kN·m, at the column face */
  Mu: number;
  AsRequired: number;
  AsMin: number;
  As: number;
  /** Bars each way */
  bars: number;
  /** Centre to centre, mm */
  spacing: number;
}

export function squareFooting(input: FootingInput): FootingResult | null {
  const { dead, live, allowable, column, thickness, fc, fy, barDiameter, cover } = input;
  if (!isPos(allowable, column, thickness, fc, fy, barDiameter) || !isNonNeg(dead, live, cover)) return null;
  const service = dead + live;
  if (!(service > 0)) return null;

  const areaRequired = service / allowable;
  const sideRequired = Math.ceil(Math.sqrt(areaRequired) / 0.05 - 1e-9) * 0.05;
  const side = input.side > 0 ? input.side : sideRequired;
  const B = side * 1000;
  if (B <= column) return null;

  // Two layers of bars: use the depth to the plane between them.
  const d = thickness - cover - barDiameter;
  if (d <= 0) return null;

  const Pu = factoredGravity(dead, live);
  const qu = Pu / (side * side);
  const root = Math.sqrt(fc);
  const overhang = (B - column) / 2;

  // One-way shear at d from the column face.
  const oneWayVu = (qu * side * Math.max(overhang - d, 0)) / 1000;
  const oneWayCap = (0.75 * 0.17 * root * B * d) / 1000;

  // Two-way shear at d/2 from the column face; square interior column.
  const critical = column + d;
  const twoWayVu = qu * (side * side - (critical / 1000) ** 2);
  const bo = 4 * critical;
  const vc = Math.min(0.33, 0.17 * (1 + 2 / 1), 0.083 * ((40 * d) / bo + 2)) * root;
  const twoWayCap = (0.75 * vc * bo * d) / 1000;

  const Mu = (qu * side * (overhang / 1000) ** 2) / 2;
  const AsRequired = requiredSteel(Mu, B, d, fc, fy);
  if (AsRequired == null) return null;
  const AsMin = temperatureRatio(fy) * B * thickness;
  const As = Math.max(AsRequired, AsMin);
  const bars = Math.max(2, Math.ceil(As / barArea(barDiameter) - 1e-9));

  return {
    areaRequired,
    sideRequired,
    side,
    pressure: service / (side * side),
    pressureOk: service / (side * side) <= allowable + 1e-9,
    qu,
    d,
    oneWay: { Vu: oneWayVu, phiVc: oneWayCap, ok: oneWayVu <= oneWayCap },
    twoWay: { Vu: twoWayVu, phiVc: twoWayCap, ok: twoWayVu <= twoWayCap },
    Mu,
    AsRequired,
    AsMin,
    As,
    bars,
    spacing: (B - 2 * cover - barDiameter) / (bars - 1),
  };
}

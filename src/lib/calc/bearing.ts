/**
 * Terzaghi bearing capacity for shallow foundations, general shear failure.
 * Units: kPa, kN/m³, m, degrees.
 */
import { isNonNeg, isPos } from "./guards";

export type FootingShape = "strip" | "square" | "circular";

/**
 * Terzaghi's N-gamma for each whole degree from 0 to 50
 * (Kumbhojkar's values, as tabulated in Das, Principles of Foundation Engineering).
 */
const N_GAMMA = [
  0.0, 0.01, 0.04, 0.06, 0.1, 0.14, 0.2, 0.27, 0.35, 0.44, 0.56, 0.69, 0.85, 1.04,
  1.26, 1.52, 1.82, 2.18, 2.59, 3.07, 3.64, 4.31, 5.09, 6.0, 7.08, 8.34, 9.84,
  11.6, 13.7, 16.18, 19.13, 22.65, 26.87, 31.94, 38.04, 45.41, 54.36, 65.27, 78.61,
  95.03, 115.31, 140.51, 171.99, 211.56, 261.6, 325.34, 407.11, 512.84, 650.67,
  831.99, 1072.8,
];

export const MAX_FRICTION_ANGLE = N_GAMMA.length - 1;

export interface BearingFactors {
  Nc: number;
  Nq: number;
  Ngamma: number;
}

export function terzaghiFactors(phiDeg: number): BearingFactors | null {
  if (!isNonNeg(phiDeg) || phiDeg > MAX_FRICTION_ANGLE) return null;

  const phi = (phiDeg * Math.PI) / 180;
  let Nq = 1;
  let Nc = 1.5 * Math.PI + 1; // limit as phi tends to 0
  if (phi > 0) {
    const a = Math.exp((0.75 * Math.PI - phi / 2) * Math.tan(phi));
    Nq = (a * a) / (2 * Math.cos(Math.PI / 4 + phi / 2) ** 2);
    Nc = (Nq - 1) / Math.tan(phi);
  }

  const lower = Math.floor(phiDeg);
  const upper = Math.min(lower + 1, MAX_FRICTION_ANGLE);
  const Ngamma = N_GAMMA[lower] + (N_GAMMA[upper] - N_GAMMA[lower]) * (phiDeg - lower);

  return { Nc, Nq, Ngamma };
}

/** Shape multipliers on the cohesion and unit-weight terms. */
export const SHAPE_FACTORS: Record<FootingShape, { sc: number; sgamma: number }> = {
  strip: { sc: 1, sgamma: 0.5 },
  square: { sc: 1.3, sgamma: 0.4 },
  circular: { sc: 1.3, sgamma: 0.3 },
};

export interface BearingInput {
  shape: FootingShape;
  /** Width or diameter, m */
  width: number;
  /** Founding depth, m */
  depth: number;
  /** Cohesion, kPa */
  cohesion: number;
  /** Friction angle, degrees */
  phi: number;
  /** Soil unit weight, kN/m³ */
  unitWeight: number;
  factorOfSafety: number;
  /** Column load in kN, or kN per metre run for a strip. Optional. */
  load?: number | null;
}

export interface BearingResult extends BearingFactors {
  /** Overburden at founding level, kPa */
  surcharge: number;
  /** Ultimate bearing capacity, kPa */
  qUltimate: number;
  /** Gross allowable = qUltimate / FS, kPa */
  qAllowable: number;
  /** Net allowable = (qUltimate - surcharge) / FS, kPa */
  qNetAllowable: number;
  /** Bearing area, m² (per metre run for a strip) */
  area: number;
  /** Applied pressure, kPa (null without a load) */
  pressure: number | null;
  /** Applied pressure / gross allowable */
  utilization: number | null;
}

export function footingArea(shape: FootingShape, width: number): number {
  if (shape === "strip") return width;
  if (shape === "square") return width * width;
  return (Math.PI * width * width) / 4;
}

export function terzaghiBearing(input: BearingInput): BearingResult | null {
  const { shape, width, depth, cohesion, phi, unitWeight, factorOfSafety } = input;
  if (!isPos(width, unitWeight, factorOfSafety) || !isNonNeg(depth, cohesion)) {
    return null;
  }
  const factors = terzaghiFactors(phi);
  if (!factors) return null;

  const { sc, sgamma } = SHAPE_FACTORS[shape];
  const surcharge = unitWeight * depth;
  const qUltimate =
    sc * cohesion * factors.Nc +
    surcharge * factors.Nq +
    sgamma * unitWeight * width * factors.Ngamma;
  if (!(qUltimate > 0)) return null;

  const qAllowable = qUltimate / factorOfSafety;
  const area = footingArea(shape, width);
  const load = input.load;
  const pressure = load != null && isPos(load) ? load / area : null;

  return {
    ...factors,
    surcharge,
    qUltimate,
    qAllowable,
    qNetAllowable: (qUltimate - surcharge) / factorOfSafety,
    area,
    pressure,
    utilization: pressure != null ? pressure / qAllowable : null,
  };
}

// ---------------------------------------------------------------------------
// Presumptive values, NSCP 2015 Table 304-1
// ---------------------------------------------------------------------------

export type SoilClass = "intactSandstone" | "weatheredSandstone" | "gravel" | "sand" | "clay";

/**
 * Allowable foundation pressure by class of material, kPa. `requires` is the
 * table footnote that a rock class must satisfy.
 */
export const PRESUMPTIVE_PRESSURE: Record<
  SoilClass,
  { label: string; pressure: number; requires?: string }
> = {
  intactSandstone: {
    label: "Intact tuffaceous sandstone",
    pressure: 1000,
    requires: "an unconfined compressive strength of at least 3 MPa and an RQD of at least 70",
  },
  weatheredSandstone: {
    label: "Lightly weathered tuffaceous sandstone",
    pressure: 500,
    requires: "an unconfined compressive strength of at least 1 MPa and an RQD of at least 50",
  },
  gravel: { label: "Sandy gravel or gravel (GW, GP)", pressure: 100 },
  sand: { label: "Sand, silty or clayey sand, silty or clayey gravel (SW, SP, SM, SC, GM, GC)", pressure: 75 },
  clay: { label: "Clay, sandy or silty clay, clayey silt (CL, ML, MH, CH)", pressure: 50 },
};

/** Table values are for footings at least this wide and this deep into natural grade, m. */
export const PRESUMPTIVE_MIN_SIZE = 0.3;

export interface PresumptiveResult {
  /** Table value, kPa */
  base: number;
  /** Whole 300 mm steps of width and of depth beyond the minimum */
  steps: number;
  /** Multiplier on the table value, 1.0 to 3.0 */
  factor: number;
  /** Presumptive allowable pressure, kPa */
  allowable: number;
  /** False when the footing is narrower or shallower than the 300 mm minimum */
  applicable: boolean;
}

/**
 * The table value rises 20% for each additional 300 mm of width or depth,
 * up to three times the table value. Clay takes the increase for depth only.
 */
export function presumptiveBearing(soil: SoilClass, width: number, depth: number): PresumptiveResult | null {
  if (!isPos(width) || !isNonNeg(depth)) return null;
  const base = PRESUMPTIVE_PRESSURE[soil].pressure;
  const extra = (size: number) =>
    Math.max(0, Math.floor((size - PRESUMPTIVE_MIN_SIZE) / PRESUMPTIVE_MIN_SIZE + 1e-9));
  const steps = (soil === "clay" ? 0 : extra(width)) + extra(depth);
  const factor = Math.min(1 + 0.2 * steps, 3);
  return {
    base,
    steps,
    factor,
    allowable: base * factor,
    applicable: width >= PRESUMPTIVE_MIN_SIZE - 1e-9 && depth >= PRESUMPTIVE_MIN_SIZE - 1e-9,
  };
}

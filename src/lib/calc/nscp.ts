/**
 * NSCP 2015 loads: load combinations (Section 203), the static seismic force
 * procedure (Section 208) and wind velocity pressure (Section 207).
 */
import { isNonNeg, isNum, isPos } from "./guards";

// ---------------------------------------------------------------------------
// Load combinations
// ---------------------------------------------------------------------------

export interface Loads {
  /** Dead */
  D: number;
  /** Live */
  L: number;
  /** Roof live */
  Lr: number;
  /** Wind, strength level, as a magnitude */
  W: number;
  /** Earthquake, strength level, as a magnitude */
  E: number;
}

export interface Combination {
  label: string;
  value: number;
}

export interface CombinationResult {
  strength: Combination[];
  allowable: Combination[];
  maxStrength: Combination;
  minStrength: Combination;
  maxAllowable: Combination;
  minAllowable: Combination;
}

/**
 * `f1` is 1.0 for places of public assembly, garages and live loads over
 * 4.8 kPa, otherwise 0.5. Wind and earthquake add in the gravity
 * combinations and oppose dead load in the 0.9D and 0.6D combinations.
 */
export function loadCombinations(loads: Loads, f1: number): CombinationResult | null {
  const { D, L, Lr } = loads;
  if (!isNum(D, L, Lr, loads.W, loads.E) || !isNonNeg(L, Lr) || !isPos(f1)) return null;
  const W = Math.abs(loads.W);
  const E = Math.abs(loads.E);
  const f = f1 === 1 ? "1.0" : String(f1);

  const strength: Combination[] = [
    { label: "1.4D", value: 1.4 * D },
    { label: "1.2D + 1.6L + 0.5Lr", value: 1.2 * D + 1.6 * L + 0.5 * Lr },
    { label: `1.2D + 1.6Lr + ${f}L`, value: 1.2 * D + 1.6 * Lr + f1 * L },
    { label: "1.2D + 1.6Lr + 0.5W", value: 1.2 * D + 1.6 * Lr + 0.5 * W },
    { label: `1.2D + 1.0W + ${f}L + 0.5Lr`, value: 1.2 * D + W + f1 * L + 0.5 * Lr },
    { label: `1.2D + 1.0E + ${f}L`, value: 1.2 * D + E + f1 * L },
    { label: "0.9D − 1.0W", value: 0.9 * D - W },
    { label: "0.9D − 1.0E", value: 0.9 * D - E },
  ];
  const allowable: Combination[] = [
    { label: "D", value: D },
    { label: "D + L", value: D + L },
    { label: "D + Lr", value: D + Lr },
    { label: "D + 0.75(L + Lr)", value: D + 0.75 * (L + Lr) },
    { label: "D + 0.6W", value: D + 0.6 * W },
    { label: "D + E/1.4", value: D + E / 1.4 },
    { label: "0.6D − 0.6W", value: 0.6 * D - 0.6 * W },
    { label: "0.6D − E/1.4", value: 0.6 * D - E / 1.4 },
  ];

  const extreme = (list: Combination[], sign: 1 | -1) =>
    list.reduce((best, c) => (sign * c.value > sign * best.value ? c : best));

  return {
    strength,
    allowable,
    maxStrength: extreme(strength, 1),
    minStrength: extreme(strength, -1),
    maxAllowable: extreme(allowable, 1),
    minAllowable: extreme(allowable, -1),
  };
}

// ---------------------------------------------------------------------------
// Seismic: static force procedure, Section 208.5.2
// ---------------------------------------------------------------------------

export type SeismicZone = "2" | "4";
export type SoilProfile = "SA" | "SB" | "SC" | "SD" | "SE";
export type SourceType = "A" | "B" | "C";

/** Seismic zone factor Z. Zone 2 covers Palawan (except Busuanga), Sulu and Tawi-Tawi; the rest is Zone 4. */
export const ZONE_FACTOR: Record<SeismicZone, number> = { "2": 0.2, "4": 0.4 };

const NA_DISTANCES = [2, 5, 10];
const NA: Record<SourceType, number[]> = { A: [1.5, 1.2, 1.0], B: [1.3, 1.0, 1.0], C: [1, 1, 1] };
const NV_DISTANCES = [2, 5, 10, 15];
const NV: Record<SourceType, number[]> = {
  A: [2.0, 1.6, 1.2, 1.0],
  B: [1.6, 1.2, 1.0, 1.0],
  C: [1, 1, 1, 1],
};

function interpolate(xs: number[], ys: number[], x: number): number {
  if (x <= xs[0]) return ys[0];
  for (let i = 1; i < xs.length; i++) {
    if (x <= xs[i]) return ys[i - 1] + ((ys[i] - ys[i - 1]) * (x - xs[i - 1])) / (xs[i] - xs[i - 1]);
  }
  return ys[ys.length - 1];
}

/** Near-source factors by source type and closest distance in km, interpolated. */
export function nearSourceFactors(source: SourceType, distanceKm: number) {
  return {
    Na: interpolate(NA_DISTANCES, NA[source], distanceKm),
    Nv: interpolate(NV_DISTANCES, NV[source], distanceKm),
  };
}

/** Zone 4 coefficients are multiplied by Na and Nv; Zone 2 values are absolute. */
const CA: Record<SeismicZone, Record<SoilProfile, number>> = {
  // SE is 0.44Na as printed in NSCP 2015 Table 208-7 (UBC-97 has 0.36Na).
  "4": { SA: 0.32, SB: 0.4, SC: 0.4, SD: 0.44, SE: 0.44 },
  "2": { SA: 0.16, SB: 0.2, SC: 0.24, SD: 0.28, SE: 0.34 },
};
const CV: Record<SeismicZone, Record<SoilProfile, number>> = {
  "4": { SA: 0.32, SB: 0.4, SC: 0.56, SD: 0.64, SE: 0.96 },
  "2": { SA: 0.16, SB: 0.2, SC: 0.32, SD: 0.4, SE: 0.64 },
};

export function seismicCoefficients(zone: SeismicZone, soil: SoilProfile, Na: number, Nv: number) {
  return zone === "4"
    ? { Ca: CA[zone][soil] * Na, Cv: CV[zone][soil] * Nv }
    : { Ca: CA[zone][soil], Cv: CV[zone][soil] };
}

/** Method A period: T = Ct hn^(3/4), hn in metres. */
export const PERIOD_COEFFICIENT = { steel: 0.0853, concrete: 0.0731, other: 0.0488 } as const;
export type FrameType = keyof typeof PERIOD_COEFFICIENT;

export interface BaseShearInput {
  zone: SeismicZone;
  soil: SoilProfile;
  source: SourceType;
  /** Closest distance to the seismic source, km (Zone 4) */
  distanceKm: number;
  /** Importance factor I */
  importance: number;
  /** Response modification factor R */
  R: number;
  frame: FrameType;
  /** Building height hn, m */
  height: number;
  /** Total seismic dead load W, kN */
  weight: number;
}

export interface BaseShearResult {
  Z: number;
  Na: number;
  Nv: number;
  Ca: number;
  Cv: number;
  /** s */
  T: number;
  /** Cv I W / (R T), kN */
  byPeriod: number;
  /** Upper limit 2.5 Ca I W / R, kN */
  upper: number;
  /** Lower limit 0.11 Ca I W, kN */
  lower: number;
  /** Zone 4 lower limit 0.8 Z Nv I W / R, kN (0 in Zone 2) */
  lowerZone4: number;
  /** Design base shear, kN */
  V: number;
  governs: "period" | "upper" | "lower" | "lowerZone4";
  /** V / W */
  coefficient: number;
}

export function baseShear(input: BaseShearInput): BaseShearResult | null {
  const { zone, importance, R, height, weight } = input;
  if (!isPos(importance, R, height, weight) || !isNonNeg(input.distanceKm)) return null;

  const Z = ZONE_FACTOR[zone];
  const { Na, Nv } =
    zone === "4" ? nearSourceFactors(input.source, input.distanceKm) : { Na: 1, Nv: 1 };
  const { Ca, Cv } = seismicCoefficients(zone, input.soil, Na, Nv);
  const T = PERIOD_COEFFICIENT[input.frame] * height ** 0.75;

  const byPeriod = (Cv * importance * weight) / (R * T);
  const upper = (2.5 * Ca * importance * weight) / R;
  const lower = 0.11 * Ca * importance * weight;
  const lowerZone4 = zone === "4" ? (0.8 * Z * Nv * importance * weight) / R : 0;

  let V = byPeriod;
  let governs: BaseShearResult["governs"] = "period";
  if (V > upper) {
    V = upper;
    governs = "upper";
  }
  if (V < lower) {
    V = lower;
    governs = "lower";
  }
  if (V < lowerZone4) {
    V = lowerZone4;
    governs = "lowerZone4";
  }

  return { Z, Na, Nv, Ca, Cv, T, byPeriod, upper, lower, lowerZone4, V, governs, coefficient: V / weight };
}

// ---------------------------------------------------------------------------
// Wind: velocity pressure, Section 207 (after ASCE 7-10)
// ---------------------------------------------------------------------------

export type Exposure = "B" | "C" | "D";

const EXPOSURE: Record<Exposure, { alpha: number; zg: number }> = {
  B: { alpha: 7.0, zg: 365.76 },
  C: { alpha: 9.5, zg: 274.32 },
  D: { alpha: 11.5, zg: 213.36 },
};

/** Velocity pressure exposure coefficient Kz at height z in metres. */
export function exposureCoefficient(exposure: Exposure, z: number): number {
  const { alpha, zg } = EXPOSURE[exposure];
  return 2.01 * (Math.max(z, 4.6) / zg) ** (2 / alpha);
}

/** qz = 0.613 Kz Kzt Kd V², V in m/s, in kPa. `speedKph` is the basic wind speed in km/h. */
export function velocityPressure(
  speedKph: number,
  exposure: Exposure,
  z: number,
  Kzt = 1,
  Kd = 0.85,
): { Kz: number; q: number } | null {
  if (!isPos(speedKph, z, Kzt, Kd)) return null;
  const V = speedKph / 3.6;
  const Kz = exposureCoefficient(exposure, z);
  return { Kz, q: (0.613 * Kz * Kzt * Kd * V * V) / 1000 };
}

export interface WallPressureInput {
  speedKph: number;
  exposure: Exposure;
  /** Mean roof height h, m */
  roofHeight: number;
  /** Height on the windward wall where pressure is wanted, m */
  z: number;
  Kzt: number;
  Kd: number;
  /** Gust effect factor G, 0.85 for rigid buildings */
  G: number;
  /** Leeward wall coefficient: -0.5 for L/B up to 1, -0.3 at 2, -0.2 at 4 or more */
  leewardCp: number;
  /** Internal pressure coefficient GCpi: 0.18 enclosed, 0.55 partially enclosed */
  GCpi: number;
}

export interface WallPressureResult {
  Kz: number;
  Kh: number;
  /** kPa */
  qz: number;
  qh: number;
  /** External pressure on the windward wall, kPa (pushes in) */
  windward: number;
  /** External pressure on the leeward wall, kPa (negative: suction) */
  leeward: number;
  /** Side wall external pressure, kPa (Cp = -0.7) */
  side: number;
  /** Internal pressure, kPa, acting either way */
  internal: number;
  /** Windward minus leeward: total on the main frame, kPa */
  combined: number;
}

export function wallPressures(input: WallPressureInput): WallPressureResult | null {
  const { speedKph, exposure, roofHeight, z, Kzt, Kd, G, leewardCp, GCpi } = input;
  if (!isPos(roofHeight, z, G) || !isNum(leewardCp) || !isNonNeg(GCpi) || z > roofHeight) return null;
  const atZ = velocityPressure(speedKph, exposure, z, Kzt, Kd);
  const atH = velocityPressure(speedKph, exposure, roofHeight, Kzt, Kd);
  if (!atZ || !atH) return null;

  const windward = atZ.q * G * 0.8;
  const leeward = atH.q * G * leewardCp;
  return {
    Kz: atZ.Kz,
    Kh: atH.Kz,
    qz: atZ.q,
    qh: atH.q,
    windward,
    leeward,
    side: atH.q * G * -0.7,
    internal: atH.q * GCpi,
    combined: windward - leeward,
  };
}

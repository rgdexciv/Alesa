/**
 * Reinforcing bar weights, development lengths and lap splices.
 * Development and splice rules follow NSCP 2015 Chapter 4 (ACI 318-14, 25.4 and 25.5).
 */
import { isPos } from "./guards";

/** Deformed bar diameters to PNS 49, mm. */
export const BAR_DIAMETERS = [10, 12, 16, 20, 25, 28, 32, 36, 40, 50] as const;

/** Commercial bar lengths in the Philippines, m. */
export const BAR_LENGTHS = [6, 7.5, 9, 10.5, 12] as const;

/** Steel density, kg/m³. */
export const STEEL_DENSITY = 7850;

/** Cross-sectional area of a round bar, mm². */
export function barArea(diameter: number): number {
  return (Math.PI / 4) * diameter * diameter;
}

/** Unit weight of a round bar, kg/m (about d²/162). */
export function barUnitWeight(diameter: number): number {
  return (barArea(diameter) / 1e6) * STEEL_DENSITY;
}

export interface BarLine {
  /** mm */
  diameter: number;
  /** Length of one bar, m */
  length: number;
  count: number;
}

export interface BarLineResult {
  valid: boolean;
  unitWeight: number;
  totalLength: number;
  kg: number;
}

export interface BarScheduleResult {
  lines: BarLineResult[];
  totalLength: number;
  totalKg: number;
  totalTonnes: number;
}

export function barSchedule(lines: BarLine[]): BarScheduleResult {
  const results = lines.map((line): BarLineResult => {
    const valid = isPos(line.diameter, line.length, line.count);
    const unitWeight = isPos(line.diameter) ? barUnitWeight(line.diameter) : 0;
    const totalLength = valid ? line.length * line.count : 0;
    return { valid, unitWeight, totalLength, kg: totalLength * unitWeight };
  });

  const totalLength = results.reduce((sum, r) => sum + r.totalLength, 0);
  const totalKg = results.reduce((sum, r) => sum + r.kg, 0);
  return { lines: results, totalLength, totalKg, totalTonnes: totalKg / 1000 };
}

/** Bar grades to PNS 49: yield strength in MPa and the grade name used on site. */
export const STEEL_GRADES = {
  "230": { fy: 230, name: "Grade 33" },
  "275": { fy: 275, name: "Grade 40" },
  "415": { fy: 415, name: "Grade 60" },
  "520": { fy: 520, name: "Grade 75" },
} as const;

export type SteelGrade = keyof typeof STEEL_GRADES;

/** Specified concrete strengths as ordered on site (psi) and as used in NSCP (MPa). */
export const CONCRETE_STRENGTHS = [
  { psi: 2500, mpa: 17.2 },
  { psi: 3000, mpa: 20.7 },
  { psi: 3500, mpa: 24.1 },
  { psi: 4000, mpa: 27.6 },
  { psi: 5000, mpa: 34.5 },
  { psi: 6000, mpa: 41.4 },
] as const;

/** Largest bar that may be lap spliced, mm (ACI 318-14 25.5.1.1). */
export const MAX_LAP_DIAMETER = 36;

export interface TensionInput {
  /** Bar diameter, mm */
  diameter: number;
  /** Concrete strength f'c, MPa */
  fc: number;
  /** Steel yield strength fy, MPa */
  fy: number;
  /** Horizontal bar with more than 300 mm of fresh concrete cast below it */
  topBar: boolean;
  epoxy: boolean;
  /**
   * Cover and spacing meet the short-equation conditions: clear cover at least
   * one bar diameter, and clear spacing at least one diameter with code-minimum
   * stirrups or ties, or at least two diameters without.
   */
  wellSpaced: boolean;
}

/**
 * Tension development length before the 300 mm minimum, mm.
 * ACI 318-14 Table 25.4.2.2, normal-weight concrete.
 */
export function tensionDevelopmentRaw(input: TensionInput): number {
  const { diameter, fc, fy, topBar, epoxy, wellSpaced } = input;
  // psi-t x psi-e need not exceed 1.7. Epoxy takes the 1.5 case (tight cover or spacing).
  const psi = Math.min((topBar ? 1.3 : 1) * (epoxy ? 1.5 : 1), 1.7);
  const divisor = diameter <= 20 ? (wellSpaced ? 2.1 : 1.4) : wellSpaced ? 1.7 : 1.1;
  return ((fy * psi) / (divisor * Math.sqrt(fc))) * diameter;
}

/** Tension development length ld, mm. */
export function tensionDevelopment(input: TensionInput): number {
  return Math.max(tensionDevelopmentRaw(input), 300);
}

export type SpliceClass = "A" | "B";

/** Tension lap splice, mm: Class A is 1.0 ld, Class B is 1.3 ld, never under 300 mm. */
export function tensionLap(input: TensionInput, spliceClass: SpliceClass): number {
  return Math.max((spliceClass === "B" ? 1.3 : 1) * tensionDevelopmentRaw(input), 300);
}

/** Compression development length ldc, mm (ACI 318-14 25.4.9). */
export function compressionDevelopment(diameter: number, fc: number, fy: number): number {
  return Math.max(Math.max((0.24 * fy) / Math.sqrt(fc), 0.043 * fy) * diameter, 200);
}

/** Compression lap splice, mm (ACI 318-14 25.5.5). One third longer when f'c is under 21 MPa. */
export function compressionLap(diameter: number, fc: number, fy: number): number {
  const base = fy <= 420 ? 0.071 * fy * diameter : (0.13 * fy - 24) * diameter;
  return Math.max(fc < 21 ? (base * 4) / 3 : base, 300);
}

/** Development length of a standard hook in tension ldh, mm (ACI 318-14 25.4.3). */
export function hookDevelopment(diameter: number, fc: number, fy: number, epoxy = false): number {
  // NSCP 2015 425.4.3.1(a) prints the factor as 1/4.17.
  const ldh = (((epoxy ? 1.2 : 1) * fy) / (4.17 * Math.sqrt(fc))) * diameter;
  return Math.max(ldh, 8 * diameter, 150);
}

export interface SpliceResult {
  ld: number;
  lapA: number;
  lapB: number;
  ldc: number;
  lapCompression: number;
  ldh: number;
  /** False above 36 mm, where lap splices are not permitted */
  lapPermitted: boolean;
}

export function spliceLengths(input: TensionInput): SpliceResult | null {
  const { diameter, fc, fy } = input;
  if (!isPos(diameter, fc, fy)) return null;
  return {
    ld: tensionDevelopment(input),
    lapA: tensionLap(input, "A"),
    lapB: tensionLap(input, "B"),
    ldc: compressionDevelopment(diameter, fc, fy),
    lapCompression: compressionLap(diameter, fc, fy),
    ldh: hookDevelopment(diameter, fc, fy, input.epoxy),
    lapPermitted: diameter <= MAX_LAP_DIAMETER,
  };
}

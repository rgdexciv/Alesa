/**
 * Reinforcing bar weights, development lengths and lap splices.
 * Development and lap rules follow IS 456:2000 cl. 26.2.1 and 26.2.5.
 */
import { isPos } from "./guards";

/** Standard bar diameters, mm. */
export const BAR_DIAMETERS = [6, 8, 10, 12, 16, 20, 25, 28, 32, 36, 40] as const;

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

export type ConcreteGrade = "M20" | "M25" | "M30" | "M35" | "M40";

/** Design bond stress for plain bars in tension, N/mm² (IS 456 cl. 26.2.1.1). */
export const BOND_STRESS: Record<ConcreteGrade, number> = {
  M20: 1.2,
  M25: 1.4,
  M30: 1.5,
  M35: 1.7,
  M40: 1.9,
};

export type SteelGrade = "Fe250" | "Fe415" | "Fe500" | "Fe550";

export const STEEL_GRADES: Record<SteelGrade, { fy: number; deformed: boolean }> = {
  Fe250: { fy: 250, deformed: false },
  Fe415: { fy: 415, deformed: true },
  Fe500: { fy: 500, deformed: true },
  Fe550: { fy: 550, deformed: true },
};

/** Where the splice sits. */
export type LapZone = "flexural" | "direct" | "compression";

/** Largest bar that may be lap spliced, mm (IS 456 cl. 26.2.5.1). */
export const MAX_LAP_DIAMETER = 36;

/**
 * Development length, mm: Ld = d x 0.87 fy / (4 x bond stress).
 * Bond stress rises 60% for deformed bars and 25% for bars in compression.
 */
export function developmentLength(
  diameter: number,
  concrete: ConcreteGrade,
  steel: SteelGrade,
  compression = false,
): number {
  const { fy, deformed } = STEEL_GRADES[steel];
  const bond =
    BOND_STRESS[concrete] * (deformed ? 1.6 : 1) * (compression ? 1.25 : 1);
  return (diameter * 0.87 * fy) / (4 * bond);
}

export interface LapResult {
  /** Development length for the zone, mm */
  ld: number;
  /** Required lap length, mm */
  lap: number;
  /** Lap as a multiple of bar diameter */
  multiple: number;
  /** Code minimum lap, mm */
  minimum: number;
  governedBy: "development" | "minimum";
  /** False above 36 mm, where laps are not permitted */
  lapPermitted: boolean;
}

export function lapLength(
  diameter: number,
  concrete: ConcreteGrade,
  steel: SteelGrade,
  zone: LapZone,
): LapResult | null {
  if (!isPos(diameter)) return null;

  const compression = zone === "compression";
  const ld = developmentLength(diameter, concrete, steel, compression);
  const required = zone === "direct" ? 2 * ld : ld;
  const minimum = (compression ? 24 : 30) * diameter;
  const lap = Math.max(required, minimum);

  return {
    ld,
    lap,
    multiple: lap / diameter,
    minimum,
    governedBy: required >= minimum ? "development" : "minimum",
    lapPermitted: diameter <= MAX_LAP_DIAMETER,
  };
}

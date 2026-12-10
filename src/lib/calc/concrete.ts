/**
 * Nominal-mix concrete quantities, batched by volume.
 * Proportions are cement : sand : coarse aggregate (IS 456 nominal mixes).
 */
import { isNonNeg, isPos } from "./guards";

export type MixGrade = "M15" | "M20" | "M25";

export interface MixProportion {
  cement: number;
  sand: number;
  aggregate: number;
}

export const MIX_PROPORTIONS: Record<MixGrade, MixProportion> = {
  M15: { cement: 1, sand: 2, aggregate: 4 },
  M20: { cement: 1, sand: 1.5, aggregate: 3 },
  M25: { cement: 1, sand: 1, aggregate: 2 },
};

/** Loose bulk density of cement, kg/m³. */
export const CEMENT_BULK_DENSITY = 1440;

/** Dry (loose) material volume needed per unit of compacted wet concrete. */
export const CONCRETE_DRY_FACTOR = 1.54;

export interface MixInput {
  /** m */
  length: number;
  /** m */
  width: number;
  /** m */
  thickness: number;
  grade: MixGrade;
  /** % added to the placed volume */
  wastagePct: number;
  /** kg per cement bag */
  bagKg: number;
  dryFactor?: number;
}

export interface MixResult {
  /** Placed volume, m³ */
  wetVolume: number;
  /** Placed volume plus wastage, m³ */
  orderVolume: number;
  /** Loose material volume, m³ */
  dryVolume: number;
  cementVolume: number;
  cementKg: number;
  cementBags: number;
  /** Bags rounded up to a whole bag */
  cementBagsWhole: number;
  sandVolume: number;
  aggregateVolume: number;
}

export function mixEstimate(input: MixInput): MixResult | null {
  const { length, width, thickness, grade, wastagePct, bagKg } = input;
  if (!isPos(length, width, thickness, bagKg) || !isNonNeg(wastagePct)) {
    return null;
  }

  const mix = MIX_PROPORTIONS[grade];
  const parts = mix.cement + mix.sand + mix.aggregate;

  const wetVolume = length * width * thickness;
  const orderVolume = wetVolume * (1 + wastagePct / 100);
  const dryVolume = orderVolume * (input.dryFactor ?? CONCRETE_DRY_FACTOR);

  const cementVolume = (dryVolume * mix.cement) / parts;
  const cementKg = cementVolume * CEMENT_BULK_DENSITY;
  const cementBags = cementKg / bagKg;

  return {
    wetVolume,
    orderVolume,
    dryVolume,
    cementVolume,
    cementKg,
    cementBags,
    cementBagsWhole: Math.ceil(cementBags - 1e-9),
    sandVolume: (dryVolume * mix.sand) / parts,
    aggregateVolume: (dryVolume * mix.aggregate) / parts,
  };
}

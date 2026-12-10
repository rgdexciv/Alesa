/** Masonry unit counts and jointing mortar for a single-leaf wall. */
import { CEMENT_BULK_DENSITY } from "./concrete";
import { isNonNeg, isPos } from "./guards";

/** Dry (loose) volume of mortar materials per unit of wet mortar. */
export const MORTAR_DRY_FACTOR = 1.33;

export interface MasonryInput {
  /** m */
  wallLength: number;
  /** m */
  wallHeight: number;
  /** Total area of openings, m² */
  openingsArea: number;
  /** Actual unit length, mm */
  unitLength: number;
  /** Actual unit height, mm */
  unitHeight: number;
  /** Unit thickness = wall thickness, mm */
  unitThickness: number;
  /** Mortar joint, mm */
  joint: number;
  /** % added to units and mortar */
  wastagePct: number;
  /** Sand parts per one part cement (4 means 1:4) */
  mortarSandParts: number;
  /** kg per cement bag */
  bagKg: number;
}

export interface MasonryResult {
  netArea: number;
  unitsPerM2: number;
  /** Exact unit count before wastage */
  units: number;
  /** Units to order, wastage included, rounded up */
  unitsToOrder: number;
  /** Wet mortar in the joints before wastage, m³ */
  mortarWetVolume: number;
  /** Loose mortar materials, wastage included, m³ */
  mortarDryVolume: number;
  cementKg: number;
  cementBags: number;
  cementBagsWhole: number;
  sandVolume: number;
}

export function masonryEstimate(input: MasonryInput): MasonryResult | null {
  const {
    wallLength,
    wallHeight,
    openingsArea,
    unitLength,
    unitHeight,
    unitThickness,
    joint,
    wastagePct,
    mortarSandParts,
    bagKg,
  } = input;

  if (
    !isPos(wallLength, wallHeight, unitLength, unitHeight, unitThickness, mortarSandParts, bagKg) ||
    !isNonNeg(openingsArea, joint, wastagePct)
  ) {
    return null;
  }

  const netArea = wallLength * wallHeight - openingsArea;
  if (netArea <= 0) return null;

  const l = unitLength / 1000;
  const h = unitHeight / 1000;
  const t = unitThickness / 1000;
  const j = joint / 1000;
  const waste = 1 + wastagePct / 100;

  const unitsPerM2 = 1 / ((l + j) * (h + j));
  const units = netArea * unitsPerM2;

  // Joint volume: the wall volume left over once the units are taken out.
  const mortarWetVolume = Math.max(0, netArea * t - units * l * h * t);
  const mortarDryVolume = mortarWetVolume * MORTAR_DRY_FACTOR * waste;

  const cementKg = (mortarDryVolume / (1 + mortarSandParts)) * CEMENT_BULK_DENSITY;
  const cementBags = cementKg / bagKg;

  return {
    netArea,
    unitsPerM2,
    units,
    unitsToOrder: Math.ceil(units * waste - 1e-9),
    mortarWetVolume,
    mortarDryVolume,
    cementKg,
    cementBags,
    cementBagsWhole: Math.ceil(cementBags - 1e-9),
    sandVolume: (mortarDryVolume * mortarSandParts) / (1 + mortarSandParts),
  };
}

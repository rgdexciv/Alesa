/**
 * Concrete quantities by class of mixture, as estimated in the Philippines.
 * Quantities per cubic metre follow Fajardo, Simplified Construction Estimate,
 * Table 1-2 (Concrete Proportion): cement in bags, sand 0.50 m³, gravel 1.00 m³.
 */
import { isNonNeg, isPos } from "./guards";

export type ConcreteClass = "AA" | "A" | "B" | "C";
export type BagKg = 40 | 50;

export interface ConcreteClassSpec {
  /** Cement : sand : gravel by volume */
  ratio: string;
  /** Cement bags per m³ of concrete, by bag weight */
  bags: Record<BagKg, number>;
  use: string;
}

export const CONCRETE_CLASSES: Record<ConcreteClass, ConcreteClassSpec> = {
  AA: { ratio: "1:1.5:3", bags: { 40: 12.0, 50: 9.5 }, use: "Heavily loaded members" },
  A: { ratio: "1:2:4", bags: { 40: 9.0, 50: 7.0 }, use: "Beams, slabs, columns, footings" },
  B: { ratio: "1:2.5:5", bags: { 40: 7.5, 50: 6.0 }, use: "Slab on fill, non-bearing walls" },
  C: { ratio: "1:3:6", bags: { 40: 6.0, 50: 5.0 }, use: "Lean concrete, plant boxes" },
};

/** Sand per m³ of concrete, m³. The same for every class. */
export const SAND_PER_M3 = 0.5;
/** Gravel per m³ of concrete, m³. The same for every class. */
export const GRAVEL_PER_M3 = 1.0;

export interface MixInput {
  /** m */
  length: number;
  /** m */
  width: number;
  /** m */
  thickness: number;
  /** Identical members */
  count: number;
  concreteClass: ConcreteClass;
  /** % added to the placed volume */
  wastagePct: number;
  bagKg: BagKg;
}

export interface MixResult {
  /** Placed volume, m³ */
  volume: number;
  /** Placed volume plus wastage, m³ */
  orderVolume: number;
  cementBags: number;
  /** Bags rounded up to a whole bag */
  cementBagsWhole: number;
  sandVolume: number;
  gravelVolume: number;
}

export function mixEstimate(input: MixInput): MixResult | null {
  const { length, width, thickness, count, concreteClass, wastagePct, bagKg } = input;
  if (!isPos(length, width, thickness, count) || !isNonNeg(wastagePct)) return null;

  const volume = length * width * thickness * count;
  const orderVolume = volume * (1 + wastagePct / 100);
  const cementBags = orderVolume * CONCRETE_CLASSES[concreteClass].bags[bagKg];

  return {
    volume,
    orderVolume,
    cementBags,
    cementBagsWhole: Math.ceil(cementBags - 1e-9),
    sandVolume: orderVolume * SAND_PER_M3,
    gravelVolume: orderVolume * GRAVEL_PER_M3,
  };
}

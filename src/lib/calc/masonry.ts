/**
 * Concrete hollow block (CHB) walls and cement plaster, as estimated in the
 * Philippines. Factors follow Fajardo, Simplified Construction Estimate:
 * mortar classes (Table 2-1), mortar and cell filler per square metre of CHB
 * (Table 2-2), plaster by thickness, and CHB reinforcement lengths (Table 3-5).
 */
import type { BagKg } from "./concrete";
import { isNonNeg, isPos } from "./guards";
import { barUnitWeight } from "./rebar";

/** 40 x 20 cm face blocks laid with 10 mm joints. */
export const CHB_PER_M2 = 12.5;

export type MortarClass = "A" | "B" | "C" | "D";

/** Cement bags per m³ of mortar; sand is 1.0 m³ per m³ for every class. */
export const MORTAR_CLASSES: Record<MortarClass, { ratio: string; bags: Record<BagKg, number> }> = {
  A: { ratio: "1:2", bags: { 40: 18.0, 50: 14.5 } },
  B: { ratio: "1:3", bags: { 40: 12.0, 50: 9.5 } },
  C: { ratio: "1:4", bags: { 40: 9.0, 50: 7.0 } },
  D: { ratio: "1:5", bags: { 40: 7.5, 50: 6.0 } },
};

export type ChbThickness = "100" | "150" | "200";

/** Mortar for laying plus filler for the cells, m³ per m² of wall. */
export const CHB_MORTAR_PER_M2: Record<ChbThickness, number> = {
  "100": 0.0435,
  "150": 0.0844,
  "200": 0.125,
};

export type VerticalSpacing = "40" | "60" | "80";
export type HorizontalLayers = "2" | "3" | "4";

/** Vertical bar length per m² of wall, m, by bar spacing in cm. Laps and hooks included. */
export const CHB_VERTICAL_BAR: Record<VerticalSpacing, number> = { "40": 2.93, "60": 2.13, "80": 1.6 };
/** Horizontal bar length per m² of wall, m, by number of block layers between bars. */
export const CHB_HORIZONTAL_BAR: Record<HorizontalLayers, number> = { "2": 3.3, "3": 2.15, "4": 1.72 };

export interface PlasterResult {
  /** m² */
  area: number;
  /** Mortar volume, m³ */
  volume: number;
  cementBags: number;
  /** m³ */
  sand: number;
}

/** Cement plaster: mortar volume is area x thickness. `thickness` in mm. */
export function plasterEstimate(
  area: number,
  thickness: number,
  mortarClass: MortarClass,
  bagKg: BagKg,
  wastagePct = 0,
): PlasterResult | null {
  if (!isPos(area, thickness) || !isNonNeg(wastagePct)) return null;
  const volume = area * (thickness / 1000) * (1 + wastagePct / 100);
  return {
    area,
    volume,
    cementBags: volume * MORTAR_CLASSES[mortarClass].bags[bagKg],
    sand: volume,
  };
}

export interface ChbInput {
  /** m */
  wallLength: number;
  /** m */
  wallHeight: number;
  /** Total area of openings, m² */
  openingsArea: number;
  thickness: ChbThickness;
  mortarClass: MortarClass;
  /** Faces to plaster: 0, 1 or 2 */
  plasterSides: number;
  /** mm */
  plasterThickness: number;
  plasterClass: MortarClass;
  verticalSpacing: VerticalSpacing;
  horizontalLayers: HorizontalLayers;
  /** mm */
  barDiameter: number;
  /** Commercial bar length, m */
  barLength: number;
  /** % added to blocks, mortar and plaster */
  wastagePct: number;
  bagKg: BagKg;
}

export interface ChbResult {
  netArea: number;
  /** Blocks before wastage */
  blocks: number;
  /** Blocks to order, wastage included, rounded up */
  blocksToOrder: number;
  /** Laying mortar and cell filler */
  layingCementBags: number;
  layingSand: number;
  plasterCementBags: number;
  plasterSand: number;
  cementBags: number;
  cementBagsWhole: number;
  sand: number;
  verticalBarLength: number;
  horizontalBarLength: number;
  barLengthTotal: number;
  barKg: number;
  /** Commercial bars to buy, rounded up */
  barPieces: number;
}

export function chbEstimate(input: ChbInput): ChbResult | null {
  const { wallLength, wallHeight, openingsArea, wastagePct, bagKg, barDiameter, barLength } = input;
  if (
    !isPos(wallLength, wallHeight, barDiameter, barLength) ||
    !isNonNeg(openingsArea, wastagePct, input.plasterSides)
  ) {
    return null;
  }

  const netArea = wallLength * wallHeight - openingsArea;
  if (netArea <= 0) return null;
  const waste = 1 + wastagePct / 100;

  const blocks = netArea * CHB_PER_M2;
  const layingVolume = netArea * CHB_MORTAR_PER_M2[input.thickness] * waste;
  const layingCementBags = layingVolume * MORTAR_CLASSES[input.mortarClass].bags[bagKg];

  const plaster =
    input.plasterSides > 0
      ? plasterEstimate(
          netArea * input.plasterSides,
          input.plasterThickness,
          input.plasterClass,
          bagKg,
          wastagePct,
        )
      : null;
  if (input.plasterSides > 0 && !plaster) return null;

  const verticalBarLength = netArea * CHB_VERTICAL_BAR[input.verticalSpacing];
  const horizontalBarLength = netArea * CHB_HORIZONTAL_BAR[input.horizontalLayers];
  const barLengthTotal = verticalBarLength + horizontalBarLength;
  const cementBags = layingCementBags + (plaster?.cementBags ?? 0);

  return {
    netArea,
    blocks,
    blocksToOrder: Math.ceil(blocks * waste - 1e-9),
    layingCementBags,
    layingSand: layingVolume,
    plasterCementBags: plaster?.cementBags ?? 0,
    plasterSand: plaster?.sand ?? 0,
    cementBags,
    cementBagsWhole: Math.ceil(cementBags - 1e-9),
    sand: layingVolume + (plaster?.sand ?? 0),
    verticalBarLength,
    horizontalBarLength,
    barLengthTotal,
    barKg: barLengthTotal * barUnitWeight(barDiameter),
    barPieces: Math.ceil(barLengthTotal / barLength - 1e-9),
  };
}

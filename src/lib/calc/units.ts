/** Unit conversions for site work, and lumber measure in board feet. */
import { isNum, isPos } from "./guards";

export type UnitGroupId = "pressure" | "length" | "area" | "volume" | "weight";

export interface Unit {
  id: string;
  /** Name shown on the field */
  label: string;
  /** Symbol as written after a figure */
  symbol: string;
  /** Size of one of this unit in the base unit of its group */
  factor: number;
}

export interface UnitGroup {
  id: UnitGroupId;
  title: string;
  units: readonly Unit[];
}

/** Standard gravity, m/s². Ties kilograms-force to newtons. */
const STANDARD_GRAVITY = 9.80665;

/** Base units: MPa, m, m², m³ and kg (kilogram-force for the force units). */
export const UNIT_GROUPS: readonly UnitGroup[] = [
  {
    id: "pressure",
    title: "Concrete strength and pressure",
    units: [
      { id: "psi", label: "psi", symbol: "psi", factor: 0.006894757 },
      { id: "mpa", label: "MPa", symbol: "MPa", factor: 1 },
      { id: "kpa", label: "kPa", symbol: "kPa", factor: 0.001 },
      { id: "ksi", label: "ksi", symbol: "ksi", factor: 6.894757 },
      { id: "kgcm2", label: "kg/cm²", symbol: "kg/cm²", factor: 0.0980665 },
    ],
  },
  {
    id: "length",
    title: "Length",
    units: [
      { id: "m", label: "Metres", symbol: "m", factor: 1 },
      { id: "ft", label: "Feet", symbol: "ft", factor: 0.3048 },
      { id: "in", label: "Inches", symbol: "in", factor: 0.0254 },
      { id: "mm", label: "Millimetres", symbol: "mm", factor: 0.001 },
    ],
  },
  {
    id: "area",
    title: "Area",
    units: [
      { id: "m2", label: "Square metres", symbol: "m²", factor: 1 },
      { id: "ft2", label: "Square feet", symbol: "ft²", factor: 0.09290304 },
      { id: "ha", label: "Hectares", symbol: "ha", factor: 10000 },
    ],
  },
  {
    id: "volume",
    title: "Volume",
    units: [
      { id: "m3", label: "Cubic metres", symbol: "m³", factor: 1 },
      { id: "ft3", label: "Cubic feet", symbol: "ft³", factor: 0.028316846592 },
      { id: "l", label: "Litres", symbol: "L", factor: 0.001 },
      { id: "gal", label: "US gallons", symbol: "gal", factor: 0.003785411784 },
    ],
  },
  {
    id: "weight",
    title: "Weight and force",
    units: [
      { id: "kg", label: "Kilograms", symbol: "kg", factor: 1 },
      { id: "lb", label: "Pounds", symbol: "lb", factor: 0.45359237 },
      // 1 kN = 101.9716 kgf
      { id: "kn", label: "Kilonewtons", symbol: "kN", factor: 1000 / STANDARD_GRAVITY },
      { id: "t", label: "Tonnes", symbol: "t", factor: 1000 },
    ],
  },
];

function unitsOf(group: UnitGroupId): readonly Unit[] {
  return UNIT_GROUPS.find((entry) => entry.id === group)?.units ?? [];
}

/** `value` in unit `from`, expressed in unit `to` of the same group. */
export function convert(
  group: UnitGroupId,
  value: number,
  from: string,
  to: string,
): number | null {
  const units = unitsOf(group);
  const source = units.find((unit) => unit.id === from);
  const target = units.find((unit) => unit.id === to);
  if (!source || !target || !isNum(value)) return null;
  return (value * source.factor) / target.factor;
}

/** `value` in unit `from`, expressed in every unit of the group, keyed by unit id. */
export function convertAll(
  group: UnitGroupId,
  value: number,
  from: string,
): Record<string, number> | null {
  const units = unitsOf(group);
  const source = units.find((unit) => unit.id === from);
  if (!source || !isNum(value)) return null;
  const base = value * source.factor;
  return Object.fromEntries(units.map((unit) => [unit.id, base / unit.factor]));
}

/** Concrete strengths commonly specified in the Philippines, psi. */
export const CONCRETE_STRENGTHS_PSI = [2000, 2500, 3000, 3500, 4000, 5000, 6000] as const;

/** One board foot is 1 in × 12 in × 1 ft, or 144 cubic inches, in m³. */
export const BOARD_FOOT_M3 = 0.002359737;

const INCH_MM = 25.4;
const FOOT_M = 0.3048;

export interface LumberLine {
  /** Nominal thickness, in */
  thickness: number;
  /** Nominal width, in */
  width: number;
  /** Length of one piece, ft */
  length: number;
  pieces: number;
}

/** Board feet = thickness × width × length / 12 × pieces. */
export function boardFeet(line: LumberLine): number | null {
  const { thickness, width, length, pieces } = line;
  if (!isPos(thickness, width, length, pieces)) return null;
  return ((thickness * width * length) / 12) * pieces;
}

export interface LumberTally {
  /** Board feet of each line; null for a line that is incomplete */
  lines: (number | null)[];
  pieces: number;
  boardFeet: number;
  /** m³ */
  volume: number;
  /** Total at the price per board foot; null without a price */
  cost: number | null;
}

/** Totals the complete lines. Null when no line is complete. */
export function lumberTally(
  lines: LumberLine[],
  pricePerBoardFoot: number | null = null,
): LumberTally | null {
  const each = lines.map(boardFeet);
  let total = 0;
  let pieces = 0;
  each.forEach((value, index) => {
    if (value == null) return;
    total += value;
    pieces += lines[index].pieces;
  });
  if (!(total > 0)) return null;

  const priced = pricePerBoardFoot != null && isNum(pricePerBoardFoot) && pricePerBoardFoot >= 0;
  return {
    lines: each,
    pieces,
    boardFeet: total,
    volume: total * BOARD_FOOT_M3,
    cost: priced ? total * pricePerBoardFoot : null,
  };
}

/** Lengths lumber is commonly stocked in, ft. */
export const LUMBER_LENGTHS_FT = [6, 8, 10, 12, 14, 16] as const;

/** Nominal sections as thickness × width, in. */
export const NOMINAL_SIZES: readonly (readonly [number, number])[] = [
  [1, 2],
  [1, 3],
  [1, 4],
  [1, 6],
  [1, 8],
  [1, 10],
  [1, 12],
  [2, 2],
  [2, 3],
  [2, 4],
  [2, 6],
  [2, 8],
  [2, 10],
  [2, 12],
  [3, 3],
  [3, 4],
  [4, 4],
  [4, 6],
];

export interface LumberSize {
  /** Nominal thickness, in */
  thickness: number;
  /** Nominal width, in */
  width: number;
  /** Nominal thickness converted to whole mm */
  metricThickness: number;
  /** Nominal width converted to whole mm */
  metricWidth: number;
  /** Board feet in one piece of the given length */
  boardFeetPerPiece: number;
  /** Board feet in one metre of length */
  boardFeetPerMetre: number;
}

/** Nominal inches as whole millimetres: 2 in reads 51 mm. */
export function nominalToMm(inches: number): number {
  return Math.round(inches * INCH_MM);
}

export function lumberSize(
  thickness: number,
  width: number,
  lengthFt: number,
): LumberSize | null {
  if (!isPos(thickness, width, lengthFt)) return null;
  const perFoot = (thickness * width) / 12;
  return {
    thickness,
    width,
    metricThickness: nominalToMm(thickness),
    metricWidth: nominalToMm(width),
    boardFeetPerPiece: perFoot * lengthFt,
    boardFeetPerMetre: perFoot / FOOT_M,
  };
}

/** Standard plywood sheet, 4 × 8 ft, in metres, with the rounded size used in estimates. */
export const PLYWOOD_SHEET = {
  widthFt: 4,
  lengthFt: 8,
  width: 1.22,
  length: 2.44,
  estimateWidth: 1.2,
  estimateLength: 2.4,
} as const;

/** Plywood thicknesses and the metric size each is sold as. */
export const PLYWOOD_THICKNESSES = [
  { inches: "1/4", mm: 6 },
  { inches: "3/8", mm: 9 },
  { inches: "1/2", mm: 12 },
  { inches: "3/4", mm: 18 },
] as const;

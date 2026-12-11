/**
 * Take-offs for formworks, cement plaster, tiles, paint, roofing sheets and tie
 * wire, as estimated in the Philippines. Formwork, plaster, corrugated roofing
 * and tie wire factors follow Fajardo, Simplified Construction Estimate. Tile
 * adhesive, grout, paint and long-span figures are typical product values that
 * vary by brand, so the screens leave them editable.
 */
import type { BagKg } from "./concrete";
import { isNonNeg, isPos } from "./guards";
import { plasterEstimate, type MortarClass } from "./masonry";

/** Tolerance for whole counts, so 0.6 / 0.2 gives 3 and not 2.9999999999999996. */
const EPS = 1e-9;
// Adding 0 turns the -0 that Math.ceil gives for an empty quantity into 0.
const roundUp = (value: number): number => Math.ceil(value - EPS) + 0;
const roundDown = (value: number): number => Math.floor(value + EPS);

/* Formworks */

export type FormMember = "column" | "beam" | "slab";
/** Plywood thickness, mm: 6 mm is 1/4 in, 12 mm is 1/2 in. */
export type PlywoodThickness = "6" | "12";
/** Frame lumber section, inches. */
export type FrameSize = "2x2" | "2x3";

/** Area of one 1.20 x 2.40 m (4 ft x 8 ft) plywood sheet, m². Fajardo divides the form area by 2.88. */
export const PLYWOOD_SHEET_AREA = 2.88;
/** Added to the perimeter of a column for the laps of the form, m. Fajardo: P = 2(a + b) + 0.20. */
export const COLUMN_FORM_LAP = 0.2;
/** Added to the two sides and bottom of a beam for the laps of the form, m. Fajardo: P = 2d + b + 0.10. */
export const BEAM_FORM_LAP = 0.1;

/**
 * Frame lumber per plywood sheet, board feet, by plywood thickness and frame size.
 * Fajardo, Simplified Construction Estimate, quantity of lumber for column and beam forms.
 */
export const FORM_FRAME_BDFT: Record<
  Exclude<FormMember, "slab">,
  Record<PlywoodThickness, Record<FrameSize, number>>
> = {
  column: {
    "6": { "2x2": 29.67, "2x3": 44.5 },
    "12": { "2x2": 20.33, "2x3": 30.5 },
  },
  beam: {
    "6": { "2x2": 25.06, "2x3": 37.6 },
    "12": { "2x2": 18.66, "2x3": 28.0 },
  },
};

interface FormworkCommon {
  /** Identical members */
  count: number;
  plywood: PlywoodThickness;
  frame: FrameSize;
  /** % added to plywood and lumber */
  wastagePct: number;
}

/** All dimensions in metres. */
export type FormworkInput = FormworkCommon &
  (
    | { member: "column"; sideA: number; sideB: number; height: number }
    | { member: "beam"; width: number; depth: number; length: number }
    | { member: "slab"; length: number; width: number }
  );

export interface FormworkResult {
  /** Contact area of one member, m² */
  areaPerMember: number;
  /** Contact area of all members, before wastage, m² */
  area: number;
  /** Plywood sheets, wastage included, not rounded */
  sheets: number;
  /** Sheets to buy, rounded up */
  sheetsWhole: number;
  /** Frame lumber, board feet. Null for a slab: joists are estimated separately. */
  lumberBdFt: number | null;
}

export function formworkEstimate(input: FormworkInput): FormworkResult | null {
  if (!isPos(input.count) || !isNonNeg(input.wastagePct)) return null;

  let areaPerMember: number;
  if (input.member === "column") {
    if (!isPos(input.sideA, input.sideB, input.height)) return null;
    areaPerMember = (2 * (input.sideA + input.sideB) + COLUMN_FORM_LAP) * input.height;
  } else if (input.member === "beam") {
    if (!isPos(input.width, input.depth, input.length)) return null;
    areaPerMember = (input.width + 2 * input.depth + BEAM_FORM_LAP) * input.length;
  } else {
    if (!isPos(input.length, input.width)) return null;
    areaPerMember = input.length * input.width;
  }

  const area = areaPerMember * input.count;
  const sheets = (area * (1 + input.wastagePct / 100)) / PLYWOOD_SHEET_AREA;

  return {
    areaPerMember,
    area,
    sheets,
    sheetsWhole: roundUp(sheets),
    lumberBdFt:
      input.member === "slab"
        ? null
        : sheets * FORM_FRAME_BDFT[input.member][input.plywood][input.frame],
  };
}

/* Cement plaster */

export interface PlasterWallInput {
  /** m */
  length: number;
  /** m */
  height: number;
  /** Total area of openings on one face, m² */
  openingsArea: number;
  /** Faces plastered: 1 or 2 */
  faces: number;
  /** mm */
  thickness: number;
  mortarClass: MortarClass;
  bagKg: BagKg;
  /** % added to the mortar volume */
  wastagePct: number;
}

export interface PlasterWallResult {
  /** Plastered area, all faces, openings deducted, m² */
  area: number;
  /** Mortar volume, wastage included, m³ */
  volume: number;
  cementBags: number;
  /** Bags rounded up to a whole bag */
  cementBagsWhole: number;
  /** m³ */
  sand: number;
}

/** Plaster on a wall, by `plasterEstimate` in masonry.ts (Fajardo mortar classes). */
export function plasterWallEstimate(input: PlasterWallInput): PlasterWallResult | null {
  const { length, height, openingsArea, faces } = input;
  if (!isPos(length, height, faces) || !isNonNeg(openingsArea)) return null;

  const netArea = length * height - openingsArea;
  if (netArea <= 0) return null;

  const plaster = plasterEstimate(
    netArea * faces,
    input.thickness,
    input.mortarClass,
    input.bagKg,
    input.wastagePct,
  );
  if (!plaster) return null;

  return {
    area: plaster.area,
    volume: plaster.volume,
    cementBags: plaster.cementBags,
    cementBagsWhole: roundUp(plaster.cementBags),
    sand: plaster.sand,
  };
}

/* Tile work */

/** Nominal tile sizes sold in the Philippines, sides in mm. Keys are the sizes in cm. */
export const TILE_SIZES = {
  "20x20": { length: 200, width: 200 },
  "30x30": { length: 300, width: 300 },
  "40x40": { length: 400, width: 400 },
  "60x60": { length: 600, width: 600 },
  "30x60": { length: 300, width: 600 },
  "60x120": { length: 600, width: 1200 },
} as const;

export type TileSize = keyof typeof TILE_SIZES;

/** Weight of the usual bag of cement-based tile adhesive, kg. Coverage is printed on the bag. */
export const ADHESIVE_BAG_KG = 25;
/**
 * Grout allowed per litre of joint, kg. Mixed cement grout weighs about 2.0 kg per
 * litre on makers' data sheets, and Sika's consumption formula works out to about
 * 1.4 kg of powder per litre, so 1.7 leaves a margin.
 */
export const GROUT_DENSITY = 1.7;

export interface TileInput {
  /** Floor or wall length, m */
  length: number;
  /** Floor or wall width, m */
  width: number;
  /** Tile side, mm */
  tileLength: number;
  /** Tile side, mm */
  tileWidth: number;
  /** % added to the tile count */
  wastagePct: number;
  piecesPerBox: number;
  /** mm */
  jointWidth: number;
  /** Tile thickness, taken as the depth of the joint, mm */
  tileThickness: number;
  /** Area laid with one 25 kg bag of adhesive, m² */
  adhesiveCoverage: number;
}

export interface TileResult {
  /** m² */
  area: number;
  tilesPerM2: number;
  /** Tiles with wastage, not rounded */
  tiles: number;
  /** Tiles to buy, rounded up */
  tilesWhole: number;
  boxes: number;
  /** 25 kg bags, not rounded */
  adhesiveBags: number;
  adhesiveBagsWhole: number;
  /** kg per m² of tiled area */
  groutPerM2: number;
  groutKg: number;
}

export function tileEstimate(input: TileInput): TileResult | null {
  const { length, width, tileLength, tileWidth, piecesPerBox, jointWidth, tileThickness } = input;
  if (
    !isPos(length, width, tileLength, tileWidth, piecesPerBox, tileThickness, input.adhesiveCoverage) ||
    !isNonNeg(input.wastagePct, jointWidth)
  ) {
    return null;
  }

  const area = length * width;
  const tilesPerM2 = 1e6 / (tileLength * tileWidth);
  const tiles = area * tilesPerM2 * (1 + input.wastagePct / 100);
  const tilesWhole = roundUp(tiles);
  const adhesiveBags = area / input.adhesiveCoverage;

  // Joint length per m² is (L + W) / (L x W) in mm per mm², which is km per m².
  // Times the joint section in mm² that is litres per m², so no unit factor is left.
  const groutPerM2 =
    ((tileLength + tileWidth) / (tileLength * tileWidth)) * jointWidth * tileThickness * GROUT_DENSITY;

  return {
    area,
    tilesPerM2,
    tiles,
    tilesWhole,
    boxes: roundUp(tilesWhole / piecesPerBox),
    adhesiveBags,
    adhesiveBagsWhole: roundUp(adhesiveBags),
    groutPerM2,
    groutKg: area * groutPerM2,
  };
}

/* Painting */

/** A paint "gallon" in the Philippines is a 4-litre can; a pail is 16 litres, so 4 gallons. */
export const GALLONS_PER_PAIL = 4;

export interface PaintInput {
  /** m */
  length: number;
  /** m */
  height: number;
  /** Total area of openings on one surface, m² */
  openingsArea: number;
  /** Identical surfaces or sides painted */
  sides: number;
  /** Area covered by one 4-litre gallon in one coat, m² */
  coverage: number;
  primerCoats: number;
  topcoatCoats: number;
  /** % added to the paint */
  wastagePct: number;
}

export interface PaintProduct {
  /** 4-litre gallons with wastage, not rounded */
  gallons: number;
  /** Gallons to buy, rounded up */
  gallonsWhole: number;
  /** The same paint bought in 16-litre pails, rounded up */
  pails: number;
}

export interface PaintResult {
  /** Painted area, openings deducted, m² */
  area: number;
  primer: PaintProduct;
  topcoat: PaintProduct;
}

export function paintEstimate(input: PaintInput): PaintResult | null {
  const { length, height, openingsArea, sides, coverage, primerCoats, topcoatCoats } = input;
  if (
    !isPos(length, height, sides, coverage) ||
    !isNonNeg(openingsArea, primerCoats, topcoatCoats, input.wastagePct)
  ) {
    return null;
  }

  const netArea = length * height - openingsArea;
  if (netArea <= 0) return null;
  const area = netArea * sides;
  const waste = 1 + input.wastagePct / 100;

  const product = (coats: number): PaintProduct => {
    const gallons = ((area * coats) / coverage) * waste;
    return {
      gallons,
      gallonsWhole: roundUp(gallons),
      pails: roundUp(gallons / GALLONS_PER_PAIL),
    };
  };

  return { area, primer: product(primerCoats), topcoat: product(topcoatCoats) };
}

/* Roofing sheets */

export type RoofForm = "gable" | "shed";
export type RoofSheetType = "corrugated" | "longspan";

/** Slopes covered: a gable has two, a shed one. */
export const ROOF_SIDES: Record<RoofForm, number> = { gable: 2, shed: 1 };

/**
 * Effective width of a 0.80 m (32 in) corrugated GI sheet, m, with a side lap of
 * 1½ corrugations (Fajardo). With 2½ corrugations it is 0.60 m.
 */
export const CORRUGATED_EFFECTIVE_WIDTH = 0.7;
/** End lap between rows of corrugated sheets, m. Fajardo uses 0.25 to 0.30 m. */
export const CORRUGATED_END_LAP = 0.3;
/** Common commercial lengths of corrugated GI sheets, m: 6, 8, 10 and 12 ft. */
export const CORRUGATED_SHEET_LENGTHS = [1.8, 2.4, 3.0, 3.6] as const;
/**
 * Typical effective width of a rib-type long-span sheet, m. It depends on the
 * profile, so the supplier's figure governs.
 */
export const LONGSPAN_EFFECTIVE_WIDTH = 1.0;
/** Length of one ridge roll piece, m: the commercial length of plain GI sheet (8 ft). */
export const RIDGE_ROLL_LENGTH = 2.4;
/** Lap between ridge roll pieces, m. An allowance assumed by this tool, not a code value. */
export const RIDGE_ROLL_LAP = 0.25;

export interface RoofingInput {
  form: RoofForm;
  /** Length along the ridge, m */
  eaveLength: number;
  /** Length along the slope, one side, m */
  rafterLength: number;
  sheetType: RoofSheetType;
  /** Width covered by one sheet after the side lap, m */
  effectiveWidth: number;
  /** Corrugated only: length of the sheets bought, m */
  sheetLength: number;
  /** Corrugated only: lap between rows, m */
  endLap: number;
  /** m */
  purlinSpacing: number;
  /** Length of the purlin stock bought, m */
  purlinStockLength: number;
}

export interface RoofingResult {
  sides: number;
  /** Sloped area, m² */
  roofArea: number;
  sheetsPerRow: number;
  rowsPerSide: number;
  /** Length of each sheet, m. The rafter length for long-span. */
  sheetLength: number;
  sheets: number;
  purlinLinesPerSide: number;
  /** m */
  purlinLength: number;
  purlinPieces: number;
  /** m. Zero for a shed. */
  ridgeRollLength: number;
  ridgeRollPieces: number;
}

export function roofingEstimate(input: RoofingInput): RoofingResult | null {
  const { eaveLength, rafterLength, effectiveWidth, purlinSpacing, purlinStockLength } = input;
  if (!isPos(eaveLength, rafterLength, effectiveWidth, purlinSpacing, purlinStockLength)) {
    return null;
  }

  let rowsPerSide = 1;
  let sheetLength = rafterLength;
  if (input.sheetType === "corrugated") {
    if (!isPos(input.sheetLength) || !isNonNeg(input.endLap)) return null;
    if (input.sheetLength <= input.endLap) return null;
    sheetLength = input.sheetLength;
    rowsPerSide = Math.max(
      1,
      roundUp((rafterLength - input.endLap) / (sheetLength - input.endLap)),
    );
  }

  const sides = ROOF_SIDES[input.form];
  const sheetsPerRow = roundUp(eaveLength / effectiveWidth);
  const purlinLinesPerSide = roundDown(rafterLength / purlinSpacing) + 1;
  const purlinLength = purlinLinesPerSide * eaveLength * sides;
  const hasRidge = input.form === "gable";

  return {
    sides,
    roofArea: eaveLength * rafterLength * sides,
    sheetsPerRow,
    rowsPerSide,
    sheetLength,
    sheets: sheetsPerRow * rowsPerSide * sides,
    purlinLinesPerSide,
    purlinLength,
    purlinPieces: roundUp(purlinLength / purlinStockLength),
    ridgeRollLength: hasRidge ? eaveLength : 0,
    ridgeRollPieces: hasRidge ? roundUp(eaveLength / (RIDGE_ROLL_LENGTH - RIDGE_ROLL_LAP)) : 0,
  };
}

/* Tie wire */

/** Length of No. 16 GI tie wire in one kilogram, m (Fajardo: about 53 m per kg). */
export const TIE_WIRE_M_PER_KG = 53;

export interface BarMatInput {
  /** m */
  length: number;
  /** m */
  width: number;
  /** Bar spacing measured along the length, m */
  spacingAlongLength: number;
  /** Bar spacing measured along the width, m */
  spacingAlongWidth: number;
  /** Mats one above the other: 1 or 2 */
  layers: number;
  /** 1 ties every intersection, 2 every second one */
  tieEvery: number;
}

export interface BarMatResult {
  /** Bars counted along the length: the bars that run across the width */
  barsAlongLength: number;
  /** Bars counted along the width: the bars that run the length */
  barsAlongWidth: number;
  /** All layers */
  intersections: number;
  ties: number;
}

/** Ties for a mat of bars both ways, as in a slab or footing. */
export function barMatTies(input: BarMatInput): BarMatResult | null {
  const { length, width, spacingAlongLength, spacingAlongWidth, layers, tieEvery } = input;
  if (!isPos(length, width, spacingAlongLength, spacingAlongWidth, layers, tieEvery)) return null;

  const barsAlongLength = roundDown(length / spacingAlongLength) + 1;
  const barsAlongWidth = roundDown(width / spacingAlongWidth) + 1;
  const intersections = barsAlongLength * barsAlongWidth * layers;

  return {
    barsAlongLength,
    barsAlongWidth,
    intersections,
    ties: roundUp(intersections / tieEvery),
  };
}

export interface TieWireResult {
  ties: number;
  /** Total wire, m */
  wireLength: number;
  kg: number;
}

/** Weight of tie wire for a number of ties. `tieLength` in cm. */
export function tieWireEstimate(
  ties: number,
  tieLength: number,
  metresPerKg: number = TIE_WIRE_M_PER_KG,
): TieWireResult | null {
  if (!isPos(ties, tieLength, metresPerKg)) return null;
  const wireLength = (ties * tieLength) / 100;
  return { ties, wireLength, kg: wireLength / metresPerKg };
}

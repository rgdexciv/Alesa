import { describe, expect, it } from "vitest";
import {
  FORM_FRAME_BDFT,
  TILE_SIZES,
  barMatTies,
  formworkEstimate,
  paintEstimate,
  plasterWallEstimate,
  roofingEstimate,
  tieWireEstimate,
  tileEstimate,
} from "./estimate";

describe("formworks", () => {
  const form = { count: 1, plywood: "6" as const, frame: "2x2" as const, wastagePct: 0 };

  it("takes off column forms with the 0.20 m lap allowance", () => {
    // Ten 0.30 x 0.30 x 3.0 m columns: (2(0.30 + 0.30) + 0.20) x 3.0 = 4.2 m² each.
    const r = formworkEstimate({
      ...form,
      member: "column",
      sideA: 0.3,
      sideB: 0.3,
      height: 3,
      count: 10,
    })!;
    expect(r.areaPerMember).toBeCloseTo(4.2, 9);
    expect(r.area).toBeCloseTo(42, 9);
    // 42 / 2.88 = 14.5833 sheets, x 29.67 bd ft = 432.69.
    expect(r.sheets).toBeCloseTo(14.583333, 6);
    expect(r.sheetsWhole).toBe(15);
    expect(r.lumberBdFt).toBeCloseTo(432.6875, 4);
  });

  it("takes off beam forms with the 0.10 m lap allowance", () => {
    // Five 0.25 x 0.40 x 4.0 m beams: (0.25 + 2 x 0.40 + 0.10) x 4.0 = 4.6 m² each.
    const r = formworkEstimate({
      ...form,
      member: "beam",
      width: 0.25,
      depth: 0.4,
      length: 4,
      count: 5,
      plywood: "12",
      frame: "2x3",
    })!;
    expect(r.areaPerMember).toBeCloseTo(4.6, 9);
    expect(r.area).toBeCloseTo(23, 9);
    // 23 / 2.88 = 7.9861 sheets, x 28.00 bd ft = 223.61.
    expect(r.sheets).toBeCloseTo(7.986111, 6);
    expect(r.sheetsWhole).toBe(8);
    expect(r.lumberBdFt).toBeCloseTo(223.6111, 4);
  });

  it("uses the frame factor for the plywood and frame chosen", () => {
    // A 0.31 x 0.31 x 2.0 m column and a 0.34 x 0.50 x 2.0 m beam each take one sheet: 2.88 m².
    const column = { member: "column" as const, sideA: 0.31, sideB: 0.31, height: 2 };
    const beam = { member: "beam" as const, width: 0.34, depth: 0.5, length: 2 };
    const lumber = (input: Parameters<typeof formworkEstimate>[0]) =>
      formworkEstimate(input)!.lumberBdFt;

    expect(lumber({ ...form, ...column })).toBeCloseTo(29.67, 9);
    expect(lumber({ ...form, ...column, frame: "2x3" })).toBeCloseTo(44.5, 9);
    expect(lumber({ ...form, ...column, plywood: "12" })).toBeCloseTo(20.33, 9);
    expect(lumber({ ...form, ...column, plywood: "12", frame: "2x3" })).toBeCloseTo(30.5, 9);
    expect(lumber({ ...form, ...beam })).toBeCloseTo(25.06, 9);
    expect(lumber({ ...form, ...beam, frame: "2x3" })).toBeCloseTo(37.59, 9);
    expect(lumber({ ...form, ...beam, plywood: "12" })).toBeCloseTo(18.66, 9);
    expect(lumber({ ...form, ...beam, plywood: "12", frame: "2x3" })).toBeCloseTo(28, 9);
    expect(FORM_FRAME_BDFT.column["6"]["2x2"]).toBe(29.67);
  });

  it("counts plywood only for a slab", () => {
    const slab = { ...form, member: "slab" as const, length: 5, width: 4 };
    const r = formworkEstimate(slab)!;
    expect(r.area).toBe(20);
    expect(r.sheets).toBeCloseTo(6.944444, 6);
    expect(r.sheetsWhole).toBe(7);
    expect(r.lumberBdFt).toBeNull();
    // 10% wastage: 22 / 2.88 = 7.64 sheets.
    expect(formworkEstimate({ ...slab, wastagePct: 10 })!.sheetsWhole).toBe(8);
  });

  it("does not round an exact sheet up to two", () => {
    const r = formworkEstimate({ ...form, member: "slab", length: 1.2, width: 2.4 })!;
    expect(r.sheetsWhole).toBe(1);
  });

  it("rejects empty input", () => {
    const column = { ...form, member: "column" as const, sideA: 0.3, sideB: 0.3, height: 3 };
    expect(formworkEstimate({ ...column, height: 0 })).toBeNull();
    expect(formworkEstimate({ ...column, count: NaN })).toBeNull();
    expect(formworkEstimate({ ...column, wastagePct: -1 })).toBeNull();
    expect(formworkEstimate({ ...form, member: "beam", width: 0.25, depth: NaN, length: 4 })).toBeNull();
    expect(formworkEstimate({ ...form, member: "slab", length: 5, width: 0 })).toBeNull();
  });
});

describe("cement plaster on a wall", () => {
  const wall = {
    length: 6,
    height: 3,
    openingsArea: 0,
    faces: 1,
    thickness: 16,
    mortarClass: "B" as const,
    bagKg: 40 as const,
    wastagePct: 0,
  };

  it("deducts openings, doubles for two faces and adds wastage", () => {
    // (18 - 2) x 2 = 32 m²; 32 x 0.016 x 1.05 = 0.5376 m³; x 12 bags = 6.4512.
    const r = plasterWallEstimate({ ...wall, openingsArea: 2, faces: 2, wastagePct: 5 })!;
    expect(r.area).toBe(32);
    expect(r.volume).toBeCloseTo(0.5376, 9);
    expect(r.cementBags).toBeCloseTo(6.4512, 9);
    expect(r.cementBagsWhole).toBe(7);
    expect(r.sand).toBeCloseTo(0.5376, 9);
  });

  it("follows the mortar class and bag weight", () => {
    // 30 m² x 0.020 = 0.6 m³; class A in 50 kg bags is 14.5 per m³ = 8.7 bags.
    const r = plasterWallEstimate({
      ...wall,
      length: 10,
      thickness: 20,
      mortarClass: "A",
      bagKg: 50,
    })!;
    expect(r.area).toBe(30);
    expect(r.volume).toBeCloseTo(0.6, 9);
    expect(r.cementBags).toBeCloseTo(8.7, 9);
    expect(r.cementBagsWhole).toBe(9);
  });

  it("rejects openings as large as the wall and empty input", () => {
    expect(plasterWallEstimate({ ...wall, openingsArea: 18 })).toBeNull();
    expect(plasterWallEstimate({ ...wall, thickness: 0 })).toBeNull();
    expect(plasterWallEstimate({ ...wall, faces: 0 })).toBeNull();
    expect(plasterWallEstimate({ ...wall, height: NaN })).toBeNull();
  });
});

describe("tile work", () => {
  const floor = {
    length: 5,
    width: 4,
    tileLength: 600,
    tileWidth: 600,
    wastagePct: 10,
    piecesPerBox: 4,
    jointWidth: 2,
    tileThickness: 9,
    adhesiveCoverage: 4,
  };

  it("counts tiles, boxes and adhesive for 60 x 60 cm tiles", () => {
    // 20 m² / 0.36 m² = 55.56 tiles, x 1.10 = 61.11, so 62 tiles in 16 boxes of 4.
    const r = tileEstimate(floor)!;
    expect(r.area).toBe(20);
    expect(r.tilesPerM2).toBeCloseTo(2.777778, 6);
    expect(r.tiles).toBeCloseTo(61.111111, 6);
    expect(r.tilesWhole).toBe(62);
    expect(r.boxes).toBe(16);
    // 20 m² / 4 m² per bag is exactly 5 bags.
    expect(r.adhesiveBags).toBeCloseTo(5, 9);
    expect(r.adhesiveBagsWhole).toBe(5);
  });

  it("gives about 0.102 kg of grout per m² for 600 x 600, 2 mm joint, 9 mm thick", () => {
    // (600 + 600) / (600 x 600) x 2 x 9 x 1.7 = 0.102 kg/m².
    const r = tileEstimate(floor)!;
    expect(r.groutPerM2).toBeCloseTo(0.102, 9);
    expect(r.groutKg).toBeCloseTo(2.04, 9);
  });

  it("handles rectangular tiles", () => {
    // 3 x 3 m in 30 x 60 cm: 9 / 0.18 = 50 tiles, x 1.05 = 52.5.
    const wall = {
      ...floor,
      length: 3,
      width: 3,
      tileLength: TILE_SIZES["30x60"].length,
      tileWidth: TILE_SIZES["30x60"].width,
      wastagePct: 5,
      piecesPerBox: 8,
      jointWidth: 3,
      tileThickness: 8,
      adhesiveCoverage: 5,
    };
    const r = tileEstimate(wall)!;
    expect(r.tilesWhole).toBe(53);
    expect(r.boxes).toBe(7);
    // 9 / 5 = 1.8 bags.
    expect(r.adhesiveBags).toBeCloseTo(1.8, 9);
    expect(r.adhesiveBagsWhole).toBe(2);
    // (300 + 600) / (300 x 600) x 3 x 8 x 1.7 = 0.204 kg/m², x 9 m² = 1.836 kg.
    expect(r.groutPerM2).toBeCloseTo(0.204, 9);
    expect(r.groutKg).toBeCloseTo(1.836, 9);
    // With no wastage the 50 tiles stay 50.
    expect(tileEstimate({ ...wall, wastagePct: 0 })!.tilesWhole).toBe(50);
  });

  it("needs no grout for butt joints", () => {
    expect(tileEstimate({ ...floor, jointWidth: 0 })!.groutKg).toBe(0);
  });

  it("rejects empty input", () => {
    expect(tileEstimate({ ...floor, length: NaN })).toBeNull();
    expect(tileEstimate({ ...floor, tileWidth: 0 })).toBeNull();
    expect(tileEstimate({ ...floor, piecesPerBox: 0 })).toBeNull();
    expect(tileEstimate({ ...floor, adhesiveCoverage: 0 })).toBeNull();
    expect(tileEstimate({ ...floor, tileThickness: NaN })).toBeNull();
  });
});

describe("painting", () => {
  const wall = {
    length: 10,
    height: 3,
    openingsArea: 0,
    sides: 1,
    coverage: 25,
    primerCoats: 1,
    topcoatCoats: 2,
    wastagePct: 0,
  };

  it("multiplies area by coats over coverage and adds wastage", () => {
    // (30 - 4) x 2 = 52 m². Primer: 52 / 25 x 1.05 = 2.184 gal. Topcoat: 104 / 25 x 1.05 = 4.368 gal.
    const r = paintEstimate({ ...wall, openingsArea: 4, sides: 2, wastagePct: 5 })!;
    expect(r.area).toBe(52);
    expect(r.primer.gallons).toBeCloseTo(2.184, 9);
    expect(r.primer.gallonsWhole).toBe(3);
    expect(r.primer.pails).toBe(1);
    expect(r.topcoat.gallons).toBeCloseTo(4.368, 9);
    expect(r.topcoat.gallonsWhole).toBe(5);
    expect(r.topcoat.pails).toBe(2);
  });

  it("converts to 16-litre pails at 4 gallons each", () => {
    // 20 x 3 x 4 surfaces = 240 m². Primer 9.6 gal is 2.4 pails; topcoat 19.2 gal is 4.8 pails.
    const r = paintEstimate({ ...wall, length: 20, sides: 4 })!;
    expect(r.area).toBe(240);
    expect(r.primer.gallonsWhole).toBe(10);
    expect(r.primer.pails).toBe(3);
    expect(r.topcoat.gallonsWhole).toBe(20);
    expect(r.topcoat.pails).toBe(5);
  });

  it("keeps an exact gallon as one gallon", () => {
    // 25 m² at 25 m² per gallon: 1 gal of primer, 2 gal of topcoat.
    const r = paintEstimate({ ...wall, length: 5, height: 5 })!;
    expect(r.primer.gallonsWhole).toBe(1);
    expect(r.topcoat.gallonsWhole).toBe(2);
    expect(r.topcoat.pails).toBe(1);
  });

  it("allows no primer", () => {
    const r = paintEstimate({ ...wall, primerCoats: 0 })!;
    expect(r.primer).toEqual({ gallons: 0, gallonsWhole: 0, pails: 0 });
    // 30 x 2 / 25 = 2.4 gal.
    expect(r.topcoat.gallonsWhole).toBe(3);
  });

  it("rejects openings as large as the surface and empty input", () => {
    expect(paintEstimate({ ...wall, openingsArea: 30 })).toBeNull();
    expect(paintEstimate({ ...wall, coverage: 0 })).toBeNull();
    expect(paintEstimate({ ...wall, sides: 0 })).toBeNull();
    expect(paintEstimate({ ...wall, topcoatCoats: NaN })).toBeNull();
  });
});

describe("roofing sheets", () => {
  const roof = {
    form: "gable" as const,
    eaveLength: 8,
    rafterLength: 4,
    sheetType: "corrugated" as const,
    effectiveWidth: 0.7,
    sheetLength: 2.4,
    endLap: 0.3,
    purlinSpacing: 0.6,
    purlinStockLength: 6,
  };

  it("lays corrugated sheets in lapped rows on both sides of a gable", () => {
    const r = roofingEstimate(roof)!;
    expect(r.sides).toBe(2);
    expect(r.roofArea).toBe(64);
    // 8 / 0.70 = 11.43, so 12 sheets per row.
    expect(r.sheetsPerRow).toBe(12);
    // (4.0 - 0.30) / (2.4 - 0.30) = 1.76, so 2 rows.
    expect(r.rowsPerSide).toBe(2);
    expect(r.sheetLength).toBe(2.4);
    expect(r.sheets).toBe(48);
  });

  it("counts purlins and ridge roll for the gable", () => {
    const r = roofingEstimate(roof)!;
    // floor(4.0 / 0.60) + 1 = 7 lines; 7 x 8 m x 2 sides = 112 m; 112 / 6 = 18.67.
    expect(r.purlinLinesPerSide).toBe(7);
    expect(r.purlinLength).toBe(112);
    expect(r.purlinPieces).toBe(19);
    // 8 m of ridge in 2.4 m pieces lapped 0.25 m: 8 / 2.15 = 3.72.
    expect(r.ridgeRollLength).toBe(8);
    expect(r.ridgeRollPieces).toBe(4);
  });

  it("cuts long-span sheets to the rafter on a shed roof", () => {
    const r = roofingEstimate({
      ...roof,
      form: "shed",
      eaveLength: 6,
      rafterLength: 3.6,
      sheetType: "longspan",
      effectiveWidth: 1,
      // Not used for long-span.
      sheetLength: NaN,
      endLap: NaN,
    })!;
    expect(r.sides).toBe(1);
    expect(r.roofArea).toBeCloseTo(21.6, 9);
    expect(r.sheetsPerRow).toBe(6);
    expect(r.rowsPerSide).toBe(1);
    expect(r.sheetLength).toBe(3.6);
    expect(r.sheets).toBe(6);
    // 3.6 / 0.60 = 6 spaces, 7 lines; 7 x 6 m = 42 m = 7 pieces of 6 m.
    expect(r.purlinLinesPerSide).toBe(7);
    expect(r.purlinLength).toBe(42);
    expect(r.purlinPieces).toBe(7);
    expect(r.ridgeRollLength).toBe(0);
    expect(r.ridgeRollPieces).toBe(0);
  });

  it("adds a row only when the lapped sheets fall short", () => {
    const rows = (rafterLength: number) => roofingEstimate({ ...roof, rafterLength })!.rowsPerSide;
    expect(rows(0.2)).toBe(1);
    expect(rows(2.4)).toBe(1);
    expect(rows(2.5)).toBe(2);
    // Two 2.4 m sheets lapped 0.30 m cover 4.5 m; three cover 6.6 m.
    expect(rows(4.5)).toBe(2);
    expect(rows(6.6)).toBe(3);
    expect(rows(6.7)).toBe(4);
  });

  it("does not add a sheet when the eave is an exact number of widths", () => {
    // 7 / 0.7 is 10.000000000000002 in floating point.
    expect(roofingEstimate({ ...roof, eaveLength: 7 })!.sheetsPerRow).toBe(10);
  });

  it("rejects a lap as long as the sheet and empty input", () => {
    expect(roofingEstimate({ ...roof, endLap: 2.4 })).toBeNull();
    expect(roofingEstimate({ ...roof, sheetLength: NaN })).toBeNull();
    expect(roofingEstimate({ ...roof, purlinSpacing: 0 })).toBeNull();
    expect(roofingEstimate({ ...roof, eaveLength: NaN })).toBeNull();
    expect(roofingEstimate({ ...roof, effectiveWidth: 0 })).toBeNull();
  });
});

describe("tie wire", () => {
  const mat = {
    length: 6,
    width: 4,
    spacingAlongLength: 0.2,
    spacingAlongWidth: 0.2,
    layers: 1,
    tieEvery: 1,
  };

  it("counts the intersections of a bar mat", () => {
    // floor(6 / 0.20) + 1 = 31 and floor(4 / 0.20) + 1 = 21 bars: 651 intersections.
    const r = barMatTies(mat)!;
    expect(r.barsAlongLength).toBe(31);
    expect(r.barsAlongWidth).toBe(21);
    expect(r.intersections).toBe(651);
    expect(r.ties).toBe(651);
  });

  it("doubles for two layers and halves when every second intersection is tied", () => {
    const both = barMatTies({ ...mat, layers: 2, tieEvery: 2 })!;
    expect(both.intersections).toBe(1302);
    expect(both.ties).toBe(651);
    // 651 / 2 = 325.5.
    expect(barMatTies({ ...mat, tieEvery: 2 })!.ties).toBe(326);
  });

  it("takes a different spacing each way", () => {
    // floor(5 / 0.25) + 1 = 21 and floor(3 / 0.15) + 1 = 21.
    const r = barMatTies({ ...mat, length: 5, width: 3, spacingAlongLength: 0.25, spacingAlongWidth: 0.15 })!;
    expect(r.barsAlongLength).toBe(21);
    expect(r.barsAlongWidth).toBe(21);
    expect(r.intersections).toBe(441);
  });

  it("does not lose a bar to floating point", () => {
    // 0.6 / 0.2 is 2.9999999999999996; there are still 4 bars each way.
    expect(barMatTies({ ...mat, length: 0.6, width: 0.6 })!.intersections).toBe(16);
  });

  it("weighs the wire at 53 m per kg", () => {
    // 651 ties x 0.30 m = 195.3 m; 195.3 / 53 = 3.685 kg.
    const r = tieWireEstimate(651, 30)!;
    expect(r.ties).toBe(651);
    expect(r.wireLength).toBeCloseTo(195.3, 9);
    expect(r.kg).toBeCloseTo(3.684906, 6);
    // 100 ties x 0.25 m = 25 m; at 50 m per kg that is 0.5 kg.
    expect(tieWireEstimate(100, 25, 50)!.kg).toBeCloseTo(0.5, 9);
  });

  it("rejects empty input", () => {
    expect(barMatTies({ ...mat, spacingAlongWidth: 0 })).toBeNull();
    expect(barMatTies({ ...mat, length: NaN })).toBeNull();
    expect(tieWireEstimate(0, 30)).toBeNull();
    expect(tieWireEstimate(100, NaN)).toBeNull();
    expect(tieWireEstimate(100, 30, 0)).toBeNull();
  });
});

"use client";

import { ADHESIVE_BAG_KG, GROUT_DENSITY, TILE_SIZES, tileEstimate, type TileSize } from "@/lib/calc/estimate";
import { fmt, parseNum } from "@/lib/format";
import { useToolState } from "@/lib/store";
import { NumberField } from "../ui/NumberField";
import { Basis, ResultHero, Rows } from "../ui/Result";
import { SelectField } from "../ui/SelectField";
import { FieldRow, ToolShell } from "../ui/ToolShell";

const KEY = "estimate-tiles";
const DEFAULTS = {
  length: "5",
  width: "4",
  tile: "60x60" as TileSize,
  waste: "10",
  perBox: "4",
  joint: "2",
  thickness: "9",
  coverage: "4",
};

const tileLabel = (size: TileSize) => `${size.replace("x", " × ")} cm`;
const SIZES = (Object.keys(TILE_SIZES) as TileSize[]).map((value) => ({
  value,
  label: tileLabel(value),
}));

export function TileCalculator() {
  const [s, patch, reset] = useToolState(KEY, DEFAULTS);
  const tile = TILE_SIZES[s.tile];

  const r = tileEstimate({
    length: parseNum(s.length),
    width: parseNum(s.width),
    tileLength: tile.length,
    tileWidth: tile.width,
    wastagePct: parseNum(s.waste),
    piecesPerBox: parseNum(s.perBox),
    jointWidth: parseNum(s.joint),
    tileThickness: parseNum(s.thickness),
    adhesiveCoverage: parseNum(s.coverage),
  });

  return (
    <ToolShell
      title="Tile work"
      path="/estimate/tiles/"
      storeKey={KEY}
      state={s}
      onReset={reset}
      summary={
        r &&
        `${fmt(r.area)} m² in ${tileLabel(s.tile)}: ${fmt(r.tilesWhole, 0)} tiles (${fmt(r.boxes, 0)} boxes), ${fmt(r.adhesiveBagsWhole, 0)} bags adhesive, ${fmt(r.groutKg, 1)} kg grout`
      }
      hero={
        <ResultHero
          values={[
            { label: "Tiles", value: fmt(r?.tilesWhole, 0), unit: "pcs" },
            { label: "Boxes", value: fmt(r?.boxes, 0) },
            { label: "Adhesive", value: fmt(r?.adhesiveBagsWhole, 0), unit: "bags" },
          ]}
          note={r ? null : "Enter the length and width, and fill in every tile and adhesive field."}
        />
      }
    >
      <FieldRow>
        <NumberField label="Length" unit="m" value={s.length} onChange={(length) => patch({ length })} />
        <NumberField label="Width" unit="m" value={s.width} onChange={(width) => patch({ width })} />
      </FieldRow>
      <SelectField
        label="Tile size"
        value={s.tile}
        options={SIZES}
        onChange={(tile) => patch({ tile: tile as TileSize })}
      />
      <FieldRow>
        <NumberField
          integer
          label="Pieces per box"
          value={s.perBox}
          onChange={(perBox) => patch({ perBox })}
        />
        <NumberField label="Wastage" unit="%" value={s.waste} onChange={(waste) => patch({ waste })} />
      </FieldRow>
      <FieldRow>
        <NumberField
          label="Joint width"
          unit="mm"
          value={s.joint}
          onChange={(joint) => patch({ joint })}
        />
        <NumberField
          label="Tile thickness"
          unit="mm"
          value={s.thickness}
          onChange={(thickness) => patch({ thickness })}
        />
      </FieldRow>
      <NumberField
        label={`Adhesive coverage per ${ADHESIVE_BAG_KG} kg bag`}
        unit="m²"
        value={s.coverage}
        onChange={(coverage) => patch({ coverage })}
      />

      <Rows
        title="Breakdown"
        rows={[
          { label: "Area", value: fmt(r?.area), unit: "m²" },
          { label: "Tiles per m²", value: fmt(r?.tilesPerM2), unit: "pcs" },
          { label: "Grout", value: fmt(r?.groutKg), unit: "kg" },
        ]}
      />

      <Basis>
        <p>
          Tiles = <code>area ÷ tile area × (1 + wastage)</code>, rounded up. Boxes ={" "}
          <code>tiles ÷ pieces per box</code>, rounded up. Diagonal layouts and rooms with many
          cuts need more wastage.
        </p>
        <p>
          Adhesive in {ADHESIVE_BAG_KG} kg bags = <code>area ÷ coverage</code>, rounded up. Grout,
          kg = <code>area × (L + W) ÷ (L × W) × joint width × tile thickness × {GROUT_DENSITY}</code>,
          with the tile sides L and W, the joint and the thickness in mm, and {GROUT_DENSITY} kg per
          litre of grout.
        </p>
        <p>
          Adhesive coverage and the number of pieces in a box vary by brand: check the bag and the
          box. No wastage is added to adhesive or grout. Skirting, trims, waterproofing and the
          screed under the tiles are not included.
        </p>
      </Basis>
    </ToolShell>
  );
}

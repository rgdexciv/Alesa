"use client";

import type { BagKg } from "@/lib/calc/concrete";
import {
  CHB_MORTAR_PER_M2,
  MORTAR_CLASSES,
  chbEstimate,
  type ChbThickness,
  type HorizontalLayers,
  type MortarClass,
  type VerticalSpacing,
} from "@/lib/calc/masonry";
import { BAR_LENGTHS } from "@/lib/calc/rebar";
import { fmt, parseNum } from "@/lib/format";
import { useToolState } from "@/lib/store";
import { NumberField } from "../ui/NumberField";
import { Basis, ResultHero, Rows } from "../ui/Result";
import { Segmented } from "../ui/Segmented";
import { FieldRow, ToolShell } from "../ui/ToolShell";

const KEY = "concrete-chb";
const DEFAULTS = {
  wallLength: "6",
  wallHeight: "3",
  openings: "0",
  thickness: "150" as ChbThickness,
  mortarClass: "B" as MortarClass,
  plasterSides: "2" as "0" | "1" | "2",
  plasterThickness: "16",
  plasterClass: "B" as MortarClass,
  verticalSpacing: "80" as VerticalSpacing,
  horizontalLayers: "3" as HorizontalLayers,
  barDiameter: "10" as "10" | "12",
  barLength: "6",
  waste: "5",
  bag: "40" as "40" | "50",
};

const THICKNESSES: { value: ChbThickness; label: string; detail: string }[] = [
  { value: "100", label: "4 in", detail: "10 cm" },
  { value: "150", label: "6 in", detail: "15 cm" },
  { value: "200", label: "8 in", detail: "20 cm" },
];
const MORTARS = (Object.keys(MORTAR_CLASSES) as MortarClass[]).map((value) => ({
  value,
  label: value,
  detail: MORTAR_CLASSES[value].ratio,
}));
const SIDES = [
  { value: "0" as const, label: "None" },
  { value: "1" as const, label: "One face" },
  { value: "2" as const, label: "Both faces" },
];
const VERTICALS: { value: VerticalSpacing; label: string }[] = [
  { value: "40", label: "40 cm" },
  { value: "60", label: "60 cm" },
  { value: "80", label: "80 cm" },
];
const HORIZONTALS: { value: HorizontalLayers; label: string }[] = [
  { value: "2", label: "2 layers" },
  { value: "3", label: "3 layers" },
  { value: "4", label: "4 layers" },
];
const BARS = [
  { value: "10" as const, label: "10 mm" },
  { value: "12" as const, label: "12 mm" },
];
const LENGTHS = BAR_LENGTHS.map((m) => ({ value: String(m), label: `${m} m` }));
const BAGS = [
  { value: "40" as const, label: "40 kg" },
  { value: "50" as const, label: "50 kg" },
];

const group = "flex flex-col gap-3 rounded-md border-2 border-line-soft p-3";
const legend = "px-1 text-label font-bold";

export function BlockCalculator() {
  const [s, patch, reset] = useToolState(KEY, DEFAULTS);

  const r = chbEstimate({
    wallLength: parseNum(s.wallLength),
    wallHeight: parseNum(s.wallHeight),
    openingsArea: parseNum(s.openings),
    thickness: s.thickness,
    mortarClass: s.mortarClass,
    plasterSides: Number(s.plasterSides),
    plasterThickness: parseNum(s.plasterThickness),
    plasterClass: s.plasterClass,
    verticalSpacing: s.verticalSpacing,
    horizontalLayers: s.horizontalLayers,
    barDiameter: Number(s.barDiameter),
    barLength: parseNum(s.barLength),
    wastagePct: parseNum(s.waste),
    bagKg: Number(s.bag) as BagKg,
  });

  const gross = parseNum(s.wallLength) * parseNum(s.wallHeight);
  const openingsTooLarge = gross > 0 && parseNum(s.openings) >= gross;

  return (
    <ToolShell
      title="CHB wall estimator"
      path="/concrete/block/"
      storeKey={KEY}
      state={s}
      onReset={reset}
      summary={
        r &&
        `${fmt(r.netArea)} m² wall: ${fmt(r.blocksToOrder, 0)} CHB, ${r.cementBagsWhole} bags, ${fmt(r.sand)} m³ sand, ${r.barPieces} bars`
      }
      hero={
        <ResultHero
          values={[
            { label: "CHB", value: r ? fmt(r.blocksToOrder, 0) : fmt(null), unit: "pcs" },
            { label: "Cement", value: r ? String(r.cementBagsWhole) : fmt(null), unit: "bags" },
            { label: "Sand", value: fmt(r?.sand), unit: "m³" },
          ]}
          note={r ? null : "Enter the wall length and height."}
        />
      }
    >
      <fieldset className={group}>
        <legend className={legend}>Wall</legend>
        <FieldRow>
          <NumberField
            label="Length"
            unit="m"
            value={s.wallLength}
            onChange={(wallLength) => patch({ wallLength })}
          />
          <NumberField
            label="Height"
            unit="m"
            value={s.wallHeight}
            onChange={(wallHeight) => patch({ wallHeight })}
          />
        </FieldRow>
        <FieldRow>
          <NumberField
            label="Openings"
            unit="m²"
            value={s.openings}
            onChange={(openings) => patch({ openings })}
            error={openingsTooLarge ? "Larger than the wall." : null}
          />
          <NumberField label="Wastage" unit="%" value={s.waste} onChange={(waste) => patch({ waste })} />
        </FieldRow>
      </fieldset>

      <fieldset className={group}>
        <legend className={legend}>Blocks and mortar</legend>
        <Segmented
          legend="CHB thickness, 20 × 40 cm face"
          value={s.thickness}
          options={THICKNESSES}
          onChange={(thickness) => patch({ thickness })}
        />
        <Segmented
          legend="Mortar class, cement : sand"
          value={s.mortarClass}
          options={MORTARS}
          onChange={(mortarClass) => patch({ mortarClass })}
        />
        <Segmented legend="Cement bag" value={s.bag} options={BAGS} onChange={(bag) => patch({ bag })} />
      </fieldset>

      <fieldset className={group}>
        <legend className={legend}>Plaster</legend>
        <Segmented
          legend="Faces plastered"
          value={s.plasterSides}
          options={SIDES}
          onChange={(plasterSides) => patch({ plasterSides })}
        />
        {s.plasterSides !== "0" && (
          <>
            <NumberField
              label="Plaster thickness"
              unit="mm"
              value={s.plasterThickness}
              onChange={(plasterThickness) => patch({ plasterThickness })}
            />
            <Segmented
              legend="Plaster class, cement : sand"
              value={s.plasterClass}
              options={MORTARS}
              onChange={(plasterClass) => patch({ plasterClass })}
            />
          </>
        )}
      </fieldset>

      <fieldset className={group}>
        <legend className={legend}>Reinforcement</legend>
        <Segmented
          legend="Vertical bars, spacing"
          value={s.verticalSpacing}
          options={VERTICALS}
          onChange={(verticalSpacing) => patch({ verticalSpacing })}
        />
        <Segmented
          legend="Horizontal bars, every"
          value={s.horizontalLayers}
          options={HORIZONTALS}
          onChange={(horizontalLayers) => patch({ horizontalLayers })}
        />
        <Segmented
          legend="Bar diameter"
          value={s.barDiameter}
          options={BARS}
          onChange={(barDiameter) => patch({ barDiameter })}
        />
        <Segmented
          legend="Bar length bought"
          value={s.barLength}
          options={LENGTHS}
          columns={5}
          onChange={(barLength) => patch({ barLength })}
        />
      </fieldset>

      <Rows
        title="Blocks and mortar"
        rows={[
          { label: "Net wall area", value: fmt(r?.netArea), unit: "m²" },
          { label: "CHB before wastage", value: fmt(r?.blocks, 0), unit: "pcs" },
          { label: "Cement, laying and cell fill", value: fmt(r?.layingCementBags), unit: "bags" },
          { label: "Sand, laying and cell fill", value: fmt(r?.layingSand, 3), unit: "m³" },
          { label: "Cement, plaster", value: fmt(r?.plasterCementBags), unit: "bags" },
          { label: "Sand, plaster", value: fmt(r?.plasterSand, 3), unit: "m³" },
        ]}
      />
      <Rows
        title="Reinforcement"
        rows={[
          { label: "Vertical bars", value: fmt(r?.verticalBarLength, 1), unit: "m" },
          { label: "Horizontal bars", value: fmt(r?.horizontalBarLength, 1), unit: "m" },
          { label: `${s.barDiameter} mm bars, ${s.barLength} m long`, value: r ? String(r.barPieces) : fmt(null), unit: "pcs" },
          { label: "Bar weight", value: fmt(r?.barKg, 1), unit: "kg" },
        ]}
      />

      <Basis>
        <p>
          Area method (Fajardo, Simplified Construction Estimate). <code>12.5</code> blocks per
          square metre. Wastage is added to blocks, mortar and plaster.
        </p>
        <p>
          Mortar for laying plus filler for the cells, per m² of wall:{" "}
          <code>{CHB_MORTAR_PER_M2["100"]}</code> m³ for 10 cm,{" "}
          <code>{CHB_MORTAR_PER_M2["150"]}</code> for 15 cm,{" "}
          <code>{CHB_MORTAR_PER_M2["200"]}</code> for 20 cm blocks. Cement per m³ of mortar in
          40 kg bags: class A <code>18</code>, B <code>12</code>, C <code>9</code>, D{" "}
          <code>7.5</code>. Sand is 1 m³ per m³ of mortar.
        </p>
        <p>
          Plaster volume = area × thickness, with the same cement factors. Bar lengths per m² of
          wall, laps and hooks included: vertical <code>2.93</code>, <code>2.13</code>,{" "}
          <code>1.60</code> m at 40, 60, 80 cm; horizontal <code>3.30</code>, <code>2.15</code>,{" "}
          <code>1.72</code> m at every 2, 3, 4 layers.
        </p>
        <p>
          Load-bearing CHB, lintels, stiffener columns and tie wire are not included. Bar size
          and spacing must follow the plans.
        </p>
      </Basis>
    </ToolShell>
  );
}

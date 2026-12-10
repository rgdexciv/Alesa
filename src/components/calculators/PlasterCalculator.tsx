"use client";

import type { BagKg } from "@/lib/calc/concrete";
import { plasterWallEstimate } from "@/lib/calc/estimate";
import { MORTAR_CLASSES, type MortarClass } from "@/lib/calc/masonry";
import { fmt, parseNum } from "@/lib/format";
import { useToolState } from "@/lib/store";
import { NumberField } from "../ui/NumberField";
import { Basis, ResultHero, Rows } from "../ui/Result";
import { Segmented } from "../ui/Segmented";
import { FieldRow, ToolShell } from "../ui/ToolShell";

const KEY = "estimate-plaster";
const DEFAULTS = {
  length: "6",
  height: "3",
  openings: "0",
  faces: "1" as "1" | "2",
  thickness: "16",
  mortarClass: "B" as MortarClass,
  bag: "40" as "40" | "50",
  waste: "5",
};

const FACES = [
  { value: "1" as const, label: "One face" },
  { value: "2" as const, label: "Both faces" },
];
const MORTARS = (Object.keys(MORTAR_CLASSES) as MortarClass[]).map((value) => ({
  value,
  label: value,
  detail: MORTAR_CLASSES[value].ratio,
}));
const BAGS = [
  { value: "40" as const, label: "40 kg" },
  { value: "50" as const, label: "50 kg" },
];

export function PlasterCalculator() {
  const [s, patch, reset] = useToolState(KEY, DEFAULTS);
  const bagKg = Number(s.bag) as BagKg;

  const r = plasterWallEstimate({
    length: parseNum(s.length),
    height: parseNum(s.height),
    openingsArea: parseNum(s.openings),
    faces: Number(s.faces),
    thickness: parseNum(s.thickness),
    mortarClass: s.mortarClass,
    bagKg,
    wastagePct: parseNum(s.waste),
  });

  const gross = parseNum(s.length) * parseNum(s.height);
  const openingsTooLarge = gross > 0 && parseNum(s.openings) >= gross;

  return (
    <ToolShell
      title="Cement plaster"
      path="/estimate/plaster/"
      storeKey={KEY}
      state={s}
      onReset={reset}
      summary={
        r &&
        `${fmt(r.area)} m² at ${s.thickness} mm, class ${s.mortarClass}: ${r.cementBagsWhole} bags (${s.bag} kg), ${fmt(r.sand)} m³ sand`
      }
      hero={
        <ResultHero
          values={[
            { label: "Cement", value: r ? String(r.cementBagsWhole) : fmt(null), unit: "bags" },
            { label: "Sand", value: fmt(r?.sand), unit: "m³" },
            { label: "Area", value: fmt(r?.area), unit: "m²" },
          ]}
          note={r ? null : "Enter the length, height and plaster thickness."}
        />
      }
    >
      <FieldRow>
        <NumberField label="Length" unit="m" value={s.length} onChange={(length) => patch({ length })} />
        <NumberField label="Height" unit="m" value={s.height} onChange={(height) => patch({ height })} />
      </FieldRow>
      <FieldRow>
        <NumberField
          label="Openings"
          unit="m²"
          value={s.openings}
          onChange={(openings) => patch({ openings })}
          error={openingsTooLarge ? "Larger than the wall." : null}
        />
        <NumberField
          label="Thickness"
          unit="mm"
          value={s.thickness}
          onChange={(thickness) => patch({ thickness })}
        />
      </FieldRow>
      <Segmented
        legend="Faces plastered"
        value={s.faces}
        options={FACES}
        onChange={(faces) => patch({ faces })}
      />
      <Segmented
        legend="Mortar class, cement : sand"
        value={s.mortarClass}
        options={MORTARS}
        onChange={(mortarClass) => patch({ mortarClass })}
      />
      <FieldRow>
        <Segmented legend="Cement bag" value={s.bag} options={BAGS} onChange={(bag) => patch({ bag })} />
        <NumberField label="Wastage" unit="%" value={s.waste} onChange={(waste) => patch({ waste })} />
      </FieldRow>

      <Rows
        title="Breakdown"
        rows={[
          { label: "Cement, exact", value: fmt(r?.cementBags), unit: "bags" },
          { label: "Mortar volume, with wastage", value: fmt(r?.volume, 3), unit: "m³" },
          {
            label: `Cement per m³ of mortar, class ${s.mortarClass}`,
            value: fmt(MORTAR_CLASSES[s.mortarClass].bags[bagKg], 1),
            unit: "bags",
          },
        ]}
      />

      <Basis>
        <p>
          Volume method (Fajardo, Simplified Construction Estimate). Mortar volume ={" "}
          <code>area × thickness</code>. Area = <code>(length × height − openings) × faces</code>.
          Wastage is added to the volume.
        </p>
        <p>
          Cement per m³ of mortar in 40 kg bags: class A <code>18</code>, B <code>12</code>, C{" "}
          <code>9</code>, D <code>7.5</code>. In 50 kg bags: <code>14.5</code>, <code>9.5</code>,{" "}
          <code>7</code>, <code>6</code>. Sand is 1 m³ per m³ of mortar.
        </p>
        <p>
          Uneven walls take more than the nominal thickness. The returns at openings and corners,
          scratch coats, bonding agents and scaffolding are not included.
        </p>
      </Basis>
    </ToolShell>
  );
}

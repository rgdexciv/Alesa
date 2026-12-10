"use client";

import {
  CONCRETE_CLASSES,
  mixEstimate,
  type BagKg,
  type ConcreteClass,
} from "@/lib/calc/concrete";
import { fmt, parseNum } from "@/lib/format";
import { useToolState } from "@/lib/store";
import { NumberField } from "../ui/NumberField";
import { Basis, ResultHero, Rows } from "../ui/Result";
import { Segmented } from "../ui/Segmented";
import { FieldRow, ToolShell } from "../ui/ToolShell";

const KEY = "concrete-mix-ph";
const DEFAULTS = {
  length: "5",
  width: "4",
  thickness: "100",
  count: "1",
  concreteClass: "A" as ConcreteClass,
  waste: "5",
  bag: "40" as "40" | "50",
};

const CLASSES = (Object.keys(CONCRETE_CLASSES) as ConcreteClass[]).map((value) => ({
  value,
  label: value,
  detail: CONCRETE_CLASSES[value].ratio,
}));

const BAGS = [
  { value: "40" as const, label: "40 kg" },
  { value: "50" as const, label: "50 kg" },
];

export function MixCalculator() {
  const [s, patch, reset] = useToolState(KEY, DEFAULTS);
  const bagKg = Number(s.bag) as BagKg;
  const spec = CONCRETE_CLASSES[s.concreteClass];

  const r = mixEstimate({
    length: parseNum(s.length),
    width: parseNum(s.width),
    thickness: parseNum(s.thickness) / 1000,
    count: parseNum(s.count),
    concreteClass: s.concreteClass,
    wastagePct: parseNum(s.waste),
    bagKg,
  });

  return (
    <ToolShell
      title="Concrete mix estimator"
      path="/concrete/mix/"
      storeKey={KEY}
      state={s}
      onReset={reset}
      summary={
        r &&
        `Class ${s.concreteClass}: ${r.cementBagsWhole} bags (${s.bag} kg), ${fmt(r.sandVolume)} m³ sand, ${fmt(r.gravelVolume)} m³ gravel`
      }
      hero={
        <ResultHero
          values={[
            { label: "Cement", value: r ? String(r.cementBagsWhole) : fmt(null), unit: "bags" },
            { label: "Sand", value: fmt(r?.sandVolume), unit: "m³" },
            { label: "Gravel", value: fmt(r?.gravelVolume), unit: "m³" },
          ]}
          note={r ? null : "Enter length, width and thickness."}
        />
      }
    >
      <FieldRow>
        <NumberField label="Length" unit="m" value={s.length} onChange={(length) => patch({ length })} />
        <NumberField label="Width" unit="m" value={s.width} onChange={(width) => patch({ width })} />
      </FieldRow>
      <FieldRow>
        <NumberField
          label="Thickness or depth"
          unit="mm"
          value={s.thickness}
          onChange={(thickness) => patch({ thickness })}
        />
        <NumberField
          integer
          label="Identical members"
          value={s.count}
          onChange={(count) => patch({ count })}
        />
      </FieldRow>
      <Segmented
        legend="Class of mixture, cement : sand : gravel"
        value={s.concreteClass}
        options={CLASSES}
        onChange={(concreteClass) => patch({ concreteClass })}
      />
      <p className="-mt-3 text-label text-ink-2">
        Class {s.concreteClass}: {spec.use.toLowerCase()}.
      </p>
      <FieldRow>
        <Segmented legend="Cement bag" value={s.bag} options={BAGS} onChange={(bag) => patch({ bag })} />
        <NumberField label="Wastage" unit="%" value={s.waste} onChange={(waste) => patch({ waste })} />
      </FieldRow>

      <Rows
        title="Breakdown"
        rows={[
          { label: "Concrete in place", value: fmt(r?.volume, 3), unit: "m³" },
          { label: "With wastage", value: fmt(r?.orderVolume, 3), unit: "m³" },
          { label: "Cement, exact", value: fmt(r?.cementBags), unit: "bags" },
          { label: `Cement per m³, class ${s.concreteClass}`, value: fmt(spec.bags[bagKg], 1), unit: "bags" },
        ]}
      />

      <Basis>
        <p>
          Volume method used for estimates in the Philippines (Fajardo, Simplified Construction
          Estimate, Table 1-2). Per cubic metre of concrete: <code>0.50 m³</code> sand and{" "}
          <code>1.00 m³</code> gravel for every class.
        </p>
        <p>
          Cement per m³ in 40 kg bags: <b>AA</b> <code>12.0</code>, <b>A</b> <code>9.0</code>,{" "}
          <b>B</b> <code>7.5</code>, <b>C</b> <code>6.0</code>. In 50 kg bags: <code>9.5</code>,{" "}
          <code>7.0</code>, <code>6.0</code>, <code>5.0</code>.
        </p>
        <p>
          For a column or footing, enter its plan size as length and width and its height as the
          depth. Structural concrete on DPWH and engineered projects needs an approved design
          mix and trial batches for the specified f&apos;c; class proportions are for estimates
          and minor works.
        </p>
      </Basis>
    </ToolShell>
  );
}

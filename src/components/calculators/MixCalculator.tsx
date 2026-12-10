"use client";

import { MIX_PROPORTIONS, mixEstimate, type MixGrade } from "@/lib/calc/concrete";
import { fmt, parseNum } from "@/lib/format";
import { useToolState } from "@/lib/store";
import { NumberField } from "../ui/NumberField";
import { Basis, ResultHero, Rows } from "../ui/Result";
import { Segmented } from "../ui/Segmented";
import { FieldRow, ToolShell } from "../ui/ToolShell";

const KEY = "concrete-mix";
const DEFAULTS = {
  length: "5",
  width: "4",
  thickness: "125",
  grade: "M20" as MixGrade,
  waste: "5",
  bag: "50",
};

const GRADES = (Object.keys(MIX_PROPORTIONS) as MixGrade[]).map((grade) => {
  const mix = MIX_PROPORTIONS[grade];
  return { value: grade, label: grade, detail: `${mix.cement}:${mix.sand}:${mix.aggregate}` };
});

const BAGS = [
  { value: "50", label: "50 kg" },
  { value: "40", label: "40 kg" },
  { value: "25", label: "25 kg" },
];

export function MixCalculator() {
  const [s, patch, reset] = useToolState(KEY, DEFAULTS);

  const r = mixEstimate({
    length: parseNum(s.length),
    width: parseNum(s.width),
    thickness: parseNum(s.thickness) / 1000,
    grade: s.grade,
    wastagePct: parseNum(s.waste),
    bagKg: parseNum(s.bag),
  });

  return (
    <ToolShell
      title="Mix volume estimator"
      path="/concrete/mix/"
      storeKey={KEY}
      state={s}
      onReset={reset}
      summary={
        r &&
        `${s.grade}: ${r.cementBagsWhole} bags cement, ${fmt(r.sandVolume)} m³ sand, ${fmt(r.aggregateVolume)} m³ gravel`
      }
      hero={
        <ResultHero
          values={[
            { label: "Cement", value: r ? String(r.cementBagsWhole) : fmt(null), unit: "bags" },
            { label: "Sand", value: fmt(r?.sandVolume), unit: "m³" },
            { label: "Gravel", value: fmt(r?.aggregateVolume), unit: "m³" },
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
          label="Thickness"
          unit="mm"
          value={s.thickness}
          onChange={(thickness) => patch({ thickness })}
        />
        <NumberField label="Wastage" unit="%" value={s.waste} onChange={(waste) => patch({ waste })} />
      </FieldRow>
      <Segmented legend="Concrete grade" value={s.grade} options={GRADES} onChange={(grade) => patch({ grade })} />
      <Segmented legend="Cement bag" value={s.bag} options={BAGS} onChange={(bag) => patch({ bag })} />

      <Rows
        title="Breakdown"
        rows={[
          { label: "Concrete in place", value: fmt(r?.wetVolume, 3), unit: "m³" },
          { label: "With wastage", value: fmt(r?.orderVolume, 3), unit: "m³" },
          { label: "Dry materials", value: fmt(r?.dryVolume, 3), unit: "m³" },
          { label: "Cement by weight", value: fmt(r?.cementKg, 0), unit: "kg" },
          { label: "Cement, exact", value: fmt(r?.cementBags), unit: "bags" },
        ]}
      />

      <Basis>
        <p>
          Nominal mix by volume, cement : sand : gravel. <b>M15</b> 1:2:4, <b>M20</b> 1:1.5:3,{" "}
          <b>M25</b> 1:1:2.
        </p>
        <p>
          Dry materials = placed volume × <code>1.54</code>. Cement at <code>1440 kg/m³</code>.
          Bags are rounded up to a whole bag.
        </p>
        <p>
          Nominal mixes suit minor works. Use a designed mix where the specification calls for
          one.
        </p>
      </Basis>
    </ToolShell>
  );
}

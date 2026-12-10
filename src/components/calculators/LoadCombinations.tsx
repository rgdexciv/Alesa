"use client";

import { loadCombinations } from "@/lib/calc/nscp";
import { fmt, parseOptional } from "@/lib/format";
import { useToolState } from "@/lib/store";
import { NumberField } from "../ui/NumberField";
import { Basis, ResultHero, Rows } from "../ui/Result";
import { Segmented } from "../ui/Segmented";
import { FieldRow, ToolShell } from "../ui/ToolShell";

const KEY = "design-loads";
const DEFAULTS = {
  D: "100",
  L: "60",
  Lr: "0",
  W: "0",
  E: "0",
  unit: "kN" as "kN" | "kN/m" | "kN·m" | "kPa",
  f1: "0.5" as "0.5" | "1",
};

const UNITS = (["kN", "kN/m", "kN·m", "kPa"] as const).map((value) => ({ value, label: value }));
const F1 = [
  { value: "0.5" as const, label: "0.5", detail: "most floors" },
  { value: "1" as const, label: "1.0", detail: "assembly, garage" },
];

export function LoadCombinations() {
  const [s, patch, reset] = useToolState(KEY, DEFAULTS);
  const read = (text: string) => parseOptional(text) ?? 0;

  const r = loadCombinations(
    { D: parseOptional(s.D) ?? NaN, L: read(s.L), Lr: read(s.Lr), W: read(s.W), E: read(s.E) },
    Number(s.f1),
  );

  return (
    <ToolShell
      title="Load combinations"
      path="/design/loads/"
      storeKey={KEY}
      state={s}
      onReset={reset}
      summary={
        r &&
        `Strength ${fmt(r.maxStrength.value, 1)} ${s.unit} (${r.maxStrength.label}), allowable ${fmt(r.maxAllowable.value, 1)} ${s.unit}`
      }
      hero={
        <ResultHero
          values={[
            { label: "Strength, max", value: fmt(r?.maxStrength.value, 1), unit: s.unit },
            { label: "Allowable, max", value: fmt(r?.maxAllowable.value, 1), unit: s.unit },
          ]}
          note={r ? null : "Enter the dead load."}
        />
      }
    >
      <Segmented legend="Unit of the load effects" value={s.unit} options={UNITS} onChange={(unit) => patch({ unit })} />
      <FieldRow>
        <NumberField label="Dead D" unit={s.unit} value={s.D} onChange={(D) => patch({ D })} />
        <NumberField label="Live L" unit={s.unit} value={s.L} onChange={(L) => patch({ L })} />
      </FieldRow>
      <FieldRow>
        <NumberField label="Roof live Lr" unit={s.unit} value={s.Lr} onChange={(Lr) => patch({ Lr })} />
        <NumberField label="Wind W" unit={s.unit} value={s.W} onChange={(W) => patch({ W })} />
      </FieldRow>
      <NumberField
        label="Earthquake E"
        unit={s.unit}
        value={s.E}
        onChange={(E) => patch({ E })}
        hint="Wind and earthquake at strength level, as magnitudes. Leave unused loads at 0."
      />
      <Segmented legend="Live load factor f1" value={s.f1} options={F1} onChange={(f1) => patch({ f1 })} />

      <Rows
        title="Strength design"
        rows={(r?.strength ?? []).map((c) => ({ label: c.label, value: fmt(c.value, 1), unit: s.unit }))}
      />
      <Rows
        title="Allowable stress design"
        rows={(r?.allowable ?? []).map((c) => ({ label: c.label, value: fmt(c.value, 1), unit: s.unit }))}
      />
      <Rows
        title="Governing"
        rows={[
          { label: `Strength, largest: ${r?.maxStrength.label ?? ""}`, value: fmt(r?.maxStrength.value, 1), unit: s.unit },
          { label: `Strength, smallest: ${r?.minStrength.label ?? ""}`, value: fmt(r?.minStrength.value, 1), unit: s.unit },
          { label: `Allowable, largest: ${r?.maxAllowable.label ?? ""}`, value: fmt(r?.maxAllowable.value, 1), unit: s.unit },
          { label: `Allowable, smallest: ${r?.minAllowable.label ?? ""}`, value: fmt(r?.minAllowable.value, 1), unit: s.unit },
        ]}
      />

      <Basis>
        <p>
          NSCP 2015 Section 203.3.1 (strength) and 203.4 (allowable stress). Wind is at strength
          level, so it takes a factor of 1.0 in strength design and 0.6 in allowable stress
          design. Earthquake takes 1.0 and 1/1.4.
        </p>
        <p>
          <b>f1</b> is 1.0 for floors in places of public assembly, for live loads over 4.8 kPa
          and for garages; otherwise 0.5.
        </p>
        <p>
          The 0.9D and 0.6D combinations take wind or earthquake acting against dead load, for
          uplift, overturning and sliding. A negative result means net uplift.
        </p>
        <p>
          Fluid, soil, rain, self-straining and vertical earthquake effects are left out, and so
          are the redundancy and overstrength factors on E. Add them where they apply.
        </p>
      </Basis>
    </ToolShell>
  );
}

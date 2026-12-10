"use client";

import { rationalRunoff, toHectares, type AreaUnit } from "@/lib/calc/hydraulics";
import { fmt, fmtAuto, parseNum } from "@/lib/format";
import { useToolState } from "@/lib/store";
import { NumberField } from "../ui/NumberField";
import { Basis, ResultHero, Rows } from "../ui/Result";
import { Segmented } from "../ui/Segmented";
import { SelectField } from "../ui/SelectField";
import { ToolShell } from "../ui/ToolShell";

const KEY = "hydraulics-rational";
const DEFAULTS = {
  coefficient: "0.85",
  intensity: "100",
  area: "2",
  unit: "ha" as AreaUnit,
};

/** Typical runoff coefficient ranges (ASCE); each option sets the mid value. */
const SURFACES = [
  { value: "0.85", label: "Roofs, 0.75 to 0.95" },
  { value: "0.83", label: "Asphalt or concrete paving, 0.70 to 0.95" },
  { value: "0.82", label: "Commercial area, 0.70 to 0.95" },
  { value: "0.70", label: "Industrial area, 0.50 to 0.90" },
  { value: "0.40", label: "Residential, detached houses, 0.30 to 0.50" },
  { value: "0.20", label: "Unimproved land, 0.10 to 0.30" },
  { value: "0.18", label: "Parks and lawns, 0.10 to 0.25" },
];

const UNITS: { value: AreaUnit; label: string }[] = [
  { value: "ha", label: "ha" },
  { value: "m2", label: "m²" },
  { value: "km2", label: "km²" },
];

const UNIT_LABEL: Record<AreaUnit, string> = { ha: "ha", m2: "m²", km2: "km²" };

export function RationalCalculator() {
  const [s, patch, reset] = useToolState(KEY, DEFAULTS);

  const coefficient = parseNum(s.coefficient);
  const hectares = toHectares(parseNum(s.area), s.unit);
  const q = rationalRunoff(coefficient, parseNum(s.intensity), hectares);

  return (
    <ToolShell
      title="Rational method runoff"
      path="/hydraulics/rational/"
      storeKey={KEY}
      state={s}
      onReset={reset}
      summary={
        q != null
          ? `C ${s.coefficient}, ${s.intensity} mm/h, ${s.area} ${UNIT_LABEL[s.unit]}: ${fmtAuto(q)} m³/s`
          : null
      }
      hero={
        <ResultHero
          values={[
            { label: "Peak runoff", value: fmtAuto(q), unit: "m³/s" },
            { label: "In litres", value: q != null ? fmt(q * 1000, 1) : fmt(null), unit: "L/s" },
          ]}
          note={q != null ? null : "Enter C, rainfall intensity and area."}
        />
      }
    >
      <SelectField
        label="Surface"
        value={s.coefficient}
        options={SURFACES}
        placeholder="Custom coefficient"
        onChange={(value) => patch({ coefficient: value })}
      />
      <NumberField
        label="Runoff coefficient C"
        value={s.coefficient}
        onChange={(value) => patch({ coefficient: value })}
        error={coefficient > 1 ? "C cannot exceed 1." : null}
        hint="Mixed surfaces: use the area-weighted average."
      />
      <NumberField
        label="Rainfall intensity i"
        unit="mm/h"
        value={s.intensity}
        onChange={(intensity) => patch({ intensity })}
        hint="From the local IDF curve, for the time of concentration and design return period."
      />
      <NumberField
        label="Catchment area A"
        unit={UNIT_LABEL[s.unit]}
        value={s.area}
        onChange={(area) => patch({ area })}
      />
      <Segmented legend="Area unit" value={s.unit} options={UNITS} onChange={(unit) => patch({ unit })} />

      <Rows
        title="Check"
        rows={[
          { label: "Area", value: fmtAuto(Number.isFinite(hectares) ? hectares : null), unit: "ha" },
          {
            label: "Effective area C × A",
            value: fmtAuto(Number.isFinite(hectares * coefficient) ? hectares * coefficient : null),
            unit: "ha",
          },
          { label: "Peak runoff", value: q != null ? fmt(q * 3600, 0) : fmt(null), unit: "m³/h" },
        ]}
      />

      <Basis>
        <p>
          <code>Q = C · i · A / 360</code>, with Q in m³/s, i in mm/h and A in hectares.
        </p>
        <p>
          The method assumes uniform rainfall over the whole catchment for at least the time of
          concentration. It suits small catchments, commonly up to about 80 ha. Larger or
          storage-dominated catchments need a hydrograph method.
        </p>
      </Basis>
    </ToolShell>
  );
}

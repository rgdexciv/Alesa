"use client";

import {
  RATIONAL_MAX_AREA_HA,
  rationalRunoff,
  toHectares,
  type AreaUnit,
} from "@/lib/calc/hydraulics";
import { fmt, fmtAuto, parseNum } from "@/lib/format";
import { useToolState } from "@/lib/store";
import { NumberField } from "../ui/NumberField";
import { Basis, Notice, ResultHero, Rows } from "../ui/Result";
import { Segmented } from "../ui/Segmented";
import { SelectField } from "../ui/SelectField";
import { ToolShell } from "../ui/ToolShell";

/**
 * Runoff coefficients used in the Philippines, from the DPWH and JICA Manual on
 * Flood Control Planning (2003): Table 4.2 (after the MPWH Design Guidelines,
 * Criteria and Standards, 1987) and Table 4.3 (Metro Manila, JICA 1990).
 * Each choice sets C to the middle of its range.
 */
const SURFACES: Record<string, { label: string; c: string }> = {
  lawn: { label: "Lawns, gardens, meadows, cultivated land: 0.05 to 0.25", c: "0.15" },
  agricultural: { label: "Agricultural areas: 0.15 to 0.25", c: "0.20" },
  parks: { label: "Parks, open spaces, unpaved surfaces, vacant lots: 0.20 to 0.30", c: "0.25" },
  "suburban-few": { label: "Suburban districts with few buildings: 0.25 to 0.35", c: "0.30" },
  suburban: { label: "Suburban areas: 0.34 to 0.45", c: "0.40" },
  "residential-open": { label: "Residential, not densely built: 0.30 to 0.55", c: "0.43" },
  "watershed-moderate": { label: "Watershed, moderate slope, cultivated or timbered: 0.45 to 0.55", c: "0.50" },
  "residential-dense": { label: "Residential, densely built: 0.50 to 0.75", c: "0.63" },
  "watershed-steep": { label: "Watershed, steep gullies, not heavily timbered: 0.55 to 0.70", c: "0.63" },
  "mm-low": { label: "Metro Manila, low-density urban: 0.50", c: "0.50" },
  "mm-middle": { label: "Metro Manila, medium-density urban: 0.65", c: "0.65" },
  "mm-high": { label: "Metro Manila, high-density urban: 0.80", c: "0.80" },
  "mm-factory": { label: "Metro Manila, factory: 0.50", c: "0.50" },
  "mm-open": { label: "Metro Manila, open space: 0.35", c: "0.35" },
  "mm-farm": { label: "Metro Manila, farm land: 0.30", c: "0.30" },
  "mm-paddy": { label: "Metro Manila, paddy: 0.10", c: "0.10" },
  "mm-mountain": { label: "Metro Manila, mountain: 0.80", c: "0.80" },
  paved: { label: "Pavement and roofs, nearly all runs off: 0.95", c: "0.95" },
};
const SURFACE_OPTIONS = Object.entries(SURFACES).map(([value, s]) => ({ value, label: s.label }));

const KEY = "hydraulics-rational-ph";
const DEFAULTS = {
  surface: "residential-dense",
  coefficient: "0.63",
  intensity: "100",
  area: "2",
  unit: "ha" as AreaUnit,
};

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
  const tooLarge = hectares >= RATIONAL_MAX_AREA_HA;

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
          status={
            q != null && tooLarge
              ? { tone: "bad", text: "20 km² or more: outside the range of the Rational Formula." }
              : null
          }
          note={q != null ? null : "Enter C, rainfall intensity and area."}
        />
      }
    >
      <SelectField
        label="Surface or land use"
        value={s.surface}
        options={SURFACE_OPTIONS}
        placeholder="Custom coefficient"
        onChange={(surface) => patch({ surface, coefficient: SURFACES[surface].c })}
      />
      <NumberField
        label="Runoff coefficient C"
        value={s.coefficient}
        onChange={(value) => patch({ coefficient: value, surface: "custom" })}
        error={coefficient > 1 ? "C cannot exceed 1." : null}
        hint="Mixed land use: use the area-weighted average. Use the land use after development."
      />
      <NumberField
        label="Rainfall intensity i"
        unit="mm/h"
        value={s.intensity}
        onChange={(intensity) => patch({ intensity })}
        hint="From the PAGASA rainfall intensity-duration-frequency data of the nearest station, for the time of concentration and the design return period."
      />
      <NumberField
        label="Catchment area A"
        unit={UNIT_LABEL[s.unit]}
        value={s.area}
        onChange={(area) => patch({ area })}
      />
      <Segmented legend="Area unit" value={s.unit} options={UNITS} onChange={(unit) => patch({ unit })} />
      {tooLarge && (
        <Notice tone="bad">
          DPWH applies the Rational Formula to catchments smaller than 20 km². Use the specific
          discharge or unit hydrograph method for this one.
        </Notice>
      )}

      <Rows
        title="Check"
        rows={[
          { label: "Area", value: fmtAuto(Number.isFinite(hectares) ? hectares : null), unit: "ha" },
          {
            label: "Area",
            value: fmtAuto(Number.isFinite(hectares) ? hectares / 100 : null),
            unit: "km²",
          },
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
          <code>Q = C · i · A / 3.6</code>, with Q in m³/s, i in mm/h and A in km². With A in
          hectares the divisor is 360.
        </p>
        <p>
          Coefficients are those used in the Philippines: the DPWH and JICA Manual on Flood
          Control Planning (2003), Table 4.2 from the MPWH Design Guidelines, Criteria and
          Standards (1987), and Table 4.3 as applied for Metro Manila. Each choice sets the
          middle of its range. The pavement and roof figure reflects the manual&apos;s note that
          impervious surfaces shed nearly all rainfall; it is not a table value.
        </p>
        <p>
          The same manual applies the Rational Formula to catchments smaller than 20 km². It
          assumes steady rainfall over the whole catchment for at least the time of
          concentration, which is inlet time plus flow time in the channel.
        </p>
      </Basis>
    </ToolShell>
  );
}

"use client";

import {
  baseShear,
  type FrameType,
  type SeismicZone,
  type SoilProfile,
  type SourceType,
} from "@/lib/calc/nscp";
import { fmt, parseNum, parseOptional } from "@/lib/format";
import { useToolState } from "@/lib/store";
import { NumberField } from "../ui/NumberField";
import { Basis, ResultHero, Rows } from "../ui/Result";
import { Segmented } from "../ui/Segmented";
import { SelectField } from "../ui/SelectField";
import { FieldRow, ToolShell } from "../ui/ToolShell";

/** Structural systems with their R and the period coefficient group. */
const SYSTEMS: Record<string, { label: string; R: string; frame: FrameType }> = {
  "smrf-concrete": { label: "Concrete special moment frame, R 8.5", R: "8.5", frame: "concrete" },
  "imrf-concrete": { label: "Concrete intermediate moment frame, R 5.5", R: "5.5", frame: "concrete" },
  "omrf-concrete": { label: "Concrete ordinary moment frame, R 3.5", R: "3.5", frame: "concrete" },
  "smrf-steel": { label: "Steel special moment frame, R 8.5", R: "8.5", frame: "steel" },
  "omrf-steel": { label: "Steel ordinary moment frame, R 4.5", R: "4.5", frame: "steel" },
  "wall-frame": { label: "Building frame with concrete shear walls, R 5.5", R: "5.5", frame: "other" },
  "wall-bearing": { label: "Bearing wall, concrete or masonry shear walls, R 4.5", R: "4.5", frame: "other" },
  dual: { label: "Dual: shear walls with special moment frame, R 8.5", R: "8.5", frame: "other" },
};

const KEY = "design-seismic";
const DEFAULTS = {
  zone: "4" as SeismicZone,
  soil: "SD" as SoilProfile,
  source: "A" as SourceType,
  distance: "10",
  importance: "1" as "1" | "1.25" | "1.5",
  system: "smrf-concrete",
  R: "8.5",
  frame: "concrete" as FrameType,
  height: "12",
  weight: "10000",
};

const ZONES = [
  { value: "4" as const, label: "Zone 4", detail: "most of PH" },
  { value: "2" as const, label: "Zone 2", detail: "Palawan, Sulu" },
];
const SOILS: { value: SoilProfile; label: string }[] = [
  { value: "SA", label: "SA: hard rock" },
  { value: "SB", label: "SB: rock" },
  { value: "SC", label: "SC: very dense soil, soft rock" },
  { value: "SD", label: "SD: stiff soil, also when unknown" },
  { value: "SE", label: "SE: soft soil" },
];
const SOURCES: { value: SourceType; label: string }[] = [
  { value: "A", label: "A: large, active faults (M 7.0 or more)" },
  { value: "B", label: "B: other faults" },
  { value: "C", label: "C: small or slow faults (under M 6.5)" },
];
const IMPORTANCE = [
  { value: "1" as const, label: "1.0", detail: "standard" },
  { value: "1.25" as const, label: "1.25", detail: "hazardous" },
  { value: "1.5" as const, label: "1.5", detail: "essential" },
];
const SYSTEM_OPTIONS = Object.entries(SYSTEMS).map(([value, system]) => ({ value, label: system.label }));
const GOVERNS = {
  period: "Period: Cv·I·W / (R·T)",
  upper: "Upper limit: 2.5·Ca·I·W / R",
  lower: "Lower limit: 0.11·Ca·I·W",
  lowerZone4: "Zone 4 lower limit: 0.8·Z·Nv·I·W / R",
};

export function SeismicBaseShear() {
  const [s, patch, reset] = useToolState(KEY, DEFAULTS);
  const zone4 = s.zone === "4";

  const r = baseShear({
    zone: s.zone,
    soil: s.soil,
    source: s.source,
    distanceKm: parseOptional(s.distance) ?? NaN,
    importance: Number(s.importance),
    R: parseNum(s.R),
    frame: s.frame,
    height: parseNum(s.height),
    weight: parseNum(s.weight),
  });

  const chooseSystem = (system: string) =>
    patch({ system, R: SYSTEMS[system].R, frame: SYSTEMS[system].frame });

  return (
    <ToolShell
      title="Seismic base shear"
      path="/design/seismic/"
      storeKey={KEY}
      state={s}
      onReset={reset}
      summary={
        r && `Zone ${s.zone}, ${s.soil}, R ${s.R}: V ${fmt(r.V, 0)} kN, ${fmt(r.coefficient * 100, 1)}% of W`
      }
      hero={
        <ResultHero
          values={[
            { label: "Base shear V", value: fmt(r?.V, 0), unit: "kN" },
            { label: "V / W", value: r ? fmt(r.coefficient * 100, 1) : fmt(null), unit: "%" },
            { label: "Period T", value: fmt(r?.T, 2), unit: "s" },
          ]}
          note={r ? null : "Enter height, weight and R."}
        />
      }
    >
      <Segmented legend="Seismic zone" value={s.zone} options={ZONES} onChange={(zone) => patch({ zone })} />
      <SelectField label="Soil profile type" value={s.soil} options={SOILS} onChange={(soil) => patch({ soil: soil as SoilProfile })} />
      {zone4 && (
        <>
          <SelectField
            label="Seismic source type"
            value={s.source}
            options={SOURCES}
            onChange={(source) => patch({ source: source as SourceType })}
          />
          <NumberField
            label="Distance to the nearest active fault"
            unit="km"
            value={s.distance}
            onChange={(distance) => patch({ distance })}
            hint="From the PHIVOLCS FaultFinder or the fault maps."
          />
        </>
      )}
      <Segmented legend="Importance factor I" value={s.importance} options={IMPORTANCE} onChange={(importance) => patch({ importance })} />
      <SelectField label="Structural system" value={s.system} options={SYSTEM_OPTIONS} placeholder="Custom R" onChange={chooseSystem} />
      <FieldRow>
        <NumberField label="R" value={s.R} onChange={(R) => patch({ R, system: "custom" })} />
        <NumberField label="Height hn" unit="m" value={s.height} onChange={(height) => patch({ height })} />
      </FieldRow>
      <NumberField
        label="Seismic weight W"
        unit="kN"
        value={s.weight}
        onChange={(weight) => patch({ weight })}
        hint="Total dead load, plus 25% of storage live load and permanent equipment."
      />

      <Rows
        title="Coefficients"
        rows={[
          { label: "Zone factor Z", value: fmt(r?.Z, 2) },
          { label: "Near-source Na", value: fmt(r?.Na, 2) },
          { label: "Near-source Nv", value: fmt(r?.Nv, 2) },
          { label: "Ca", value: fmt(r?.Ca, 3) },
          { label: "Cv", value: fmt(r?.Cv, 3) },
        ]}
      />
      <Rows
        title="Base shear"
        rows={[
          { label: "By period", value: fmt(r?.byPeriod, 0), unit: "kN" },
          { label: "Upper limit", value: fmt(r?.upper, 0), unit: "kN" },
          { label: "Lower limit", value: fmt(r?.lower, 0), unit: "kN" },
          ...(zone4 ? [{ label: "Zone 4 lower limit", value: fmt(r?.lowerZone4, 0), unit: "kN" }] : []),
          { label: "Governs", value: r ? GOVERNS[r.governs] : fmt(null) },
        ]}
      />

      <Basis>
        <p>
          NSCP 2015 Section 208.5.2, static force procedure. <code>V = Cv·I·W / (R·T)</code>,
          not more than <code>2.5·Ca·I·W / R</code> and not less than <code>0.11·Ca·I·W</code>.
          In Zone 4 also not less than <code>0.8·Z·Nv·I·W / R</code>.
        </p>
        <p>
          Period by Method A: <code>T = Ct·hn^(3/4)</code>, with Ct = 0.0853 for steel moment
          frames, 0.0731 for concrete moment frames and 0.0488 for other systems.
        </p>
        <p>
          Zone 4 has Z = 0.40 and uses near-source factors Na and Nv, interpolated by distance:
          source A gives Na 1.5 and Nv 2.0 at 2 km or less, falling to 1.0 at 10 and 15 km.
          Zone 2 has Z = 0.20 with no near-source factors.
        </p>
        <p>
          The static procedure is limited to regular structures and to height. Vertical
          distribution of the force, torsion, drift, redundancy and soil profile SF need the
          full code procedure.
        </p>
      </Basis>
    </ToolShell>
  );
}

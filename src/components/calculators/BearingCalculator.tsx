"use client";

import {
  MAX_FRICTION_ANGLE,
  PRESUMPTIVE_PRESSURE,
  presumptiveBearing,
  terzaghiBearing,
  type FootingShape,
  type SoilClass,
} from "@/lib/calc/bearing";
import { fmt, parseNum, parseOptional } from "@/lib/format";
import { useToolState } from "@/lib/store";
import { NumberField } from "../ui/NumberField";
import { Basis, Notice, ResultHero, Rows, type HeroStatus } from "../ui/Result";
import { Segmented } from "../ui/Segmented";
import { SelectField } from "../ui/SelectField";
import { FieldRow, ToolShell } from "../ui/ToolShell";

const KEY = "earthwork-bearing";
const DEFAULTS = {
  shape: "square" as FootingShape,
  width: "1.5",
  depth: "1.2",
  cohesion: "10",
  phi: "30",
  unitWeight: "18",
  fs: "3",
  load: "",
  soilClass: "sand" as SoilClass,
};

const SOIL_CLASSES = (Object.keys(PRESUMPTIVE_PRESSURE) as SoilClass[]).map((value) => ({
  value,
  label: `${PRESUMPTIVE_PRESSURE[value].label}: ${PRESUMPTIVE_PRESSURE[value].pressure} kPa`,
}));

const SHAPES: { value: FootingShape; label: string }[] = [
  { value: "strip", label: "Strip" },
  { value: "square", label: "Square" },
  { value: "circular", label: "Circular" },
];

export function BearingCalculator() {
  const [s, patch, reset] = useToolState(KEY, DEFAULTS);

  const phi = parseNum(s.phi);
  const r = terzaghiBearing({
    shape: s.shape,
    width: parseNum(s.width),
    depth: parseNum(s.depth),
    cohesion: parseNum(s.cohesion),
    phi,
    unitWeight: parseNum(s.unitWeight),
    factorOfSafety: parseNum(s.fs),
    load: parseOptional(s.load),
  });

  // Older saved inputs may hold a class that the table no longer has.
  const soilClass: SoilClass = s.soilClass in PRESUMPTIVE_PRESSURE ? s.soilClass : "sand";
  const presumptive = presumptiveBearing(soilClass, parseNum(s.width), parseNum(s.depth));
  const phiTooHigh = phi > MAX_FRICTION_ANGLE;
  const isStrip = s.shape === "strip";

  let status: HeroStatus | null = null;
  if (r?.utilization != null) {
    const percent = fmt(r.utilization * 100, 0);
    status =
      r.utilization <= 1
        ? { tone: "ok", text: `Within allowable. Bearing ${percent}% used.` }
        : { tone: "bad", text: `Overstressed. Bearing ${percent}% of allowable.` };
  }

  return (
    <ToolShell
      title="Soil bearing capacity"
      path="/earthwork/bearing/"
      storeKey={KEY}
      state={s}
      onReset={reset}
      summary={
        r &&
        `${s.width} m ${s.shape} footing: allowable ${fmt(r.qAllowable, 0)} kPa, ultimate ${fmt(r.qUltimate, 0)} kPa`
      }
      hero={
        <ResultHero
          values={[
            { label: "Terzaghi", value: fmt(r?.qAllowable, 0), unit: "kPa" },
            { label: "NSCP table", value: fmt(presumptive?.allowable, 0), unit: "kPa" },
            { label: "Ultimate", value: fmt(r?.qUltimate, 0), unit: "kPa" },
          ]}
          status={status}
          note={r ? null : "Enter the footing and soil values."}
        />
      }
    >
      <Segmented
        legend="Footing shape"
        value={s.shape}
        options={SHAPES}
        onChange={(shape) => patch({ shape })}
      />
      <FieldRow>
        <NumberField
          label={s.shape === "circular" ? "Diameter B" : "Width B"}
          unit="m"
          value={s.width}
          onChange={(width) => patch({ width })}
        />
        <NumberField
          label="Founding depth Df"
          unit="m"
          value={s.depth}
          onChange={(depth) => patch({ depth })}
        />
      </FieldRow>
      <FieldRow>
        <NumberField
          label="Cohesion c"
          unit="kPa"
          value={s.cohesion}
          onChange={(cohesion) => patch({ cohesion })}
        />
        <NumberField
          label="Friction angle φ"
          unit="deg"
          value={s.phi}
          onChange={(value) => patch({ phi: value })}
          error={phiTooHigh ? `Up to ${MAX_FRICTION_ANGLE}.` : null}
        />
      </FieldRow>
      <FieldRow>
        <NumberField
          label="Unit weight γ"
          unit="kN/m³"
          value={s.unitWeight}
          onChange={(unitWeight) => patch({ unitWeight })}
        />
        <NumberField
          label="Factor of safety"
          value={s.fs}
          onChange={(fs) => patch({ fs })}
        />
      </FieldRow>
      <NumberField
        label={isStrip ? "Wall load, optional" : "Column load, optional"}
        unit={isStrip ? "kN/m" : "kN"}
        value={s.load}
        onChange={(load) => patch({ load })}
        hint="Service load including footing weight. Leave empty to skip the check."
      />
      <SelectField
        label="Class of material, for the NSCP table value"
        value={soilClass}
        options={SOIL_CLASSES}
        onChange={(soilClass) => patch({ soilClass: soilClass as SoilClass })}
      />

      <Rows
        title="Capacity"
        rows={[
          { label: "Ultimate q ult", value: fmt(r?.qUltimate, 1), unit: "kPa" },
          { label: "Allowable, gross", value: fmt(r?.qAllowable, 1), unit: "kPa" },
          { label: "Allowable, net", value: fmt(r?.qNetAllowable, 1), unit: "kPa" },
          { label: "Overburden q = γ Df", value: fmt(r?.surcharge, 1), unit: "kPa" },
          {
            label: isStrip ? "Bearing area per m run" : "Bearing area",
            value: fmt(r?.area, 2),
            unit: "m²",
          },
          { label: "Applied pressure", value: fmt(r?.pressure, 1), unit: "kPa" },
        ]}
      />
      <Rows
        title="NSCP presumptive value"
        rows={[
          { label: "Table 304-1 value", value: fmt(presumptive?.base, 0), unit: "kPa" },
          {
            label: "Increase for width and depth",
            value: presumptive ? `× ${fmt(presumptive.factor, 1)}` : fmt(null),
          },
          { label: "Presumptive allowable", value: fmt(presumptive?.allowable, 0), unit: "kPa" },
          ...(r?.pressure != null && presumptive
            ? [{ label: "Applied / presumptive", value: fmt(r.pressure / presumptive.allowable, 2) }]
            : []),
        ]}
      />
      {presumptive && !presumptive.applicable && (
        <Notice tone="bad">
          The table needs a footing at least 300 mm wide and 300 mm deep into natural grade.
        </Notice>
      )}
      {PRESUMPTIVE_PRESSURE[soilClass].requires && (
        <Notice tone="bad">
          This row needs rock tested to {PRESUMPTIVE_PRESSURE[soilClass].requires}.
        </Notice>
      )}
      <Rows
        title="Bearing capacity factors"
        rows={[
          { label: "Nc", value: fmt(r?.Nc, 2) },
          { label: "Nq", value: fmt(r?.Nq, 2) },
          { label: "Nγ", value: fmt(r?.Ngamma, 2) },
        ]}
      />

      <Basis>
        <p>
          <b>NSCP table.</b> NSCP 2015 Table 304-1 gives presumptive allowable foundation
          pressures for use when no soil investigation sets a value: intact tuffaceous
          sandstone 1,000, lightly weathered tuffaceous sandstone 500, sandy gravel 100, sand
          75, clay 50 kPa. They apply to footings at least 300 mm wide and 300 mm deep, and
          rise 20% for each further 300 mm of width or depth, to at most three times the
          table value. Clay takes the increase for depth only.
        </p>
        <p>
          The sandstone rows need test results: an unconfined compressive strength of at
          least 3 MPa with an RQD of at least 70 for intact rock, and 1 MPa with an RQD of at
          least 50 for lightly weathered rock. Mud, organic silt, organic clay, peat and
          unprepared fill have no presumptive value.
        </p>
        <p>
          <b>Terzaghi.</b> General shear failure, vertical central load. Use it with tested
          soil properties; where the two differ, the soil report governs.
        </p>
        <p>
          Strip: <code>q ult = c·Nc + q·Nq + 0.5·γ·B·Nγ</code>
          <br />
          Square: <code>1.3·c·Nc + q·Nq + 0.4·γ·B·Nγ</code>
          <br />
          Circular: <code>1.3·c·Nc + q·Nq + 0.3·γ·B·Nγ</code>
        </p>
        <p>
          <code>q = γ·Df</code>. Allowable = q ult / factor of safety. The check compares
          applied pressure with the gross allowable.
        </p>
        <p>
          Assumes the water table is deeper than B below the footing, and dense or stiff soil.
          Loose sand and soft clay fail in local shear at lower pressure. Settlement is not
          checked. Soil values must come from a site investigation.
        </p>
      </Basis>
    </ToolShell>
  );
}

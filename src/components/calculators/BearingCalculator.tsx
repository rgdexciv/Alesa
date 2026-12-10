"use client";

import {
  MAX_FRICTION_ANGLE,
  terzaghiBearing,
  type FootingShape,
} from "@/lib/calc/bearing";
import { fmt, parseNum, parseOptional } from "@/lib/format";
import { useToolState } from "@/lib/store";
import { NumberField } from "../ui/NumberField";
import { Basis, ResultHero, Rows, type HeroStatus } from "../ui/Result";
import { Segmented } from "../ui/Segmented";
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
};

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
            { label: "Allowable", value: fmt(r?.qAllowable, 0), unit: "kPa" },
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
        title="Bearing capacity factors"
        rows={[
          { label: "Nc", value: fmt(r?.Nc, 2) },
          { label: "Nq", value: fmt(r?.Nq, 2) },
          { label: "Nγ", value: fmt(r?.Ngamma, 2) },
        ]}
      />

      <Basis>
        <p>Terzaghi, general shear failure, vertical central load.</p>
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

"use client";

import { manning, type Channel } from "@/lib/calc/hydraulics";
import { fmt, fmtAuto, parseNum } from "@/lib/format";
import { useToolState } from "@/lib/store";
import { NumberField } from "../ui/NumberField";
import { Basis, ResultHero, Rows } from "../ui/Result";
import { Segmented } from "../ui/Segmented";
import { SelectField } from "../ui/SelectField";
import { FieldRow, ToolShell } from "../ui/ToolShell";

type Shape = Channel["shape"];

const KEY = "hydraulics-manning";
const DEFAULTS = {
  shape: "trapezoidal" as Shape,
  width: "1.5",
  depth: "0.6",
  sideSlope: "1.5",
  diameter: "0.6",
  n: "0.015",
  slope: "0.5",
};

const SHAPES: { value: Shape; label: string }[] = [
  { value: "rectangular", label: "Rect." },
  { value: "trapezoidal", label: "Trapez." },
  { value: "triangular", label: "V" },
  { value: "circular", label: "Pipe" },
];

/** Typical Manning roughness values (Chow, Open-Channel Hydraulics). */
const SURFACES = [
  { value: "0.010", label: "PVC or HDPE pipe, 0.010" },
  { value: "0.013", label: "Concrete pipe, 0.013" },
  { value: "0.015", label: "Concrete lined channel, 0.015" },
  { value: "0.017", label: "Brick or dressed stone, 0.017" },
  { value: "0.022", label: "Earth, clean and straight, 0.022" },
  { value: "0.024", label: "Corrugated metal pipe, 0.024" },
  { value: "0.025", label: "Gravel or rubble lined, 0.025" },
  { value: "0.030", label: "Earth with weeds, 0.030" },
  { value: "0.035", label: "Grassed swale, 0.035" },
];

const REGIME = {
  subcritical: "Subcritical, tranquil",
  critical: "Near critical, unstable",
  supercritical: "Supercritical, rapid",
};

export function ManningCalculator() {
  const [s, patch, reset] = useToolState(KEY, DEFAULTS);

  const depth = parseNum(s.depth);
  const diameter = parseNum(s.diameter);
  const channel: Channel =
    s.shape === "rectangular"
      ? { shape: "rectangular", width: parseNum(s.width), depth }
      : s.shape === "trapezoidal"
        ? { shape: "trapezoidal", width: parseNum(s.width), depth, sideSlope: parseNum(s.sideSlope) }
        : s.shape === "triangular"
          ? { shape: "triangular", depth, sideSlope: parseNum(s.sideSlope) }
          : { shape: "circular", diameter, depth };

  const slopePercent = parseNum(s.slope);
  const r = manning(channel, parseNum(s.n), slopePercent / 100);
  const overfull = s.shape === "circular" && depth > diameter;

  return (
    <ToolShell
      title="Manning open channel flow"
      path="/hydraulics/manning/"
      storeKey={KEY}
      state={s}
      onReset={reset}
      summary={
        r && `${s.shape} channel: ${fmtAuto(r.velocity)} m/s, ${fmtAuto(r.discharge)} m³/s`
      }
      hero={
        <ResultHero
          values={[
            { label: "Velocity", value: fmt(r?.velocity, 2), unit: "m/s" },
            { label: "Discharge", value: fmtAuto(r?.discharge), unit: "m³/s" },
          ]}
          note={r ? null : "Enter the channel size, roughness and slope."}
        />
      }
    >
      <Segmented
        legend="Channel shape"
        value={s.shape}
        options={SHAPES}
        onChange={(shape) => patch({ shape })}
      />

      {s.shape === "circular" ? (
        <FieldRow>
          <NumberField
            label="Pipe diameter"
            unit="m"
            value={s.diameter}
            onChange={(value) => patch({ diameter: value })}
          />
          <NumberField
            label="Flow depth"
            unit="m"
            value={s.depth}
            onChange={(value) => patch({ depth: value })}
            error={overfull ? "Above the pipe crown." : null}
          />
        </FieldRow>
      ) : (
        <>
          <FieldRow>
            {s.shape !== "triangular" && (
              <NumberField
                label="Bed width"
                unit="m"
                value={s.width}
                onChange={(width) => patch({ width })}
              />
            )}
            <NumberField
              label="Flow depth"
              unit="m"
              value={s.depth}
              onChange={(value) => patch({ depth: value })}
            />
          </FieldRow>
          {s.shape !== "rectangular" && (
            <NumberField
              label="Side slope, horizontal to 1 vertical"
              unit="z : 1"
              value={s.sideSlope}
              onChange={(sideSlope) => patch({ sideSlope })}
            />
          )}
        </>
      )}

      <SelectField
        label="Surface"
        value={s.n}
        options={SURFACES}
        placeholder="Custom roughness"
        onChange={(n) => patch({ n })}
      />
      <FieldRow>
        <NumberField label="Roughness n" value={s.n} onChange={(n) => patch({ n })} />
        <NumberField
          label="Bed slope"
          unit="%"
          value={s.slope}
          onChange={(slope) => patch({ slope })}
          hint={slopePercent > 0 ? `1 in ${fmt(100 / slopePercent, 0)}` : undefined}
        />
      </FieldRow>

      <Rows
        title="Flow"
        rows={[
          { label: "Discharge", value: r ? fmt(r.discharge * 1000, 1) : fmt(null), unit: "L/s" },
          { label: "Flow area A", value: fmt(r?.area, 3), unit: "m²" },
          { label: "Wetted perimeter P", value: fmt(r?.perimeter, 3), unit: "m" },
          { label: "Hydraulic radius R", value: fmt(r?.hydraulicRadius, 3), unit: "m" },
          { label: "Surface width T", value: fmt(r?.topWidth, 3), unit: "m" },
          { label: "Froude number", value: fmt(r?.froude, 2) },
          {
            label: "Flow state",
            value: r ? (r.regime ? REGIME[r.regime] : "Pipe running full") : fmt(null),
          },
        ]}
      />

      <Basis>
        <p>
          <code>V = (1/n) · R^(2/3) · S^(1/2)</code> and <code>Q = V · A</code>, with{" "}
          <code>R = A / P</code> and S in m/m. Uniform, steady flow.
        </p>
        <p>
          <code>Fr = V / √(g · A / T)</code>. Below 1 is subcritical. Lined channels are usually
          kept below about 0.8 or above 1.2 to avoid unstable flow near critical.
        </p>
        <p>
          A pipe carries its peak discharge at about 94% depth, slightly more than when full.
          Check velocity against the scour limit of the lining and the self-cleansing minimum.
        </p>
      </Basis>
    </ToolShell>
  );
}

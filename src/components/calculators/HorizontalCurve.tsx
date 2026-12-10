"use client";

import {
  ARC_CONSTANT,
  formatStation,
  horizontalCurve,
  radiusFromDegree,
} from "@/lib/calc/curves";
import { fmt, parseNum, parseOptional } from "@/lib/format";
import { useToolState } from "@/lib/store";
import { NumberField } from "../ui/NumberField";
import { Basis, ResultHero, Rows } from "../ui/Result";
import { Segmented } from "../ui/Segmented";
import { ToolShell } from "../ui/ToolShell";

type Given = "radius" | "degree";

const KEY = "survey-horizontal-curve";
const DEFAULTS = { angle: "60", given: "radius" as Given, value: "200", pi: "" };

const GIVEN: { value: Given; label: string; detail: string }[] = [
  { value: "radius", label: "Radius R", detail: "metres" },
  { value: "degree", label: "Degree D", detail: "20 m arc" },
];

/** Plain number for a field: no thousands separator, trailing zeros trimmed. */
const fieldText = (value: number) => String(Number(value.toPrecision(6)));

/** Sheds decimals as the figure grows, so three figures fit a 320 px screen. */
function heroFigure(value: number | null | undefined, digits: number): string {
  let places = digits;
  while (places > 0 && fmt(value, places).length > 8) places -= 1;
  return fmt(value, places);
}

const station = (metres: number | null | undefined) =>
  metres == null ? fmt(null) : formatStation(metres);

export function HorizontalCurve() {
  const [s, patch, reset] = useToolState(KEY, DEFAULTS);

  const byRadius = s.given === "radius";
  const angle = parseNum(s.angle);
  const value = parseNum(s.value);
  const radius = byRadius ? value : radiusFromDegree(value);
  const r = radius != null ? horizontalCurve(angle, radius, parseOptional(s.pi)) : null;

  /** R and D are reciprocal, so the value typed converts and the curve stays the same. */
  const setGiven = (given: Given) =>
    patch({ given, value: value > 0 ? fieldText(ARC_CONSTANT / value) : s.value });

  return (
    <ToolShell
      title="Horizontal curve"
      path="/survey/horizontal-curve/"
      storeKey={KEY}
      state={s}
      onReset={reset}
      summary={
        r &&
        `I ${s.angle}°, R ${fmt(r.radius, 2)} m: T ${fmt(r.tangent, 3)} m, L ${fmt(r.length, 3)} m, E ${fmt(r.external, 3)} m` +
          (r.pcStation != null && r.ptStation != null
            ? `, PC ${formatStation(r.pcStation)}, PT ${formatStation(r.ptStation)}`
            : "")
      }
      hero={
        <ResultHero
          values={[
            { label: "Tangent", value: heroFigure(r?.tangent, 3), unit: "m" },
            { label: "Length", value: heroFigure(r?.length, 3), unit: "m" },
            { label: "External", value: heroFigure(r?.external, 3), unit: "m" },
          ]}
          note={r ? null : "Enter the intersection angle and the radius or degree of curve."}
        />
      }
    >
      <NumberField
        label="Intersection angle I"
        unit="deg"
        value={s.angle}
        onChange={(value) => patch({ angle: value })}
        hint="Deflection between the two tangents, in decimal degrees."
        error={angle >= 180 ? "Below 180." : null}
      />
      <Segmented legend="Given" value={s.given} options={GIVEN} onChange={setGiven} />
      <NumberField
        label={byRadius ? "Radius R" : "Degree of curve D"}
        unit={byRadius ? "m" : "deg"}
        value={s.value}
        onChange={(value) => patch({ value })}
        hint={byRadius ? undefined : "Angle at the centre for a 20 m arc."}
      />
      <NumberField
        label="PI station, optional"
        unit="m"
        value={s.pi}
        onChange={(pi) => patch({ pi })}
        hint="In metres: 1234.56 for 1+234.56. Leave empty to skip the stations."
      />

      <Rows
        title="Curve elements"
        rows={[
          { label: "Tangent T", value: fmt(r?.tangent, 3), unit: "m" },
          { label: "Curve length L", value: fmt(r?.length, 3), unit: "m" },
          { label: "External E", value: fmt(r?.external, 3), unit: "m" },
          { label: "Radius R", value: fmt(r?.radius, 3), unit: "m" },
          { label: "Degree of curve D", value: fmt(r?.degreeOfCurve, 4), unit: "deg" },
          { label: "Middle ordinate M", value: fmt(r?.middleOrdinate, 3), unit: "m" },
          { label: "Long chord C", value: fmt(r?.longChord, 3), unit: "m" },
          { label: "PC station", value: station(r?.pcStation) },
          { label: "PT station", value: station(r?.ptStation) },
        ]}
      />

      <Basis>
        <p>
          Simple circular curve. <code>T = R tan(I/2)</code>. <code>L = R × I</code> with I in
          radians. <code>E = R (sec(I/2) − 1)</code>. <code>M = R (1 − cos(I/2))</code>.{" "}
          <code>C = 2R sin(I/2)</code>.
        </p>
        <p>
          Degree of curve on the arc basis, the angle at the centre for a 20 m arc:{" "}
          <code>D = 1145.916 / R</code>.
        </p>
        <p>
          <code>PC = PI − T</code>. <code>PT = PC + L</code>. Stations read kilometres +
          metres.
        </p>
        <p>
          Not covered: spiral transitions, compound and reversed curves, the chord basis,
          superelevation, widening and deflection angles for setting out.
        </p>
      </Basis>
    </ToolShell>
  );
}

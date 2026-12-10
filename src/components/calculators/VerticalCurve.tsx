"use client";

import { elevationOnCurve, formatStation, verticalCurve } from "@/lib/calc/curves";
import { fmt, parseNum, parseOptional } from "@/lib/format";
import { useToolState } from "@/lib/store";
import { NumberField } from "../ui/NumberField";
import { Basis, ResultHero, Rows } from "../ui/Result";
import { FieldRow, ToolShell } from "../ui/ToolShell";

const KEY = "survey-vertical-curve";
const DEFAULTS = {
  g1: "3",
  g2: "-2",
  length: "200",
  pviStation: "1000",
  pviElevation: "50",
  query: "",
};

/** Sheds decimals as the figure grows, so three figures fit a 320 px screen. */
function heroFigure(value: number | null | undefined, digits: number): string {
  let places = digits;
  while (places > 0 && fmt(value, places).length > 8) places -= 1;
  return fmt(value, places);
}

/** The same for a station: 12+345.67 drops to 12+345.7. */
function heroStation(metres: number): string {
  let places = 2;
  while (places > 0 && formatStation(metres, places).length > 8) places -= 1;
  return formatStation(metres, places);
}

const station = (metres: number | null | undefined) =>
  metres == null ? fmt(null) : formatStation(metres);

export function VerticalCurve() {
  const [s, patch, reset] = useToolState(KEY, DEFAULTS);

  const g1 = parseNum(s.g1);
  const g2 = parseNum(s.g2);
  const r = verticalCurve({
    g1,
    g2,
    length: parseNum(s.length),
    pviStation: parseNum(s.pviStation),
    pviElevation: parseNum(s.pviElevation),
  });
  const turning = r?.turning ?? null;
  const pointName = r?.kind === "sag" ? "Low point" : "High point";

  const query = parseOptional(s.query);
  const queryElevation = r && query != null ? elevationOnCurve(r, query) : null;
  const queryOffCurve = r != null && query != null && queryElevation == null;

  let note: string | null = null;
  if (!r) {
    note =
      Number.isFinite(g1) && g1 === g2
        ? "The two grades are equal, so there is no curve."
        : "Enter both grades, the curve length and the PVI.";
  } else if (!turning) {
    note = `Both grades ${g1 > 0 ? "rise" : "fall"}, so the curve has no high or low point.`;
  }

  return (
    <ToolShell
      title="Vertical curve"
      path="/survey/vertical-curve/"
      storeKey={KEY}
      state={s}
      onReset={reset}
      summary={
        r &&
        `${r.kind === "crest" ? "Crest" : "Sag"} curve, ${s.g1}% to ${s.g2}% over ${fmt(r.length, 2)} m: K ${fmt(r.k, 2)}` +
          (turning
            ? `, ${pointName.toLowerCase()} ${fmt(turning.elevation, 3)} m at ${formatStation(turning.station)}`
            : "")
      }
      hero={
        <ResultHero
          values={[
            { label: pointName, value: heroFigure(turning?.elevation, 3), unit: "m" },
            { label: "Station", value: turning ? heroStation(turning.station) : fmt(null) },
            { label: "K", value: heroFigure(r?.k, 2), unit: "m per %" },
          ]}
          note={note}
        />
      }
    >
      <p className="text-ink-2">
        Grades in percent, rising positive. Stations in metres: 1234.56 for 1+234.56.
      </p>
      <FieldRow>
        <NumberField
          label="Grade in g1, %"
          allowNegative
          value={s.g1}
          onChange={(value) => patch({ g1: value })}
        />
        <NumberField
          label="Grade out g2, %"
          allowNegative
          value={s.g2}
          onChange={(value) => patch({ g2: value })}
        />
      </FieldRow>
      <NumberField
        label="Curve length L"
        unit="m"
        value={s.length}
        onChange={(length) => patch({ length })}
        hint="Measured horizontally, half on each side of the PVI."
      />
      <NumberField
        label="PVI station"
        unit="m"
        value={s.pviStation}
        onChange={(pviStation) => patch({ pviStation })}
      />
      <NumberField
        label="PVI elevation"
        unit="m"
        allowNegative
        value={s.pviElevation}
        onChange={(pviElevation) => patch({ pviElevation })}
      />
      <NumberField
        label="Elevation at station, optional"
        unit="m"
        value={s.query}
        onChange={(value) => patch({ query: value })}
        hint={
          r
            ? `Any station from ${formatStation(r.pvc.station)} to ${formatStation(r.pvt.station)}.`
            : undefined
        }
        error={
          r && queryOffCurve
            ? `Off the curve. Enter ${fmt(r.pvc.station, 2, false)} to ${fmt(r.pvt.station, 2, false)}.`
            : null
        }
      />

      <Rows
        title="Curve"
        rows={[
          {
            label: "Curve type",
            value: r ? (r.kind === "crest" ? "Crest" : "Sag") : fmt(null),
          },
          { label: "Grade change A", value: fmt(r?.gradeChange, 2), unit: "%" },
          { label: "PVC station", value: station(r?.pvc.station) },
          { label: "PVC elevation", value: fmt(r?.pvc.elevation, 3), unit: "m" },
          { label: "PVT station", value: station(r?.pvt.station) },
          { label: "PVT elevation", value: fmt(r?.pvt.elevation, 3), unit: "m" },
          { label: `${pointName} station`, value: station(turning?.station) },
          { label: `${pointName} elevation`, value: fmt(turning?.elevation, 3), unit: "m" },
          {
            label:
              query != null && queryElevation != null
                ? `Elevation at ${formatStation(query)}`
                : "Elevation at the station",
            value: fmt(queryElevation, 3),
            unit: "m",
          },
        ]}
      />

      <Basis>
        <p>
          Symmetrical parabola with equal tangents. <code>A = g2 − g1</code> in percent: a crest
          when A is negative, a sag when positive.
        </p>
        <p>
          <code>PVC = PVI − L/2</code> at <code>PVI elevation − g1/100 × L/2</code>.{" "}
          <code>PVT = PVI + L/2</code> at <code>PVI elevation + g2/100 × L/2</code>.
        </p>
        <p>
          At a distance x from the PVC:{" "}
          <code>y = PVC elevation + (g1/100) x + (A / (200 L)) x²</code>.
        </p>
        <p>
          The high or low point is where the grade passes zero: <code>x = −g1 L / A</code>. It
          is on the curve only when the two grades do not share a sign.
        </p>
        <p>
          <code>K = L / |A|</code>, metres of curve for each percent of grade change.
        </p>
        <p>
          Not covered: unsymmetrical curves, sight distance and minimum K for the design speed,
          and drainage on flat sags.
        </p>
      </Basis>
    </ToolShell>
  );
}

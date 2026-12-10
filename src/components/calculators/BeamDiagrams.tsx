"use client";

import type { PointerEvent } from "react";
import { sampleAt, type BeamResult } from "@/lib/calc/beam";
import { fmt } from "@/lib/format";

const WIDTH = 320;
const PAD = 6;
const PLOT = WIDTH - 2 * PAD;

interface BeamDiagramsProps {
  span: number;
  udl: number;
  point: { P: number; a: number } | null;
  result: BeamResult;
  /** Reading position as a fraction of the span. */
  cursor: number;
  onCursor: (fraction: number) => void;
}

/** Load sketch, shear diagram and moment diagram on one shared span axis. */
export function BeamDiagrams({ span, udl, point, result, cursor, onCursor }: BeamDiagramsProps) {
  const toX = (x: number) => PAD + (x / span) * PLOT;
  const cursorX = toX(cursor * span);
  const here = sampleAt(result.samples, cursor * span);

  const scrub = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const scale = box.width / WIDTH;
    const fraction = (event.clientX - box.left - PAD * scale) / (PLOT * scale);
    onCursor(Math.min(1, Math.max(0, fraction)));
  };

  return (
    <section>
      <h2 className="mb-1 text-label font-bold uppercase tracking-[0.05em]">Diagrams</h2>
      {/* Drag or hover to read; pan-y keeps vertical page scrolling with the browser. */}
      <div
        className="touch-pan-y rounded-md border-2 border-line-soft p-2"
        onPointerDown={scrub}
        onPointerMove={scrub}
      >
        <LoadSketch toX={toX} span={span} udl={udl} point={point} />
        <Curve
          title="Shear force V"
          label={`Shear force diagram. Largest shear ${fmt(result.Vmax, 1)} kilonewtons.`}
          xs={result.samples.x.map(toX)}
          values={result.samples.V}
          cursorX={cursorX}
          cursorValue={here.V}
          positiveDown={false}
        />
        <Curve
          title="Bending moment M, sagging drawn below"
          label={`Bending moment diagram. Largest moment ${fmt(result.Mmax, 1)} kilonewton metres at ${fmt(result.xM, 2)} metres.`}
          xs={result.samples.x.map(toX)}
          values={result.samples.M}
          cursorX={cursorX}
          cursorValue={here.M}
          positiveDown
        />
      </div>

      <label className="mt-2 block text-label font-semibold" htmlFor="beam-cursor">
        Read the diagrams at
      </label>
      <input
        id="beam-cursor"
        type="range"
        className="range"
        min={0}
        max={1000}
        step={1}
        value={Math.round(cursor * 1000)}
        onChange={(event) => onCursor(Number(event.target.value) / 1000)}
        aria-valuetext={`${fmt(cursor * span, 2)} metres from the left support`}
      />
      <dl className="grid grid-cols-3 gap-2 border-y-2 border-line py-2 text-center">
        {[
          { label: "x", value: fmt(cursor * span, 2), unit: "m" },
          { label: "V", value: fmt(here.V, 1), unit: "kN" },
          { label: "M", value: fmt(here.M, 1), unit: "kN·m" },
        ].map((item) => (
          <div key={item.label} className="min-w-0">
            <dt className="text-label font-semibold text-ink-2">{item.label}</dt>
            <dd className="font-mono text-control font-semibold tabular-nums">
              {item.value}
              <span className="ml-1 font-sans text-caption text-ink-2">{item.unit}</span>
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function LoadSketch({
  toX,
  span,
  udl,
  point,
}: {
  toX: (x: number) => number;
  span: number;
  udl: number;
  point: { P: number; a: number } | null;
}) {
  const beamY = 44;
  const left = toX(0);
  const right = toX(span);
  const ticks = Array.from({ length: 13 }, (_, i) => left + ((right - left) * i) / 12);
  const parts = [
    udl > 0 ? `${fmt(udl, 1)} kN/m uniform load` : null,
    point ? `${fmt(point.P, 1)} kN point load at ${fmt(point.a, 2)} m` : null,
  ].filter(Boolean);

  return (
    <svg
      viewBox={`0 0 ${WIDTH} 62`}
      role="img"
      aria-label={`Simply supported beam, span ${fmt(span, 2)} m, ${parts.join(" and ")}.`}
      className="block w-full text-ink"
    >
      {udl > 0 && (
        <g stroke="currentColor" strokeWidth={1.25} fill="none">
          <path d={`M${left} 28H${right}`} />
          {ticks.map((x) => (
            <path key={x} d={`M${x} 28V${beamY - 3}M${x - 2.5} ${beamY - 7}L${x} ${beamY - 3}L${x + 2.5} ${beamY - 7}`} />
          ))}
        </g>
      )}
      {point && (
        <path
          d={`M${toX(point.a)} 4V${beamY - 3}M${toX(point.a) - 5} ${beamY - 11}L${toX(point.a)} ${beamY - 3}L${toX(point.a) + 5} ${beamY - 11}`}
          stroke="currentColor"
          strokeWidth={2.5}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
      )}
      <path d={`M${left} ${beamY}H${right}`} stroke="currentColor" strokeWidth={4} />
      {/* Pin on the left, roller on the right. */}
      <path d={`M${left} ${beamY + 2}l-6 10h12z`} fill="currentColor" />
      <path d={`M${right} ${beamY + 2}l-6 10h12z`} fill="currentColor" />
      <path d={`M${right - 8} ${beamY + 15}h16`} stroke="currentColor" strokeWidth={2} />
    </svg>
  );
}

function Curve({
  title,
  label,
  xs,
  values,
  cursorX,
  cursorValue,
  positiveDown,
}: {
  title: string;
  label: string;
  xs: number[];
  values: number[];
  cursorX: number;
  cursorValue: number;
  positiveDown: boolean;
}) {
  const height = 84;
  const top = 8;
  const plot = height - 2 * top;
  const max = Math.max(0, ...values);
  const min = Math.min(0, ...values);
  const range = max - min || 1;
  const toY = (value: number) =>
    top + (positiveDown ? (value - min) / range : (max - value) / range) * plot;

  const zero = toY(0);
  const line = xs.map((x, i) => `${i === 0 ? "M" : "L"}${x.toFixed(2)} ${toY(values[i]).toFixed(2)}`).join("");
  const area = `M${xs[0].toFixed(2)} ${zero.toFixed(2)}${line.replace(/^M/, "L")}L${xs[xs.length - 1].toFixed(2)} ${zero.toFixed(2)}Z`;

  return (
    <figure className="mt-2">
      <figcaption className="text-caption font-semibold text-ink-2">{title}</figcaption>
      <svg viewBox={`0 0 ${WIDTH} ${height}`} role="img" aria-label={label} className="block w-full text-ink">
        <path d={area} fill="currentColor" opacity={0.14} />
        <path d={`M${xs[0]} ${zero}H${xs[xs.length - 1]}`} stroke="currentColor" strokeWidth={1} opacity={0.55} />
        <path d={line} fill="none" stroke="currentColor" strokeWidth={2} strokeLinejoin="round" />
        <path d={`M${cursorX} 2V${height - 2}`} stroke="currentColor" strokeWidth={1.5} strokeDasharray="3 3" />
        <circle cx={cursorX} cy={toY(cursorValue)} r={5} fill="currentColor" stroke="var(--bg)" strokeWidth={2} />
      </svg>
    </figure>
  );
}

"use client";

import { Minus, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { endAreaVolume, gridVolume, type VolumeResult } from "@/lib/calc/earthwork";
import { fmt, parseNum, parseOptional } from "@/lib/format";
import { useToolState } from "@/lib/store";
import { Button } from "../ui/Button";
import { NumberField } from "../ui/NumberField";
import { Basis, ResultHero, Rows } from "../ui/Result";
import { Segmented } from "../ui/Segmented";
import { FieldRow, ToolShell } from "../ui/ToolShell";

type Method = "end-area" | "grid";

interface StationRow {
  chainage: string;
  cut: string;
  fill: string;
}

const KEY = "earthwork-cut-fill";
const DEFAULTS = {
  method: "end-area" as Method,
  stations: [
    { chainage: "0", cut: "12.5", fill: "0" },
    { chainage: "20", cut: "8.2", fill: "1.5" },
    { chainage: "40", cut: "0", fill: "6.4" },
  ] as StationRow[],
  spacingX: "10",
  spacingY: "10",
  /** Cut depth at each grid corner, rows by columns. Minus is fill. */
  depths: [
    ["1.20", "0.80", "0.30"],
    ["0.60", "0.10", "-0.40"],
    ["0.00", "-0.50", "-0.90"],
  ] as string[][],
};

const METHODS: { value: Method; label: string; detail: string }[] = [
  { value: "end-area", label: "End area", detail: "sections" },
  { value: "grid", label: "Grid", detail: "spot levels" },
];

const MIN_CORNERS = 2;
const MAX_CORNERS = 6;

export function CutFillCalculator() {
  const [s, patch, reset] = useToolState(KEY, DEFAULTS);
  const [selected, setSelected] = useState<[number, number]>([0, 0]);

  const stations = s.stations.map((row) => ({
    chainage: parseNum(row.chainage),
    cut: parseOptional(row.cut) ?? 0,
    fill: parseOptional(row.fill) ?? 0,
  }));
  const endArea = endAreaVolume(stations);
  const grid = gridVolume(
    s.depths.map((row) => row.map(parseNum)),
    parseNum(s.spacingX),
    parseNum(s.spacingY),
  );
  const r: VolumeResult | null = s.method === "end-area" ? endArea : grid;

  const note = r
    ? null
    : s.method === "end-area"
      ? "Enter two or more stations with rising chainage."
      : "Enter the grid spacing and a depth at every corner.";

  return (
    <ToolShell
      title="Cut & fill volumes"
      path="/earthwork/cut-fill/"
      storeKey={KEY}
      state={s}
      onReset={() => {
        reset();
        setSelected([0, 0]);
      }}
      summary={
        r &&
        `${s.method === "end-area" ? "End area" : "Grid"}: cut ${fmt(r.cut, 1)} m³, fill ${fmt(r.fill, 1)} m³`
      }
      hero={
        <ResultHero
          values={[
            { label: "Cut", value: fmt(r?.cut, 1), unit: "m³" },
            { label: "Fill", value: fmt(r?.fill, 1), unit: "m³" },
            {
              label: r && r.net < 0 ? "Net fill" : "Net cut",
              value: r ? fmt(Math.abs(r.net), 1) : fmt(null),
              unit: "m³",
            },
          ]}
          note={note}
        />
      }
    >
      <Segmented
        legend="Method"
        value={s.method}
        options={METHODS}
        onChange={(method) => patch({ method })}
      />

      {s.method === "end-area" ? (
        <EndAreaInputs
          rows={s.stations}
          onChange={(next) => patch({ stations: next })}
          segments={endArea?.segments ?? null}
        />
      ) : (
        <GridInputs
          depths={s.depths}
          spacingX={s.spacingX}
          spacingY={s.spacingY}
          selected={selected}
          onSelect={setSelected}
          onChange={patch}
        />
      )}

      <Basis>
        {s.method === "end-area" ? (
          <>
            <p>
              Average end area: <code>V = (A1 + A2) / 2 × L</code> between each pair of stations,
              summed for cut and for fill.
            </p>
            <p>
              The method overstates volume where sections change quickly. Add stations at
              changes of ground or formation. Bulking and compaction factors are not applied.
            </p>
          </>
        ) : (
          <>
            <p>
              Grid method. Each cell takes <code>area × mean corner depth</code>. A cell with
              both cut and fill is split by <code>area × (Σh)² / (4 × Σ|h|)</code>.
            </p>
            <p>
              Depth = existing level − design level. Plus is cut, minus is fill. Use a tighter
              grid on broken ground. Bulking and compaction factors are not applied.
            </p>
          </>
        )}
      </Basis>
    </ToolShell>
  );
}

function EndAreaInputs({
  rows,
  onChange,
  segments,
}: {
  rows: StationRow[];
  onChange: (rows: StationRow[]) => void;
  segments: { length: number; cut: number; fill: number }[] | null;
}) {
  const update = (index: number, change: Partial<StationRow>) =>
    onChange(rows.map((row, i) => (i === index ? { ...row, ...change } : row)));

  const add = () => {
    const last = parseNum(rows[rows.length - 1]?.chainage ?? "");
    const previous = parseNum(rows[rows.length - 2]?.chainage ?? "");
    const step = last - previous > 0 ? last - previous : 20;
    onChange([
      ...rows,
      { chainage: Number.isFinite(last) ? String(last + step) : "", cut: "", fill: "" },
    ]);
  };

  return (
    <>
      <ol className="flex flex-col gap-3">
        {rows.map((row, index) => {
          const chainage = parseNum(row.chainage);
          const previous = index > 0 ? parseNum(rows[index - 1].chainage) : -Infinity;
          const outOfOrder = Number.isFinite(chainage) && chainage <= previous;
          return (
            <li key={index} className="rounded-md border-2 border-line-soft p-3">
              <div className="mb-2 flex min-h-11 items-center justify-between gap-2">
                <h2 className="text-label font-bold">Station {index + 1}</h2>
                {rows.length > 2 && (
                  <button
                    type="button"
                    onClick={() => onChange(rows.filter((_, i) => i !== index))}
                    aria-label={`Remove station ${index + 1}`}
                    className="flex size-11 items-center justify-center rounded-md border-2 border-line active:bg-surface"
                  >
                    <Trash2 aria-hidden="true" className="size-5" />
                  </button>
                )}
              </div>
              <div className="grid grid-cols-3 items-start gap-2">
                <NumberField
                  dense
                  label="Chainage, m"
                  value={row.chainage}
                  onChange={(value) => update(index, { chainage: value })}
                  error={outOfOrder ? "Must rise." : null}
                />
                <NumberField
                  dense
                  label="Cut, m²"
                  value={row.cut}
                  onChange={(cut) => update(index, { cut })}
                />
                <NumberField
                  dense
                  label="Fill, m²"
                  value={row.fill}
                  onChange={(fill) => update(index, { fill })}
                />
              </div>
            </li>
          );
        })}
      </ol>
      <Button onClick={add} icon={<Plus aria-hidden="true" className="size-5" />}>
        Add station
      </Button>

      {segments && (
        <Rows
          title="Between stations"
          rows={segments.map((segment, index) => ({
            label: `${index + 1} to ${index + 2}, ${fmt(segment.length, 1)} m`,
            value: `${fmt(segment.cut, 1)} / ${fmt(segment.fill, 1)}`,
            unit: "cut / fill m³",
          }))}
        />
      )}
    </>
  );
}

function GridInputs({
  depths,
  spacingX,
  spacingY,
  selected,
  onSelect,
  onChange,
}: {
  depths: string[][];
  spacingX: string;
  spacingY: string;
  selected: [number, number];
  onSelect: (cell: [number, number]) => void;
  onChange: (change: { depths?: string[][]; spacingX?: string; spacingY?: string }) => void;
}) {
  const rowCount = depths.length;
  const columnCount = depths[0]?.length ?? 0;
  const row = Math.min(selected[0], rowCount - 1);
  const column = Math.min(selected[1], columnCount - 1);

  const resize = (rows: number, columns: number) =>
    onChange({
      depths: Array.from({ length: rows }, (_, r) =>
        Array.from({ length: columns }, (_, c) => depths[r]?.[c] ?? ""),
      ),
    });

  const setDepth = (value: string) =>
    onChange({
      depths: depths.map((line, r) =>
        r === row ? line.map((cell, c) => (c === column ? value : cell)) : line,
      ),
    });

  const next = () => {
    const index = row * columnCount + column + 1;
    if (index < rowCount * columnCount) {
      onSelect([Math.floor(index / columnCount), index % columnCount]);
    }
  };

  return (
    <>
      <FieldRow>
        <NumberField
          label="Spacing across"
          unit="m"
          value={spacingX}
          onChange={(value) => onChange({ spacingX: value })}
        />
        <NumberField
          label="Spacing down"
          unit="m"
          value={spacingY}
          onChange={(value) => onChange({ spacingY: value })}
        />
      </FieldRow>
      <FieldRow>
        <Stepper
          label="Corners across"
          value={columnCount}
          onChange={(columns) => resize(rowCount, columns)}
        />
        <Stepper label="Corners down" value={rowCount} onChange={(rows) => resize(rows, columnCount)} />
      </FieldRow>

      <fieldset>
        <legend className="mb-1.5 text-label font-semibold">
          Corner depths, m. Tap a corner to edit it.
        </legend>
        <div
          className="grid gap-1.5"
          style={{ gridTemplateColumns: `repeat(${columnCount}, minmax(0, 1fr))` }}
        >
          {depths.map((line, r) =>
            line.map((cell, c) => {
              const value = parseNum(cell);
              const active = r === row && c === column;
              const kind = Number.isNaN(value) ? "" : value > 0 ? "Cut" : value < 0 ? "Fill" : "Level";
              return (
                <button
                  key={`${r}-${c}`}
                  type="button"
                  aria-pressed={active}
                  aria-label={`Row ${r + 1}, column ${c + 1}: ${
                    Number.isNaN(value) ? "empty" : `${kind} ${fmt(Math.abs(value), 2)} metres`
                  }`}
                  onClick={() => onSelect([r, c])}
                  className={`flex min-h-14 flex-col items-center justify-center rounded-md border-2 border-line px-0.5 transition-transform duration-100 active:scale-95 ${
                    active ? "bg-ink text-bg" : ""
                  }`}
                >
                  <span className="text-caption font-bold">{kind || "Empty"}</span>
                  <span className="font-mono text-label font-bold tabular-nums">
                    {Number.isNaN(value) ? fmt(null) : fmt(Math.abs(value), 2)}
                  </span>
                </button>
              );
            }),
          )}
        </div>
      </fieldset>

      <NumberField
        label={`Depth at row ${row + 1}, column ${column + 1}`}
        unit="m"
        allowNegative
        value={depths[row]?.[column] ?? ""}
        onChange={setDepth}
        enterKeyHint="next"
        onEnter={next}
        hint="Existing level minus design level. Plus is cut, minus is fill. Use ± for fill."
      />
    </>
  );
}

function Stepper({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
}) {
  return (
    <div role="group" aria-label={label}>
      <p className="mb-1.5 text-label font-semibold">{label}</p>
      <div className="flex h-14 items-stretch overflow-hidden rounded-md border-2 border-line">
        <button
          type="button"
          onClick={() => onChange(value - 1)}
          disabled={value <= MIN_CORNERS}
          aria-label={`Fewer ${label.toLowerCase()}`}
          className="flex w-14 shrink-0 items-center justify-center border-r-2 border-line-soft active:bg-surface disabled:text-line-soft"
        >
          <Minus aria-hidden="true" className="size-5" />
        </button>
        <output className="flex flex-1 items-center justify-center font-mono text-input font-bold">
          {value}
        </output>
        <button
          type="button"
          onClick={() => onChange(value + 1)}
          disabled={value >= MAX_CORNERS}
          aria-label={`More ${label.toLowerCase()}`}
          className="flex w-14 shrink-0 items-center justify-center border-l-2 border-line-soft active:bg-surface disabled:text-line-soft"
        >
          <Plus aria-hidden="true" className="size-5" />
        </button>
      </div>
    </div>
  );
}

"use client";

import { Plus, Trash2 } from "lucide-react";
import { lumberTally } from "@/lib/calc/units";
import { fmt, parseNum, parseOptional } from "@/lib/format";
import { useToolState } from "@/lib/store";
import { Button } from "../ui/Button";
import { NumberField } from "../ui/NumberField";
import { Basis, ResultHero, Rows } from "../ui/Result";
import { ToolShell } from "../ui/ToolShell";

interface Line {
  thickness: string;
  width: string;
  length: string;
  pieces: string;
}

const KEY = "units-board-feet";
const DEFAULTS: { lines: Line[]; price: string } = {
  lines: [{ thickness: "2", width: "4", length: "12", pieces: "10" }],
  price: "",
};

/** Sheds decimals as the figure grows, so three figures fit a 320 px screen. */
function heroFigure(value: number | null | undefined, digits: number): string {
  let places = digits;
  while (places > 0 && fmt(value, places).length > 8) places -= 1;
  return fmt(value, places);
}

export function BoardFeet() {
  const [s, patch, reset] = useToolState(KEY, DEFAULTS);

  const r = lumberTally(
    s.lines.map((line) => ({
      thickness: parseNum(line.thickness),
      width: parseNum(line.width),
      length: parseNum(line.length),
      pieces: parseNum(line.pieces),
    })),
    parseOptional(s.price),
  );
  const cost = r?.cost ?? null;

  const update = (index: number, change: Partial<Line>) =>
    patch({ lines: s.lines.map((line, i) => (i === index ? { ...line, ...change } : line)) });
  const remove = (index: number) => patch({ lines: s.lines.filter((_, i) => i !== index) });
  const add = () => {
    const last = s.lines[s.lines.length - 1];
    patch({
      lines: [
        ...s.lines,
        {
          thickness: last?.thickness ?? "2",
          width: last?.width ?? "4",
          length: "",
          pieces: "",
        },
      ],
    });
  };

  return (
    <ToolShell
      title="Board feet"
      path="/units/board-feet/"
      storeKey={KEY}
      state={s}
      onReset={reset}
      summary={
        r
          ? `${s.lines.length} lumber ${s.lines.length === 1 ? "line" : "lines"}: ${fmt(r.boardFeet, 2)} bd ft, ${fmt(r.volume, 3)} m³` +
            (cost != null ? `, ₱${fmt(cost, 2)}` : "")
          : null
      }
      hero={
        <ResultHero
          values={[
            { label: "Total", value: heroFigure(r?.boardFeet, 2), unit: "bd ft" },
            { label: "Volume", value: heroFigure(r?.volume, 3), unit: "m³" },
            { label: "Cost", value: cost != null ? `₱${heroFigure(cost, 2)}` : fmt(null) },
          ]}
          note={r ? null : "Enter a size, a length and the number of pieces."}
        />
      }
    >
      <ol className="flex flex-col gap-3">
        {s.lines.map((line, index) => {
          const subtotal = r?.lines[index];
          return (
            <li key={index} className="rounded-md border-2 border-line-soft p-3">
              <div className="mb-2 flex min-h-11 items-center justify-between gap-2">
                <h2 className="text-label font-bold">Line {index + 1}</h2>
                <p className="ml-auto font-mono text-control font-bold tabular-nums">
                  {subtotal != null ? `${fmt(subtotal, 2)} bd ft` : fmt(null)}
                </p>
                {s.lines.length > 1 && (
                  <button
                    type="button"
                    onClick={() => remove(index)}
                    aria-label={`Remove line ${index + 1}`}
                    className="flex size-11 shrink-0 items-center justify-center rounded-md border-2 border-line active:bg-surface"
                  >
                    <Trash2 aria-hidden="true" className="size-5" />
                  </button>
                )}
              </div>
              <div className="grid grid-cols-2 items-start gap-2">
                <NumberField
                  dense
                  label="Thickness, in"
                  value={line.thickness}
                  onChange={(thickness) => update(index, { thickness })}
                />
                <NumberField
                  dense
                  label="Width, in"
                  value={line.width}
                  onChange={(width) => update(index, { width })}
                />
                <NumberField
                  dense
                  label="Length, ft"
                  value={line.length}
                  onChange={(length) => update(index, { length })}
                />
                <NumberField
                  dense
                  integer
                  label="Pieces"
                  value={line.pieces}
                  onChange={(pieces) => update(index, { pieces })}
                />
              </div>
            </li>
          );
        })}
      </ol>
      <Button onClick={add} icon={<Plus aria-hidden="true" className="size-5" />}>
        Add lumber line
      </Button>

      <NumberField
        label="Price per board foot, optional"
        unit="₱"
        value={s.price}
        onChange={(price) => patch({ price })}
        hint="Leave empty to skip the cost."
      />

      <Rows
        title="Totals"
        rows={[
          { label: "Pieces", value: fmt(r?.pieces, 0) },
          { label: "Total board feet", value: fmt(r?.boardFeet, 2), unit: "bd ft" },
          { label: "Volume", value: fmt(r?.volume, 3), unit: "m³" },
          { label: "Cost", value: cost != null ? `₱${fmt(cost, 2)}` : fmt(null) },
        ]}
      />

      <Basis>
        <p>
          <code>bd ft = thickness (in) × width (in) × length (ft) / 12 × pieces</code>.
        </p>
        <p>
          One board foot is 144 cubic inches: <code>1 bd ft = 0.002359737 m³</code>.{" "}
          <code>cost = total bd ft × price per bd ft</code>.
        </p>
        <p>
          Lumber in the Philippines is sold by the board foot using nominal sizes. Dressed
          stock measures less than its nominal size but is charged at the nominal size.
        </p>
        <p>
          Not covered: wastage and offcuts, and prices quoted per piece or per cubic metre.
        </p>
      </Basis>
    </ToolShell>
  );
}

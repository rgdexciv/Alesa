"use client";

import { Plus, Trash2 } from "lucide-react";
import { BAR_DIAMETERS, barArea, barSchedule, barUnitWeight } from "@/lib/calc/rebar";
import { fmt, parseNum } from "@/lib/format";
import { useToolState } from "@/lib/store";
import { Button } from "../ui/Button";
import { NumberField } from "../ui/NumberField";
import { Basis, ResultHero, Rows } from "../ui/Result";
import { SelectField } from "../ui/SelectField";
import { ToolShell } from "../ui/ToolShell";

interface Line {
  diameter: string;
  length: string;
  count: string;
}

const KEY = "structural-rebar";
const DEFAULTS: { lines: Line[] } = {
  lines: [{ diameter: "12", length: "12", count: "10" }],
};

const DIAMETERS = BAR_DIAMETERS.map((d) => ({ value: String(d), label: `${d} mm` }));

export function RebarWeight() {
  const [s, patch, reset] = useToolState(KEY, DEFAULTS);

  const r = barSchedule(
    s.lines.map((line) => ({
      diameter: parseNum(line.diameter),
      length: parseNum(line.length),
      count: parseNum(line.count),
    })),
  );
  const hasWeight = r.totalKg > 0;

  const update = (index: number, change: Partial<Line>) =>
    patch({ lines: s.lines.map((line, i) => (i === index ? { ...line, ...change } : line)) });
  const remove = (index: number) => patch({ lines: s.lines.filter((_, i) => i !== index) });
  const add = () => {
    const last = s.lines[s.lines.length - 1];
    patch({ lines: [...s.lines, { diameter: last?.diameter ?? "12", length: "", count: "" }] });
  };

  return (
    <ToolShell
      title="Rebar weight"
      path="/structural/rebar/"
      storeKey={KEY}
      state={s}
      onReset={reset}
      summary={
        hasWeight
          ? `${s.lines.length} bar ${s.lines.length === 1 ? "line" : "lines"}: ${fmt(r.totalKg, 1)} kg, ${fmt(r.totalTonnes, 3)} t`
          : null
      }
      hero={
        <ResultHero
          values={[
            { label: "Total weight", value: hasWeight ? fmt(r.totalKg, 1) : fmt(null), unit: "kg" },
            { label: "Tonnage", value: hasWeight ? fmt(r.totalTonnes, 3) : fmt(null), unit: "t" },
          ]}
          note={hasWeight ? null : "Enter a bar length and quantity."}
        />
      }
    >
      <ol className="flex flex-col gap-3">
        {s.lines.map((line, index) => {
          const result = r.lines[index];
          return (
            <li key={index} className="rounded-md border-2 border-line-soft p-3">
              <div className="mb-2 flex min-h-11 items-center justify-between gap-2">
                <h2 className="text-label font-bold">
                  Bar line {index + 1}
                  <span className="ml-2 font-mono font-semibold text-ink-2">
                    {fmt(result.unitWeight, 3)} kg/m
                  </span>
                </h2>
                <p className="ml-auto font-mono text-control font-bold tabular-nums">
                  {result.valid ? `${fmt(result.kg, 1)} kg` : fmt(null)}
                </p>
                {s.lines.length > 1 && (
                  <button
                    type="button"
                    onClick={() => remove(index)}
                    aria-label={`Remove bar line ${index + 1}`}
                    className="flex size-11 shrink-0 items-center justify-center rounded-md border-2 border-line active:bg-surface"
                  >
                    <Trash2 aria-hidden="true" className="size-5" />
                  </button>
                )}
              </div>
              <div className="grid grid-cols-3 items-start gap-2">
                <SelectField
                  dense
                  label="Diameter"
                  value={line.diameter}
                  options={DIAMETERS}
                  onChange={(diameter) => update(index, { diameter })}
                />
                <NumberField
                  dense
                  label="Length, m"
                  value={line.length}
                  onChange={(length) => update(index, { length })}
                />
                <NumberField
                  dense
                  integer
                  label="Quantity"
                  value={line.count}
                  onChange={(count) => update(index, { count })}
                />
              </div>
            </li>
          );
        })}
      </ol>
      <Button onClick={add} icon={<Plus aria-hidden="true" className="size-5" />}>
        Add bar line
      </Button>

      <Rows
        title="Totals"
        rows={[
          { label: "Total bar length", value: fmt(r.totalLength, 1), unit: "m" },
          { label: "Total weight", value: fmt(r.totalKg, 1), unit: "kg" },
          { label: "Tonnage", value: fmt(r.totalTonnes, 3), unit: "t" },
        ]}
      />

      <section>
        <h2 className="mb-1 text-label font-bold uppercase tracking-[0.05em]">Unit weights</h2>
        <table className="w-full border-y-2 border-line">
          <caption className="sr-only">Area and unit weight of standard bar diameters</caption>
          <thead>
            <tr className="border-b-2 border-line text-label text-ink-2">
              <th scope="col" className="py-2 text-left font-semibold">
                Bar, mm
              </th>
              <th scope="col" className="py-2 text-right font-semibold">
                Area, mm²
              </th>
              <th scope="col" className="py-2 text-right font-semibold">
                kg/m
              </th>
            </tr>
          </thead>
          <tbody className="font-mono text-control font-semibold tabular-nums">
            {BAR_DIAMETERS.map((d) => (
              <tr key={d} className="border-b border-line-soft last:border-b-0">
                <th scope="row" className="py-2.5 text-left font-bold">
                  {d}
                </th>
                <td className="py-2.5 text-right">{fmt(barArea(d), 1)}</td>
                <td className="py-2.5 text-right">{fmt(barUnitWeight(d), 3)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <Basis>
        <p>
          <code>Unit weight = π/4 × dia² × 7850 kg/m³</code>, about <code>dia² / 162</code> kg/m
          with the diameter in mm.
        </p>
        <p>
          Nominal weights. Rolling tolerance on delivered bars is a few percent, and laps, hooks
          and offcuts are extra unless you include them in the lengths.
        </p>
      </Basis>
    </ToolShell>
  );
}

"use client";

import {
  LUMBER_LENGTHS_FT,
  NOMINAL_SIZES,
  PLYWOOD_SHEET,
  PLYWOOD_THICKNESSES,
  lumberSize,
  type LumberSize,
} from "@/lib/calc/units";
import { fmt, parseNum } from "@/lib/format";
import { useToolState } from "@/lib/store";
import { Basis, ResultHero, Rows } from "../ui/Result";
import { SelectField } from "../ui/SelectField";
import { FieldRow, ToolShell } from "../ui/ToolShell";

const KEY = "units-lumber";
const DEFAULTS = { length: "12", size: "2x4" };

const sizeId = (thickness: number, width: number) => `${thickness}x${width}`;
/** Nominal size the way it is called out: 2×4. */
const nominal = (thickness: number, width: number) => `${thickness}×${width}`;
const metric = (size: LumberSize) => `${size.metricThickness} × ${size.metricWidth}`;

const LENGTHS = LUMBER_LENGTHS_FT.map((feet) => ({ value: String(feet), label: `${feet} ft` }));
const SIZES = NOMINAL_SIZES.map(([thickness, width]) => ({
  value: sizeId(thickness, width),
  label: `${nominal(thickness, width)} in`,
}));

export function LumberSizes() {
  const [s, patch, reset] = useToolState(KEY, DEFAULTS);

  const lengthFt = parseNum(s.length);
  const chosen = NOMINAL_SIZES.find(
    ([thickness, width]) => sizeId(thickness, width) === s.size,
  );
  const r = chosen ? lumberSize(chosen[0], chosen[1], lengthFt) : null;

  return (
    <ToolShell
      title="Lumber sizes"
      path="/units/lumber/"
      storeKey={KEY}
      state={s}
      onReset={reset}
      summary={
        r &&
        `${nominal(r.thickness, r.width)} at ${s.length} ft: ${fmt(r.boardFeetPerPiece, 2)} bd ft per piece, ${fmt(r.boardFeetPerMetre, 2)} bd ft per metre, ${metric(r)} mm`
      }
      hero={
        <ResultHero
          values={[
            { label: "1 piece", value: fmt(r?.boardFeetPerPiece, 2), unit: "bd ft" },
            { label: "1 metre", value: fmt(r?.boardFeetPerMetre, 2), unit: "bd ft" },
            { label: "Metric", value: r ? metric(r) : fmt(null), unit: "mm" },
          ]}
          note={r ? null : "Choose a size and a length."}
        />
      }
    >
      <FieldRow>
        <SelectField
          label="Nominal size"
          value={s.size}
          options={SIZES}
          onChange={(size) => patch({ size })}
        />
        <SelectField
          label="Length"
          value={s.length}
          options={LENGTHS}
          onChange={(length) => patch({ length })}
        />
      </FieldRow>

      <section>
        <h2 className="mb-1 text-label font-bold uppercase tracking-[0.05em]">
          Nominal sizes at {s.length} ft
        </h2>
        <table className="w-full border-y-2 border-line">
          <caption className="sr-only">
            Nominal lumber sizes with the metric size and board feet at {s.length} ft
          </caption>
          <thead>
            <tr className="border-b-2 border-line text-label text-ink-2">
              <th scope="col" className="py-2 text-left font-semibold">
                Size, in
              </th>
              <th scope="col" className="py-2 text-right font-semibold">
                Metric, mm
              </th>
              <th scope="col" className="py-2 text-right font-semibold">
                Bd ft each
              </th>
              <th scope="col" className="py-2 text-right font-semibold">
                Bd ft per m
              </th>
            </tr>
          </thead>
          <tbody className="font-mono text-control font-semibold tabular-nums">
            {NOMINAL_SIZES.map(([thickness, width]) => {
              const size = lumberSize(thickness, width, lengthFt);
              return (
                <tr
                  key={sizeId(thickness, width)}
                  className="border-b border-line-soft last:border-b-0"
                >
                  <th scope="row" className="py-2.5 text-left font-bold">
                    {nominal(thickness, width)}
                  </th>
                  <td className="whitespace-nowrap py-2.5 text-right">
                    {size ? metric(size) : fmt(null)}
                  </td>
                  <td className="py-2.5 text-right">{fmt(size?.boardFeetPerPiece, 2)}</td>
                  <td className="py-2.5 text-right">{fmt(size?.boardFeetPerMetre, 2)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>

      <Rows
        title="Plywood sheet"
        rows={[
          {
            label: "Sheet",
            value: `${PLYWOOD_SHEET.widthFt} × ${PLYWOOD_SHEET.lengthFt}`,
            unit: "ft",
          },
          {
            label: "Metric size",
            value: `${fmt(PLYWOOD_SHEET.width, 2)} × ${fmt(PLYWOOD_SHEET.length, 2)}`,
            unit: "m",
          },
          {
            label: "Area",
            value: fmt(PLYWOOD_SHEET.width * PLYWOOD_SHEET.length, 2),
            unit: "m²",
          },
          {
            label: "Size for estimates",
            value: `${fmt(PLYWOOD_SHEET.estimateWidth, 2)} × ${fmt(PLYWOOD_SHEET.estimateLength, 2)}`,
            unit: "m",
          },
          {
            label: "Area for estimates",
            value: fmt(PLYWOOD_SHEET.estimateWidth * PLYWOOD_SHEET.estimateLength, 2),
            unit: "m²",
          },
        ]}
      />

      <section>
        <h2 className="mb-1 text-label font-bold uppercase tracking-[0.05em]">
          Plywood thickness
        </h2>
        <table className="w-full border-y-2 border-line">
          <caption className="sr-only">Plywood thickness in inches and millimetres</caption>
          <thead>
            <tr className="border-b-2 border-line text-label text-ink-2">
              <th scope="col" className="py-2 text-left font-semibold">
                Thickness, in
              </th>
              <th scope="col" className="py-2 text-right font-semibold">
                Metric, mm
              </th>
            </tr>
          </thead>
          <tbody className="font-mono text-control font-semibold tabular-nums">
            {PLYWOOD_THICKNESSES.map((sheet) => (
              <tr key={sheet.mm} className="border-b border-line-soft last:border-b-0">
                <th scope="row" className="py-2.5 text-left font-bold">
                  {sheet.inches}
                </th>
                <td className="py-2.5 text-right">{sheet.mm}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <Basis>
        <p>
          Sizes are nominal, the name the piece is sold under. <code>mm = inches × 25.4</code>,
          rounded to a whole millimetre.
        </p>
        <p>
          <code>bd ft per piece = thickness × width × length / 12</code>.{" "}
          <code>bd ft per metre = thickness × width / 12 / 0.3048</code>.
        </p>
        <p>
          Dressed (S4S) lumber is thinner and narrower than nominal by about 1/4 to 1/2 inch.
          Check the actual stock before detailing to a tight fit.
        </p>
        <p>
          A plywood sheet is 1.22 × 2.44 m. Estimates commonly figure it as 1.20 × 2.40 m to
          allow for trimming.
        </p>
        <p>Not covered: dressed sizes by supplier, species, grade and moisture content.</p>
      </Basis>
    </ToolShell>
  );
}

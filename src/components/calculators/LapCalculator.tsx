"use client";

import {
  BAR_DIAMETERS,
  BOND_STRESS,
  MAX_LAP_DIAMETER,
  STEEL_GRADES,
  lapLength,
  type ConcreteGrade,
  type LapZone,
  type SteelGrade,
} from "@/lib/calc/rebar";
import { ceilTo, fmt, parseNum } from "@/lib/format";
import { useToolState } from "@/lib/store";
import { Basis, ResultHero, Rows } from "../ui/Result";
import { Segmented } from "../ui/Segmented";
import { SelectField } from "../ui/SelectField";
import { ToolShell } from "../ui/ToolShell";

const KEY = "concrete-lap";
const DEFAULTS = {
  diameter: "16",
  concrete: "M25" as ConcreteGrade,
  steel: "Fe500" as SteelGrade,
  zone: "flexural" as LapZone,
};

const DIAMETERS = BAR_DIAMETERS.map((d) => ({ value: String(d), label: String(d) }));
const CONCRETES = (Object.keys(BOND_STRESS) as ConcreteGrade[]).map((grade) => ({
  value: grade,
  label: grade,
}));
const STEELS = (Object.keys(STEEL_GRADES) as SteelGrade[]).map((grade) => ({
  value: grade,
  label: grade,
  detail: STEEL_GRADES[grade].deformed ? "deformed" : "plain",
}));
const ZONES: { value: LapZone; label: string }[] = [
  { value: "flexural", label: "Flexural tension: beams, slabs" },
  { value: "direct", label: "Direct tension: ties, hangers" },
  { value: "compression", label: "Compression: columns" },
];

/** Site figure: round up to the next 10 mm. */
const site = (mm: number) => ceilTo(mm, 10);

export function LapCalculator() {
  const [s, patch, reset] = useToolState(KEY, DEFAULTS);
  const diameter = parseNum(s.diameter);
  const r = lapLength(diameter, s.concrete, s.steel, s.zone);
  const tooLarge = r != null && !r.lapPermitted;

  return (
    <ToolShell
      title="Rebar lap lengths"
      path="/concrete/lap/"
      storeKey={KEY}
      state={s}
      onReset={reset}
      summary={
        r && `${s.diameter} mm ${s.steel} in ${s.concrete}: lap ${fmt(site(r.lap), 0, false)} mm`
      }
      hero={
        <ResultHero
          values={[
            { label: "Lap length", value: r ? fmt(site(r.lap), 0, false) : fmt(null), unit: "mm" },
            { label: "Development", value: r ? fmt(site(r.ld), 0, false) : fmt(null), unit: "mm" },
          ]}
          status={
            tooLarge
              ? {
                  tone: "bad",
                  text: `Do not lap bars over ${MAX_LAP_DIAMETER} mm. Weld or use couplers.`,
                }
              : null
          }
        />
      }
    >
      <Segmented
        legend="Bar diameter, mm"
        value={s.diameter}
        options={DIAMETERS}
        columns={4}
        onChange={(d) => patch({ diameter: d })}
      />
      <Segmented
        legend="Concrete grade"
        value={s.concrete}
        options={CONCRETES}
        onChange={(concrete) => patch({ concrete })}
      />
      <Segmented
        legend="Steel grade"
        value={s.steel}
        options={STEELS}
        columns={2}
        onChange={(steel) => patch({ steel })}
      />
      <SelectField
        label="Splice location"
        value={s.zone}
        options={ZONES}
        onChange={(zone) => patch({ zone: zone as LapZone })}
      />

      <Rows
        title="This bar"
        rows={[
          { label: "Lap, exact", value: fmt(r?.lap, 0, false), unit: "mm" },
          { label: "Lap in bar diameters", value: fmt(r?.multiple, 1), unit: "× dia" },
          { label: "Code minimum", value: fmt(r?.minimum, 0, false), unit: "mm" },
          {
            label: "Governed by",
            value: r ? (r.governedBy === "minimum" ? "Minimum" : "Bond") : fmt(null),
          },
        ]}
      />

      <section>
        <h2 className="mb-1 text-label font-bold uppercase tracking-[0.05em]">All diameters</h2>
        <table className="w-full border-y-2 border-line">
          <caption className="sr-only">
            Development and lap length for every bar diameter at the chosen grades
          </caption>
          <thead>
            <tr className="border-b-2 border-line text-label text-ink-2">
              <th scope="col" className="py-2 text-left font-semibold">
                Bar, mm
              </th>
              <th scope="col" className="py-2 text-right font-semibold">
                Ld, mm
              </th>
              <th scope="col" className="py-2 text-right font-semibold">
                Lap, mm
              </th>
            </tr>
          </thead>
          <tbody className="font-mono text-control font-semibold tabular-nums">
            {BAR_DIAMETERS.map((d) => {
              const row = lapLength(d, s.concrete, s.steel, s.zone)!;
              const current = d === diameter;
              return (
                <tr
                  key={d}
                  className={`border-b border-line-soft last:border-b-0 ${current ? "bg-surface" : ""}`}
                >
                  <th scope="row" className="py-2.5 pl-1 text-left font-bold">
                    {d}
                    {current && <span className="sr-only"> (selected)</span>}
                  </th>
                  <td className="py-2.5 text-right">{fmt(site(row.ld), 0, false)}</td>
                  <td className="py-2.5 pr-1 text-right">
                    {row.lapPermitted ? fmt(site(row.lap), 0, false) : "no lap"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>

      <Basis>
        <p>
          IS 456:2000, clauses 26.2.1 and 26.2.5. <code>Ld = dia × 0.87 fy / (4 × τbd)</code>.
        </p>
        <p>
          Bond stress τbd for plain bars in tension: M20 <code>1.2</code>, M25 <code>1.4</code>,
          M30 <code>1.5</code>, M35 <code>1.7</code>, M40 <code>1.9</code> N/mm². Deformed bars
          × 1.6. Compression × 1.25.
        </p>
        <p>
          Lap: flexural tension, the larger of Ld and 30 dia. Direct tension, the larger of 2 Ld
          and 30 dia. Compression, the larger of Ld and 24 dia. Figures are rounded up to 10 mm.
        </p>
        <p>
          Plain bars need hooks. Where two sizes meet, lap for the smaller bar. Stagger laps and
          keep them away from peak moment.
        </p>
      </Basis>
    </ToolShell>
  );
}

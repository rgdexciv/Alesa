"use client";

import {
  BAR_DIAMETERS,
  CONCRETE_STRENGTHS,
  MAX_LAP_DIAMETER,
  STEEL_GRADES,
  spliceLengths,
  type SteelGrade,
} from "@/lib/calc/rebar";
import { ceilTo, fmt, parseNum } from "@/lib/format";
import { useToolState } from "@/lib/store";
import { Basis, ResultHero, Rows } from "../ui/Result";
import { Segmented } from "../ui/Segmented";
import { SelectField } from "../ui/SelectField";
import { ToolShell } from "../ui/ToolShell";

type Splice = "B" | "A" | "compression";

const KEY = "concrete-lap-nscp";
const DEFAULTS = {
  diameter: "16",
  fc: "20.7",
  grade: "415" as SteelGrade,
  splice: "B" as Splice,
  topBar: "no" as "no" | "yes",
  spacing: "ok" as "ok" | "tight",
  coating: "none" as "none" | "epoxy",
};

const DIAMETERS = BAR_DIAMETERS.map((d) => ({ value: String(d), label: String(d) }));
const STRENGTHS = CONCRETE_STRENGTHS.map((c) => ({
  value: String(c.mpa),
  label: String(c.psi),
  detail: `${c.mpa} MPa`,
}));
const GRADES = (Object.keys(STEEL_GRADES) as SteelGrade[]).map((value) => ({
  value,
  label: value,
  detail: STEEL_GRADES[value].name,
}));
const SPLICES: { value: Splice; label: string }[] = [
  { value: "B", label: "Tension, Class B: the usual case" },
  { value: "A", label: "Tension, Class A: half the bars spliced, twice the steel needed" },
  { value: "compression", label: "Compression: column bars" },
];
const POSITIONS = [
  { value: "no" as const, label: "Other bars" },
  { value: "yes" as const, label: "Top bars", detail: "300 mm+ below" },
];
const SPACINGS = [
  { value: "ok", label: "Cover and clear spacing at least one bar diameter, with stirrups or ties" },
  { value: "tight", label: "Tighter cover or spacing, or no stirrups and spacing under two diameters" },
];
const COATINGS = [
  { value: "none" as const, label: "Uncoated" },
  { value: "epoxy" as const, label: "Epoxy" },
];

/** Site figure: round up to the next 10 mm. No thousands separator, as on drawings. */
const site = (mm: number | undefined) => (mm == null ? fmt(null) : fmt(ceilTo(mm, 10), 0, false));

export function LapCalculator() {
  const [s, patch, reset] = useToolState(KEY, DEFAULTS);

  const diameter = parseNum(s.diameter);
  const conditions = {
    fc: parseNum(s.fc),
    fy: STEEL_GRADES[s.grade].fy,
    topBar: s.topBar === "yes",
    epoxy: s.coating === "epoxy",
    wellSpaced: s.spacing === "ok",
  };
  const r = spliceLengths({ ...conditions, diameter });

  const lap = r && (s.splice === "B" ? r.lapB : s.splice === "A" ? r.lapA : r.lapCompression);
  const anchorage = r && (s.splice === "compression" ? r.ldc : r.ld);
  const tooLarge = r != null && !r.lapPermitted;

  return (
    <ToolShell
      title="Rebar lap splices"
      path="/concrete/lap/"
      storeKey={KEY}
      state={s}
      onReset={reset}
      summary={
        lap != null
          ? `${s.diameter} mm Grade ${s.grade}, f'c ${s.fc} MPa: lap ${site(lap)} mm`
          : null
      }
      hero={
        <ResultHero
          values={[
            { label: "Lap splice", value: site(lap ?? undefined), unit: "mm" },
            { label: "Development", value: site(anchorage ?? undefined), unit: "mm" },
          ]}
          status={
            tooLarge
              ? {
                  tone: "bad",
                  text: `Do not lap bars over ${MAX_LAP_DIAMETER} mm. Use mechanical couplers or welds.`,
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
        columns={5}
        onChange={(d) => patch({ diameter: d })}
      />
      <Segmented
        legend="Concrete strength f'c, psi"
        value={s.fc}
        options={STRENGTHS}
        columns={3}
        onChange={(fc) => patch({ fc })}
      />
      <Segmented
        legend="Steel grade, MPa"
        value={s.grade}
        options={GRADES}
        onChange={(grade) => patch({ grade })}
      />
      <SelectField
        label="Splice type"
        value={s.splice}
        options={SPLICES}
        onChange={(splice) => patch({ splice: splice as Splice })}
      />
      <Segmented
        legend="Bar position"
        value={s.topBar}
        options={POSITIONS}
        onChange={(topBar) => patch({ topBar })}
      />
      <SelectField
        label="Cover and spacing"
        value={s.spacing}
        options={SPACINGS}
        onChange={(spacing) => patch({ spacing: spacing as "ok" | "tight" })}
      />
      <Segmented
        legend="Bar coating"
        value={s.coating}
        options={COATINGS}
        onChange={(coating) => patch({ coating })}
      />

      <Rows
        title="This bar"
        rows={[
          { label: "Tension development ld", value: site(r?.ld), unit: "mm" },
          { label: "Tension lap, Class A", value: site(r?.lapA), unit: "mm" },
          { label: "Tension lap, Class B", value: site(r?.lapB), unit: "mm" },
          { label: "Compression lap", value: site(r?.lapCompression), unit: "mm" },
          { label: "Standard hook ldh", value: site(r?.ldh), unit: "mm" },
          {
            label: "Lap in bar diameters",
            value: lap != null ? fmt(lap / diameter, 1) : fmt(null),
            unit: "× dia",
          },
        ]}
      />

      <section>
        <h2 className="mb-1 text-label font-bold uppercase tracking-[0.05em]">All diameters</h2>
        <table className="w-full border-y-2 border-line">
          <caption className="sr-only">
            Development and lap lengths in millimetres for every bar diameter, at the chosen
            concrete, steel and conditions
          </caption>
          <thead>
            <tr className="border-b-2 border-line text-label text-ink-2">
              <th scope="col" className="py-2 text-left font-semibold">
                Bar
              </th>
              <th scope="col" className="py-2 text-right font-semibold">
                ld
              </th>
              <th scope="col" className="py-2 text-right font-semibold">
                Class B
              </th>
              <th scope="col" className="py-2 text-right font-semibold">
                Compr.
              </th>
            </tr>
          </thead>
          <tbody className="font-mono text-control font-semibold tabular-nums">
            {BAR_DIAMETERS.map((d) => {
              const row = spliceLengths({ ...conditions, diameter: d });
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
                  <td className="py-2.5 text-right">{site(row?.ld)}</td>
                  <td className="py-2.5 text-right">{row?.lapPermitted ? site(row.lapB) : "no lap"}</td>
                  <td className="py-2.5 pr-1 text-right">
                    {row?.lapPermitted ? site(row.lapCompression) : "no lap"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>

      <Basis>
        <p>
          NSCP 2015, Chapter 4 (ACI 318-14 sections 25.4 and 25.5), normal-weight concrete.
        </p>
        <p>
          Tension development, with good cover and spacing:{" "}
          <code>ld = fy·ψt·ψe / (2.1·√f&apos;c) × dia</code> for bars up to 20 mm and{" "}
          <code>/ (1.7·√f&apos;c)</code> for 25 mm and larger. With tighter cover or spacing the
          divisors become <code>1.4</code> and <code>1.1</code>. Top bars ψt = 1.3. Epoxy ψe =
          1.5. Their product is capped at 1.7.
        </p>
        <p>
          Tension lap: Class A = <code>1.0 ld</code>, Class B = <code>1.3 ld</code>, never under
          300 mm. Use Class B unless half or fewer of the bars are spliced at one place and the
          steel provided is at least twice what analysis needs.
        </p>
        <p>
          Compression lap: <code>0.071·fy × dia</code> up to 420 MPa,{" "}
          <code>(0.13·fy − 24) × dia</code> above, one third longer when f&apos;c is under
          21 MPa, never under 300 mm. Figures are rounded up to 10 mm.
        </p>
        <p>
          Where two sizes meet, use the larger of the big bar&apos;s development length and the
          small bar&apos;s lap. In special moment frames (most buildings in Seismic Zone 4), lap
          splices are not allowed in joints or within twice the member depth from the joint
          face, and must be enclosed by closely spaced hoops. Follow the structural plans.
        </p>
      </Basis>
    </ToolShell>
  );
}

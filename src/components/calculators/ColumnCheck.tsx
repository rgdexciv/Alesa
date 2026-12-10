"use client";

import { columnAxial, type ColumnType } from "@/lib/calc/rc";
import {
  columnCheck,
  columnLayers,
  interactionCurve,
  type InteractionPoint,
} from "@/lib/calc/rc-advanced";
import { STEEL_GRADES, type SteelGrade } from "@/lib/calc/rebar";
import { fmt, parseNum, parseOptional } from "@/lib/format";
import { useToolState } from "@/lib/store";
import { NumberField } from "../ui/NumberField";
import { Basis, ResultHero, Rows, type HeroStatus } from "../ui/Result";
import { Segmented } from "../ui/Segmented";
import { SelectField } from "../ui/SelectField";
import { FieldRow, ToolShell } from "../ui/ToolShell";
import { BAR_OPTIONS, FC_OPTIONS, FY_OPTIONS } from "./design-options";

const KEY = "design-column";
const DEFAULTS = {
  type: "tied" as ColumnType,
  width: "400",
  depth: "400",
  diameter: "400",
  faceBars: "3",
  sideBars: "1",
  barCount: "8",
  barDiameter: "20",
  tieDiameter: "10",
  cover: "40",
  fc: "27.6",
  fy: "415" as SteelGrade,
  Pu: "",
  Mu: "",
};

const TYPES: { value: ColumnType; label: string; detail: string }[] = [
  { value: "tied", label: "Tied", detail: "rectangular" },
  { value: "spiral", label: "Spiral", detail: "round" },
];
const TIES = BAR_OPTIONS.filter((o) => Number(o.value) <= 12);

export function ColumnCheck() {
  const [s, patch, reset] = useToolState(KEY, DEFAULTS);

  const tied = s.type === "tied";
  const width = parseNum(s.width);
  const depth = parseNum(s.depth);
  const diameter = parseNum(s.diameter);
  const bar = Number(s.barDiameter);
  const tie = Number(s.tieDiameter);
  const fc = Number(s.fc);
  const fy = STEEL_GRADES[s.fy].fy;
  const faceBars = parseNum(s.faceBars);
  const sideBars = parseOptional(s.sideBars) ?? 0;
  const barCount = tied ? 2 * faceBars + 2 * sideBars : parseNum(s.barCount);

  const Ag = tied ? width * depth : (Math.PI / 4) * diameter * diameter;
  const least = tied ? Math.min(width, depth) : diameter;
  const r = columnAxial(s.type, Ag, least, barCount, bar, tie, fc, fy);

  const Pu = parseOptional(s.Pu);
  const Mu = parseOptional(s.Mu);
  const edge = parseNum(s.cover) + tie + bar / 2;
  const section =
    tied && r && faceBars >= 2 && edge > 0 && edge < depth / 2
      ? { b: width, h: depth, fc, fy, layers: columnLayers(depth, edge, faceBars, sideBars, bar) }
      : null;
  const curve = section ? interactionCurve(section) : null;
  const check = section && (Pu != null || Mu != null) ? columnCheck(section, Pu ?? 0, Mu ?? 0) : null;
  // Spiral columns, and tied ones with no loads, fall back to the axial cap.
  const ratio = check ? check.ratio : r && Pu != null ? Pu / r.phiPn : null;

  let status: HeroStatus | null = null;
  if (r) {
    const problems = [
      r.ratioOk ? null : `steel ratio ${fmt(r.rho * 100, 2)}% is outside 1% to 8%`,
      ratio != null && ratio > 1 ? "load exceeds strength" : null,
      barCount < (tied ? 4 : 6) ? `needs at least ${tied ? 4 : 6} bars` : null,
      !tied && Mu != null && Mu > 0 ? "moment is not checked for round columns" : null,
    ].filter(Boolean);
    status = problems.length
      ? { tone: "bad", text: `Not adequate: ${problems.join("; ")}.` }
      : {
          tone: "ok",
          text: ratio != null ? `Adequate. ${fmt(ratio * 100, 0)}% of strength used.` : "Steel ratio within limits.",
        };
  }

  return (
    <ToolShell
      title="RC column check"
      path="/design/column/"
      storeKey={KEY}
      state={s}
      onReset={reset}
      summary={
        r &&
        `${tied ? `${s.width} × ${s.depth}` : `${s.diameter} dia`} column, ${barCount}-${s.barDiameter} mm: φPn ${fmt(r.phiPn, 0)} kN` +
          (ratio != null ? `, ${fmt(ratio * 100, 0)}% used` : "")
      }
      hero={
        <ResultHero
          values={[
            { label: "φPn, max", plain: true, value: fmt(r?.phiPn, 0), unit: "kN" },
            { label: "Steel ratio", value: r ? fmt(r.rho * 100, 2) : fmt(null), unit: "%" },
          ]}
          status={status}
          note={r ? null : "Enter the column size and bars."}
        />
      }
    >
      <Segmented legend="Column type" value={s.type} options={TYPES} onChange={(type) => patch({ type })} />
      {tied ? (
        <>
          <FieldRow>
            <NumberField label="Width b" unit="mm" value={s.width} onChange={(value) => patch({ width: value })} />
            <NumberField label="Depth h" unit="mm" value={s.depth} onChange={(value) => patch({ depth: value })} />
          </FieldRow>
          <p className="-mt-3 text-label text-ink-2">
            The moment bends the column across its depth h. The end faces are the two faces a
            distance h apart.
          </p>
          <FieldRow>
            <NumberField integer label="Bars on each end face" value={s.faceBars} onChange={(value) => patch({ faceBars: value })} />
            <NumberField integer label="Side bars, each side" value={s.sideBars} onChange={(value) => patch({ sideBars: value })} />
          </FieldRow>
        </>
      ) : (
        <FieldRow>
          <NumberField label="Diameter" unit="mm" value={s.diameter} onChange={(value) => patch({ diameter: value })} />
          <NumberField integer label="Vertical bars" value={s.barCount} onChange={(value) => patch({ barCount: value })} />
        </FieldRow>
      )}
      <FieldRow>
        <SelectField label="Bar size" value={s.barDiameter} options={BAR_OPTIONS} onChange={(barDiameter) => patch({ barDiameter })} />
        <SelectField
          label={tied ? "Tie size" : "Spiral size"}
          value={s.tieDiameter}
          options={TIES}
          onChange={(tieDiameter) => patch({ tieDiameter })}
        />
      </FieldRow>
      {tied && <NumberField label="Clear cover to ties" unit="mm" value={s.cover} onChange={(cover) => patch({ cover })} />}
      <SelectField label="Concrete f'c" value={s.fc} options={FC_OPTIONS} onChange={(fc) => patch({ fc })} />
      <SelectField label="Steel fy" value={s.fy} options={FY_OPTIONS} onChange={(fy) => patch({ fy: fy as SteelGrade })} />
      <FieldRow>
        <NumberField label="Axial load Pu" unit="kN" value={s.Pu} onChange={(value) => patch({ Pu: value })} />
        <NumberField label="Moment Mu" unit="kN·m" value={s.Mu} onChange={(value) => patch({ Mu: value })} />
      </FieldRow>
      <p className="-mt-3 text-label text-ink-2">Factored loads, both optional.</p>

      {curve && <InteractionDiagram curve={curve} Pu={Pu ?? 0} Mu={Mu ?? 0} showLoad={check != null} />}

      <Rows
        title="Column"
        rows={[
          { label: "Vertical bars", value: Number.isFinite(barCount) ? `${barCount} - ${s.barDiameter} mm` : fmt(null) },
          { label: "Gross area Ag", value: fmt(r?.Ag, 0), unit: "mm²" },
          { label: "Steel area Ast", value: fmt(r?.Ast, 0), unit: "mm²" },
          { label: "Steel ratio", value: r ? fmt(r.rho * 100, 2) : fmt(null), unit: "%" },
          ...(tied ? [{ label: "Largest tie spacing", value: fmt(r?.tieSpacing, 0), unit: "mm" }] : []),
        ]}
      />
      {check && (
        <Rows
          title="At this load"
          rows={[
            {
              label: "Eccentricity Mu / Pu",
              value: Number.isFinite(check.eccentricity) ? fmt(check.eccentricity, 0) : "bending only",
              unit: Number.isFinite(check.eccentricity) ? "mm" : undefined,
            },
            { label: "Axial strength φPn", value: fmt(check.phiPn, 0), unit: "kN" },
            { label: "Moment strength φMn", value: fmt(check.phiMn, 1), unit: "kN·m" },
            { label: "Demand / strength", value: fmt(check.ratio, 2) },
          ]}
        />
      )}

      <Basis>
        <p>
          NSCP 2015 Chapter 4 (ACI 318-14). Axial cap: <code>Po = 0.85·f&apos;c·(Ag − Ast) + fy·Ast</code>,
          with <code>φPn,max = 0.80 × 0.65 × Po</code> for tied and{" "}
          <code>0.85 × 0.75 × Po</code> for spiral columns.
        </p>
        <p>
          Axial load with moment, tied rectangular columns: strengths come from strain
          compatibility with a concrete strain of 0.003, the rectangular stress block and
          elastic-plastic steel. φ runs from 0.65 when the far steel has just yielded to 0.90
          at a strain of 0.005. The load is compared with the strength at its own eccentricity
          Mu / Pu.
        </p>
        <p>
          Vertical steel between 1% and 8% of the gross area, at most 6% in special moment
          frames. Tie spacing: the least of 16 bar diameters, 48 tie diameters and the smaller
          side; see Seismic detailing for hoops in Zone 4.
        </p>
        <p>
          Bending is about one axis only. Slenderness, moment magnification, biaxial bending
          and round columns under moment are not covered.
        </p>
      </Basis>
    </ToolShell>
  );
}

/** Design strength envelope with the load plotted on it. One series, so no legend. */
function InteractionDiagram({
  curve,
  Pu,
  Mu,
  showLoad,
}: {
  curve: InteractionPoint[];
  Pu: number;
  Mu: number;
  showLoad: boolean;
}) {
  const width = 320;
  const height = 200;
  const pad = { left: 8, right: 12, top: 10, bottom: 8 };
  const maxM = Math.max(...curve.map((p) => p.phiMn), Mu) * 1.05;
  const maxP = Math.max(...curve.map((p) => p.phiPn), Pu) * 1.05;
  const x = (m: number) => pad.left + (m / maxM) * (width - pad.left - pad.right);
  const y = (p: number) => height - pad.bottom - (p / maxP) * (height - pad.top - pad.bottom);
  const top = curve[curve.length - 1];
  // Close the envelope along the axial cap and back down the P axis.
  const path =
    curve.map((p, i) => `${i === 0 ? "M" : "L"}${x(p.phiMn).toFixed(1)} ${y(p.phiPn).toFixed(1)}`).join("") +
    `L${x(0)} ${y(top.phiPn).toFixed(1)}L${x(0)} ${y(0)}Z`;

  return (
    <section>
      <h2 className="mb-1 text-label font-bold uppercase tracking-[0.05em]">Interaction diagram</h2>
      <figure className="rounded-md border-2 border-line-soft p-2">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label={`Design strength envelope: axial strength up to ${fmt(top.phiPn, 0)} kilonewtons, moment strength up to ${fmt(Math.max(...curve.map((p) => p.phiMn)), 0)} kilonewton metres.${showLoad ? ` The load is at ${fmt(Pu, 0)} kilonewtons and ${fmt(Mu, 0)} kilonewton metres.` : ""}`}
          className="block w-full text-ink"
        >
          <path d={path} fill="currentColor" opacity={0.14} />
          <path d={path} fill="none" stroke="currentColor" strokeWidth={2} strokeLinejoin="round" />
          <path d={`M${x(0)} ${y(0)}H${width - pad.right}`} stroke="currentColor" strokeWidth={1} opacity={0.55} />
          {showLoad && (
            <>
              <path d={`M${x(0)} ${y(0)}L${x(Mu).toFixed(1)} ${y(Pu).toFixed(1)}`} stroke="currentColor" strokeWidth={1.5} strokeDasharray="3 3" />
              <circle cx={x(Mu)} cy={y(Pu)} r={5} fill="currentColor" stroke="var(--bg)" strokeWidth={2} />
            </>
          )}
        </svg>
        <figcaption className="mt-1 text-caption font-semibold text-ink-2">
          Axial strength φPn upward, moment strength φMn to the right. A load inside the shaded
          envelope is adequate.{showLoad ? " The dot is the load entered." : ""}
        </figcaption>
      </figure>
    </section>
  );
}

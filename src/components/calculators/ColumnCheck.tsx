"use client";

import { columnAxial, type ColumnType } from "@/lib/calc/rc";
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
  barCount: "8",
  barDiameter: "20",
  tieDiameter: "10",
  fc: "27.6",
  fy: "415" as SteelGrade,
  Pu: "",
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
  const Ag = tied ? width * depth : (Math.PI / 4) * diameter * diameter;
  const least = tied ? Math.min(width, depth) : diameter;

  const r = columnAxial(
    s.type,
    Ag,
    least,
    parseNum(s.barCount),
    Number(s.barDiameter),
    Number(s.tieDiameter),
    Number(s.fc),
    STEEL_GRADES[s.fy].fy,
  );
  const Pu = parseOptional(s.Pu);

  let status: HeroStatus | null = null;
  if (r) {
    const problems = [
      r.ratioOk ? null : `steel ratio ${fmt(r.rho * 100, 2)}% is outside 1% to 8%`,
      Pu != null && Pu > r.phiPn ? "axial load exceeds strength" : null,
      parseNum(s.barCount) < (tied ? 4 : 6) ? `needs at least ${tied ? 4 : 6} bars` : null,
    ].filter(Boolean);
    status = problems.length
      ? { tone: "bad", text: `Not adequate: ${problems.join("; ")}.` }
      : { tone: "ok", text: Pu != null ? `Adequate. ${fmt((Pu / r.phiPn) * 100, 0)}% of strength used.` : "Steel ratio within limits." };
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
        `${tied ? `${s.width} × ${s.depth}` : `${s.diameter} dia`} column, ${s.barCount}-${s.barDiameter} mm: φPn ${fmt(r.phiPn, 0)} kN`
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
        <FieldRow>
          <NumberField label="Width" unit="mm" value={s.width} onChange={(value) => patch({ width: value })} />
          <NumberField label="Depth" unit="mm" value={s.depth} onChange={(value) => patch({ depth: value })} />
        </FieldRow>
      ) : (
        <NumberField label="Diameter" unit="mm" value={s.diameter} onChange={(value) => patch({ diameter: value })} />
      )}
      <FieldRow>
        <NumberField integer label="Vertical bars" value={s.barCount} onChange={(barCount) => patch({ barCount })} />
        <SelectField label="Bar size" value={s.barDiameter} options={BAR_OPTIONS} onChange={(barDiameter) => patch({ barDiameter })} />
      </FieldRow>
      <SelectField
        label={tied ? "Tie size" : "Spiral size"}
        value={s.tieDiameter}
        options={TIES}
        onChange={(tieDiameter) => patch({ tieDiameter })}
      />
      <SelectField label="Concrete f'c" value={s.fc} options={FC_OPTIONS} onChange={(fc) => patch({ fc })} />
      <SelectField label="Steel fy" value={s.fy} options={FY_OPTIONS} onChange={(fy) => patch({ fy: fy as SteelGrade })} />
      <NumberField
        label="Factored axial load Pu, optional"
        unit="kN"
        value={s.Pu}
        onChange={(value) => patch({ Pu: value })}
      />

      <Rows
        title="Column"
        rows={[
          { label: "Gross area Ag", value: fmt(r?.Ag, 0), unit: "mm²" },
          { label: "Steel area Ast", value: fmt(r?.Ast, 0), unit: "mm²" },
          { label: "Steel ratio", value: r ? fmt(r.rho * 100, 2) : fmt(null), unit: "%" },
          ...(tied ? [{ label: "Largest tie spacing", value: fmt(r?.tieSpacing, 0), unit: "mm" }] : []),
          ...(Pu != null && r ? [{ label: "Pu / φPn", value: fmt(Pu / r.phiPn, 2) }] : []),
        ]}
      />

      <Basis>
        <p>
          NSCP 2015 Chapter 4 (ACI 318-14), short column under axial load.{" "}
          <code>Po = 0.85·f&apos;c·(Ag − Ast) + fy·Ast</code>. Tied:{" "}
          <code>φPn,max = 0.80 × 0.65 × Po</code>. Spiral: <code>0.85 × 0.75 × Po</code>.
        </p>
        <p>
          Vertical steel between 1% and 8% of the gross area, with at least 4 bars in a tied
          column and 6 in a spiral one. Special moment frames are limited to 6%.
        </p>
        <p>
          Tie spacing: the least of 16 bar diameters, 48 tie diameters and the smaller column
          side. In Seismic Zone 4 the closer hoop spacing for confinement near joints governs.
        </p>
        <p>
          This is the cap on axial strength only. A real column also carries moment and may be
          slender: check it on an interaction diagram.
        </p>
      </Basis>
    </ToolShell>
  );
}

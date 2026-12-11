"use client";

import { oneWaySlab, type SlabSupport } from "@/lib/calc/rc";
import { STEEL_GRADES, type SteelGrade } from "@/lib/calc/rebar";
import { fmt, parseNum } from "@/lib/format";
import { useToolState } from "@/lib/store";
import { NumberField } from "../ui/NumberField";
import { Basis, ResultHero, Rows, type HeroStatus } from "../ui/Result";
import { SelectField } from "../ui/SelectField";
import { FieldRow, ToolShell } from "../ui/ToolShell";
import { BAR_OPTIONS, FC_OPTIONS, FY_OPTIONS } from "./design-options";

const KEY = "design-slab";
const DEFAULTS = {
  span: "3",
  support: "simple" as SlabSupport,
  thickness: "125",
  cover: "20",
  fc: "20.7",
  fy: "275" as SteelGrade,
  barDiameter: "12",
  tempBarDiameter: "10",
  deadLoad: "1.5",
  liveLoad: "1.9",
  moment: "8",
};

const SUPPORTS: { value: SlabSupport; label: string }[] = [
  { value: "simple", label: "Simply supported" },
  { value: "one-end", label: "One end continuous" },
  { value: "both-ends", label: "Both ends continuous" },
  { value: "cantilever", label: "Cantilever" },
];
const MOMENTS = [
  { value: "8", label: "wL²/8, simple span" },
  { value: "9", label: "wL²/9, first interior support, two spans" },
  { value: "10", label: "wL²/10, first interior support" },
  { value: "11", label: "wL²/11, end span, or interior support" },
  { value: "14", label: "wL²/14, end span, integral support" },
  { value: "16", label: "wL²/16, interior span" },
  { value: "2", label: "wL²/2, cantilever" },
];
const SLAB_BARS = BAR_OPTIONS.filter((o) => Number(o.value) <= 20);

export function SlabDesign() {
  const [s, patch, reset] = useToolState(KEY, DEFAULTS);

  const r = oneWaySlab({
    span: parseNum(s.span),
    support: s.support,
    thickness: parseNum(s.thickness),
    cover: parseNum(s.cover),
    fc: Number(s.fc),
    fy: STEEL_GRADES[s.fy].fy,
    barDiameter: Number(s.barDiameter),
    tempBarDiameter: Number(s.tempBarDiameter),
    deadLoad: parseNum(s.deadLoad),
    liveLoad: parseNum(s.liveLoad),
    momentDenominator: Number(s.moment),
  });

  let status: HeroStatus | null = null;
  if (r) {
    const problems = [
      r.thicknessOk ? null : `thinner than the ${fmt(Math.ceil(r.minThickness), 0)} mm minimum`,
      r.shearOk ? null : "shear exceeds concrete strength",
    ].filter(Boolean);
    status = problems.length
      ? { tone: "bad", text: `Check: ${problems.join("; ")}.` }
      : { tone: "ok", text: "Thickness and shear are adequate." };
  }

  return (
    <ToolShell
      title="One-way slab"
      path="/design/slab/"
      storeKey={KEY}
      state={s}
      onReset={reset}
      summary={
        r &&
        `${s.thickness} mm slab, ${s.span} m span: ${s.barDiameter} mm at ${r.spacing} mm, temperature ${s.tempBarDiameter} mm at ${r.tempSpacing} mm`
      }
      hero={
        <ResultHero
          values={[
            { label: `Main ${s.barDiameter} mm at`, plain: true, value: r ? String(r.spacing) : fmt(null), unit: "mm" },
            { label: `Temp ${s.tempBarDiameter} mm at`, plain: true, value: r ? String(r.tempSpacing) : fmt(null), unit: "mm" },
          ]}
          status={status}
          note={r ? null : "Enter span, thickness and loads. If they are in, the slab is too thin for the moment."}
        />
      }
    >
      <FieldRow>
        <NumberField label="Span" unit="m" value={s.span} onChange={(span) => patch({ span })} />
        <NumberField label="Thickness" unit="mm" value={s.thickness} onChange={(thickness) => patch({ thickness })} />
      </FieldRow>
      <SelectField
        label="Support condition, for minimum thickness"
        value={s.support}
        options={SUPPORTS}
        onChange={(support) => patch({ support: support as SlabSupport })}
      />
      <SelectField label="Design moment" value={s.moment} options={MOMENTS} onChange={(moment) => patch({ moment })} />
      <FieldRow>
        <NumberField
          label="Added dead load"
          unit="kPa"
          value={s.deadLoad}
          onChange={(deadLoad) => patch({ deadLoad })}
        />
        <NumberField label="Live load" unit="kPa" value={s.liveLoad} onChange={(liveLoad) => patch({ liveLoad })} />
      </FieldRow>
      <p className="-mt-3 text-label text-ink-2">
        Added dead load is finishes, ceiling and partitions; self weight is added for you.
        Typical live loads: residential 1.9, office 2.4, corridors and assembly 4.8 kPa.
      </p>
      <SelectField label="Concrete f'c" value={s.fc} options={FC_OPTIONS} onChange={(fc) => patch({ fc })} />
      <SelectField label="Steel fy" value={s.fy} options={FY_OPTIONS} onChange={(fy) => patch({ fy: fy as SteelGrade })} />
      <FieldRow>
        <SelectField label="Main bars" value={s.barDiameter} options={SLAB_BARS} onChange={(barDiameter) => patch({ barDiameter })} />
        <SelectField label="Temperature bars" value={s.tempBarDiameter} options={SLAB_BARS} onChange={(tempBarDiameter) => patch({ tempBarDiameter })} />
      </FieldRow>
      <NumberField label="Clear cover" unit="mm" value={s.cover} onChange={(cover) => patch({ cover })} />

      <Rows
        title="Per metre width"
        rows={[
          { label: "Minimum thickness", value: r ? fmt(Math.ceil(r.minThickness), 0) : fmt(null), unit: "mm" },
          { label: "Self weight", value: fmt(r?.selfWeight, 2), unit: "kPa" },
          { label: "Factored load wu", value: fmt(r?.wu, 2), unit: "kPa" },
          { label: "Moment Mu", value: fmt(r?.Mu, 2), unit: "kN·m" },
          { label: "Effective depth d", value: fmt(r?.d, 0), unit: "mm" },
          { label: "Steel for moment", value: fmt(r?.AsRequired, 0), unit: "mm²" },
          { label: "Minimum steel", value: fmt(r?.AsMin, 0), unit: "mm²" },
          { label: "Largest main bar spacing", value: fmt(r?.maxSpacing, 0), unit: "mm" },
          { label: "Shear Vu / φVc", value: r ? `${fmt(r.Vu, 1)} / ${fmt(r.phiVc, 1)}` : fmt(null), unit: "kN" },
        ]}
      />

      <Basis>
        <p>
          NSCP 2015 Chapter 4 (ACI 318-14), a one-metre strip spanning one way.{" "}
          <code>wu</code> is the larger of <code>1.4·D</code> and <code>1.2·D + 1.6·L</code>,
          with concrete at 24 kN/m³. Bar spacings are rounded
          down to 25 mm.
        </p>
        <p>
          Minimum thickness without a deflection check: span/20 simply supported, /24 one end
          continuous, /28 both ends continuous, /10 cantilever, each times{" "}
          <code>0.4 + fy/700</code>.
        </p>
        <p>
          Minimum and temperature steel: <code>0.0020·b·h</code> for steel under 420 MPa,{" "}
          <code>0.0018·b·h</code> at 420 MPa. Main bars no further apart than 3h or 450 mm;
          temperature bars 5h or 450 mm.
        </p>
        <p>
          The moment coefficients apply to roughly equal spans with uniform load and live load
          no more than three times dead load. Use this for slabs with a long side at least twice
          the short side; others span two ways.
        </p>
      </Basis>
    </ToolShell>
  );
}

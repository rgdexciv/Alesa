"use client";

import { beamFlexure, beamShear } from "@/lib/calc/rc";
import { barArea, STEEL_GRADES, type SteelGrade } from "@/lib/calc/rebar";
import { fmt, parseNum, parseOptional } from "@/lib/format";
import { useToolState } from "@/lib/store";
import { NumberField } from "../ui/NumberField";
import { Basis, ResultHero, Rows, type HeroStatus } from "../ui/Result";
import { SelectField } from "../ui/SelectField";
import { FieldRow, ToolShell } from "../ui/ToolShell";
import { BAR_OPTIONS, FC_OPTIONS, FY_OPTIONS, fieldGroup, fieldLegend } from "./design-options";

const KEY = "design-rc-beam";
const DEFAULTS = {
  width: "300",
  depth: "500",
  cover: "40",
  fc: "27.6",
  fy: "415" as SteelGrade,
  barCount: "3",
  barDiameter: "20",
  stirrupDiameter: "10",
  stirrupSpacing: "150",
  fyt: "275" as SteelGrade,
  Mu: "",
  Vu: "",
};

const STIRRUPS = BAR_OPTIONS.filter((o) => Number(o.value) <= 16);

export function RcBeamCheck() {
  const [s, patch, reset] = useToolState(KEY, DEFAULTS);

  const b = parseNum(s.width);
  const bar = Number(s.barDiameter);
  const stirrup = Number(s.stirrupDiameter);
  const d = parseNum(s.depth) - parseNum(s.cover) - stirrup - bar / 2;
  const fc = Number(s.fc);
  const As = parseNum(s.barCount) * barArea(bar);

  const flexure = beamFlexure(b, d, fc, STEEL_GRADES[s.fy].fy, As);
  const shear = beamShear(b, d, fc, STEEL_GRADES[s.fyt].fy, 2 * barArea(stirrup), parseNum(s.stirrupSpacing));

  const Mu = parseOptional(s.Mu);
  const Vu = parseOptional(s.Vu);
  const momentOk = flexure && Mu != null ? Mu <= flexure.phiMn : null;
  const shearOk = shear && Vu != null ? Vu <= shear.phiVn : null;

  const problems = [
    flexure && !flexure.ductile ? "over-reinforced, steel strain under 0.004" : null,
    flexure && !flexure.meetsMinimum ? "below minimum steel" : null,
    shear && !shear.spacingOk ? "stirrups too far apart" : null,
    shear && shear.sectionTooSmall ? "section too small for this shear" : null,
    momentOk === false ? "moment exceeds strength" : null,
    shearOk === false ? "shear exceeds strength" : null,
  ].filter(Boolean);

  let status: HeroStatus | null = null;
  if (flexure && shear) {
    status = problems.length
      ? { tone: "bad", text: `Not adequate: ${problems.join("; ")}.` }
      : { tone: "ok", text: Mu != null || Vu != null ? "Adequate for the loads entered." : "Detailing limits met." };
  }

  return (
    <ToolShell
      title="RC beam check"
      path="/design/rc-beam/"
      storeKey={KEY}
      state={s}
      onReset={reset}
      summary={
        flexure && shear
          ? `${s.width} × ${s.depth} beam, ${s.barCount}-${s.barDiameter} mm: φMn ${fmt(flexure.phiMn, 1)} kN·m, φVn ${fmt(shear.phiVn, 1)} kN`
          : null
      }
      hero={
        <ResultHero
          values={[
            { label: "φMn", plain: true, value: fmt(flexure?.phiMn, 1), unit: "kN·m" },
            { label: "φVn", plain: true, value: fmt(shear?.phiVn, 1), unit: "kN" },
          ]}
          status={status}
          note={flexure && shear ? null : "Enter the section, bars and stirrups."}
        />
      }
    >
      <fieldset className={fieldGroup}>
        <legend className={fieldLegend}>Section</legend>
        <FieldRow>
          <NumberField label="Width b" unit="mm" value={s.width} onChange={(width) => patch({ width })} />
          <NumberField label="Total depth h" unit="mm" value={s.depth} onChange={(depth) => patch({ depth })} />
        </FieldRow>
        <NumberField
          label="Clear cover to stirrups"
          unit="mm"
          value={s.cover}
          onChange={(cover) => patch({ cover })}
          hint={d > 0 ? `Effective depth d = ${fmt(d, 0)} mm` : undefined}
        />
        <SelectField label="Concrete f'c" value={s.fc} options={FC_OPTIONS} onChange={(fc) => patch({ fc })} />
      </fieldset>

      <fieldset className={fieldGroup}>
        <legend className={fieldLegend}>Tension bars, one layer</legend>
        <FieldRow>
          <NumberField integer label="Number of bars" value={s.barCount} onChange={(barCount) => patch({ barCount })} />
          <SelectField label="Bar size" value={s.barDiameter} options={BAR_OPTIONS} onChange={(barDiameter) => patch({ barDiameter })} />
        </FieldRow>
        <SelectField label="Steel fy" value={s.fy} options={FY_OPTIONS} onChange={(fy) => patch({ fy: fy as SteelGrade })} />
      </fieldset>

      <fieldset className={fieldGroup}>
        <legend className={fieldLegend}>Stirrups, two legs</legend>
        <FieldRow>
          <SelectField label="Stirrup size" value={s.stirrupDiameter} options={STIRRUPS} onChange={(stirrupDiameter) => patch({ stirrupDiameter })} />
          <NumberField label="Spacing" unit="mm" value={s.stirrupSpacing} onChange={(stirrupSpacing) => patch({ stirrupSpacing })} />
        </FieldRow>
        <SelectField label="Stirrup steel fyt" value={s.fyt} options={FY_OPTIONS} onChange={(fyt) => patch({ fyt: fyt as SteelGrade })} />
      </fieldset>

      <fieldset className={fieldGroup}>
        <legend className={fieldLegend}>Factored loads, optional</legend>
        <FieldRow>
          <NumberField label="Moment Mu" unit="kN·m" value={s.Mu} onChange={(value) => patch({ Mu: value })} />
          <NumberField label="Shear Vu" unit="kN" value={s.Vu} onChange={(value) => patch({ Vu: value })} />
        </FieldRow>
      </fieldset>

      <Rows
        title="Flexure"
        rows={[
          { label: "Steel area As", value: fmt(flexure?.As, 0), unit: "mm²" },
          { label: "Minimum steel", value: fmt(flexure?.AsMin, 0), unit: "mm²" },
          { label: "Steel ratio ρ", value: flexure ? fmt(flexure.rho * 100, 2) : fmt(null), unit: "%" },
          { label: "Stress block a", value: fmt(flexure?.a, 1), unit: "mm" },
          { label: "Steel strain εt", value: fmt(flexure?.strain, 4) },
          { label: "Reduction factor φ", value: fmt(flexure?.phi, 2) },
          { label: "Nominal Mn", value: fmt(flexure?.Mn, 1), unit: "kN·m" },
          ...(Mu != null && flexure
            ? [{ label: "Mu / φMn", value: fmt(Mu / flexure.phiMn, 2) }]
            : []),
        ]}
      />
      <Rows
        title="Shear"
        rows={[
          { label: "Concrete Vc", value: fmt(shear?.Vc, 1), unit: "kN" },
          { label: "Stirrups Vs", value: fmt(shear?.Vs, 1), unit: "kN" },
          { label: "Largest spacing allowed", value: fmt(shear?.maxSpacing, 0), unit: "mm" },
          ...(Vu != null && shear ? [{ label: "Vu / φVn", value: fmt(Vu / shear.phiVn, 2) }] : []),
        ]}
      />

      <Basis>
        <p>
          NSCP 2015 Chapter 4 (ACI 318-14), rectangular section with tension steel only.{" "}
          <code>a = As·fy / (0.85·f&apos;c·b)</code>, <code>Mn = As·fy·(d − a/2)</code>. φ is 0.90
          when the steel strain reaches 0.005 and falls to 0.65 at yield. Beams need a strain of
          at least 0.004.
        </p>
        <p>
          Minimum steel: the larger of <code>0.25·√f&apos;c / fy</code> and <code>1.4 / fy</code>{" "}
          times b·d.
        </p>
        <p>
          Shear: <code>Vc = 0.17·√f&apos;c·b·d</code>, <code>Vs = Av·fyt·d / s</code>, φ = 0.75.
          Stirrup spacing is limited to d/2 and 600 mm, halved when Vs passes{" "}
          <code>0.33·√f&apos;c·b·d</code>.
        </p>
        <p>
          Not covered: compression steel, T-beams, torsion, deflection, crack control, bar
          spacing and the hoop and confinement rules for special moment frames in Seismic
          Zone 4. Shear near supports of seismic frames is designed for capacity, not for Vu
          from analysis.
        </p>
      </Basis>
    </ToolShell>
  );
}

"use client";

import { squareFooting } from "@/lib/calc/rc";
import { STEEL_GRADES, type SteelGrade } from "@/lib/calc/rebar";
import { fmt, parseNum, parseOptional } from "@/lib/format";
import { useToolState } from "@/lib/store";
import { NumberField } from "../ui/NumberField";
import { Basis, ResultHero, Rows, type HeroStatus } from "../ui/Result";
import { SelectField } from "../ui/SelectField";
import { FieldRow, ToolShell } from "../ui/ToolShell";
import { BAR_OPTIONS, FC_OPTIONS, FY_OPTIONS } from "./design-options";

const KEY = "design-footing";
const DEFAULTS = {
  dead: "400",
  live: "300",
  allowable: "150",
  column: "400",
  side: "",
  thickness: "450",
  fc: "20.7",
  fy: "275" as SteelGrade,
  barDiameter: "16",
  cover: "75",
};

const FOOTING_BARS = BAR_OPTIONS.filter((o) => Number(o.value) >= 12 && Number(o.value) <= 28);

export function FootingDesign() {
  const [s, patch, reset] = useToolState(KEY, DEFAULTS);

  const r = squareFooting({
    dead: parseNum(s.dead),
    live: parseOptional(s.live) ?? 0,
    allowable: parseNum(s.allowable),
    column: parseNum(s.column),
    side: parseOptional(s.side) ?? 0,
    thickness: parseNum(s.thickness),
    fc: Number(s.fc),
    fy: STEEL_GRADES[s.fy].fy,
    barDiameter: Number(s.barDiameter),
    cover: parseNum(s.cover),
  });

  let status: HeroStatus | null = null;
  if (r) {
    const problems = [
      r.pressureOk ? null : "soil pressure exceeds allowable",
      r.oneWay.ok ? null : "one-way shear fails, thicken the footing",
      r.twoWay.ok ? null : "punching shear fails, thicken the footing",
    ].filter(Boolean);
    status = problems.length
      ? { tone: "bad", text: `Not adequate: ${problems.join("; ")}.` }
      : { tone: "ok", text: "Soil pressure and both shear checks pass." };
  }

  return (
    <ToolShell
      title="Isolated footing"
      path="/design/footing/"
      storeKey={KEY}
      state={s}
      onReset={reset}
      summary={
        r &&
        `${fmt(r.side, 2)} m square, ${s.thickness} mm thick: ${r.bars}-${s.barDiameter} mm each way`
      }
      hero={
        <ResultHero
          values={[
            { label: "Footing side", value: fmt(r?.side, 2), unit: "m" },
            { label: `${s.barDiameter} mm bars, each way`, plain: true, value: r ? String(r.bars) : fmt(null), unit: "pcs" },
          ]}
          status={status}
          note={r ? null : "Enter loads, soil pressure and thickness. If they are in, the footing is too thin."}
        />
      }
    >
      <FieldRow>
        <NumberField label="Dead load" unit="kN" value={s.dead} onChange={(dead) => patch({ dead })} />
        <NumberField label="Live load" unit="kN" value={s.live} onChange={(live) => patch({ live })} />
      </FieldRow>
      <NumberField
        label="Allowable soil pressure, net"
        unit="kPa"
        value={s.allowable}
        onChange={(allowable) => patch({ allowable })}
        hint="From the soil report. Service loads are used for sizing."
      />
      <FieldRow>
        <NumberField label="Column side" unit="mm" value={s.column} onChange={(column) => patch({ column })} />
        <NumberField label="Thickness" unit="mm" value={s.thickness} onChange={(thickness) => patch({ thickness })} />
      </FieldRow>
      <NumberField
        label="Footing side, optional"
        unit="m"
        value={s.side}
        onChange={(side) => patch({ side })}
        hint={r ? `Leave empty to use the smallest size, ${fmt(r.sideRequired, 2)} m.` : "Leave empty to size it from the soil pressure."}
      />
      <SelectField label="Concrete f'c" value={s.fc} options={FC_OPTIONS} onChange={(fc) => patch({ fc })} />
      <SelectField label="Steel fy" value={s.fy} options={FY_OPTIONS} onChange={(fy) => patch({ fy: fy as SteelGrade })} />
      <FieldRow>
        <SelectField label="Bar size" value={s.barDiameter} options={FOOTING_BARS} onChange={(barDiameter) => patch({ barDiameter })} />
        <NumberField label="Cover" unit="mm" value={s.cover} onChange={(cover) => patch({ cover })} />
      </FieldRow>

      <Rows
        title="Soil pressure"
        rows={[
          { label: "Area needed", value: fmt(r?.areaRequired, 2), unit: "m²" },
          { label: "Service pressure", value: fmt(r?.pressure, 1), unit: "kPa" },
          { label: "Factored pressure qu", value: fmt(r?.qu, 1), unit: "kPa" },
        ]}
      />
      <Rows
        title="Shear, demand / strength"
        rows={[
          { label: "Effective depth d", value: fmt(r?.d, 0), unit: "mm" },
          { label: "One-way, at d from column", value: r ? `${fmt(r.oneWay.Vu, 0)} / ${fmt(r.oneWay.phiVc, 0)}` : fmt(null), unit: "kN" },
          { label: "Punching, at d/2", value: r ? `${fmt(r.twoWay.Vu, 0)} / ${fmt(r.twoWay.phiVc, 0)}` : fmt(null), unit: "kN" },
        ]}
      />
      <Rows
        title="Bottom steel, each way"
        rows={[
          { label: "Moment at column face", value: fmt(r?.Mu, 1), unit: "kN·m" },
          { label: "Steel for moment", value: fmt(r?.AsRequired, 0), unit: "mm²" },
          { label: "Minimum steel", value: fmt(r?.AsMin, 0), unit: "mm²" },
          { label: "Bar spacing", value: fmt(r?.spacing, 0), unit: "mm" },
        ]}
      />

      <Basis>
        <p>
          NSCP 2015 Chapter 4 (ACI 318-14). Square footing under a square column at its centre,
          vertical load only.
        </p>
        <p>
          Size from service loads: <code>area = (D + L) / allowable pressure</code>, side
          rounded up to 0.05 m. Strength checks use the larger of <code>1.4·D</code> and{" "}
          <code>1.2·D + 1.6·L</code>, over the area.
        </p>
        <p>
          One-way shear at d from the column face: <code>φVc = 0.75 × 0.17·√f&apos;c·B·d</code>.
          Punching shear at d/2: <code>φVc = 0.75 × 0.33·√f&apos;c·bo·d</code>, or less by the
          other two code expressions. Steel from the moment at the column face, not less than
          the temperature ratio on B·h.
        </p>
        <p>
          Use the net allowable pressure, so footing and soil weight need not be added. Not
          covered: moments and eccentric load, uplift, wind or earthquake combinations,
          dowels, bar development and settlement. Footings in Zone 4 are usually tied by tie
          beams.
        </p>
      </Basis>
    </ToolShell>
  );
}

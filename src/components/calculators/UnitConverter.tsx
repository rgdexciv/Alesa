"use client";

import {
  CONCRETE_STRENGTHS_PSI,
  UNIT_GROUPS,
  convert,
  convertAll,
  type UnitGroupId,
} from "@/lib/calc/units";
import { fmt, fmtAuto, parseNum } from "@/lib/format";
import { useToolState } from "@/lib/store";
import { NumberField } from "../ui/NumberField";
import { Basis, ResultHero } from "../ui/Result";
import { FieldRow, ToolShell } from "../ui/ToolShell";

/** The unit last typed in and its text; the other fields of the group are derived. */
interface GroupState {
  source: string;
  value: string;
}

const KEY = "units-convert";
const DEFAULTS: Record<UnitGroupId, GroupState> = {
  pressure: { source: "psi", value: "3000" },
  length: { source: "m", value: "1" },
  area: { source: "ha", value: "1" },
  volume: { source: "m3", value: "1" },
  weight: { source: "kg", value: "100" },
};

/** Plain number for a field: six significant figures, no separators, no exponent. */
function fieldText(value: number): string {
  if (value === 0) return "0";
  const magnitude = Math.floor(Math.log10(Math.abs(value)));
  const places = Math.min(12, Math.max(0, 5 - magnitude));
  const text = value.toFixed(places);
  return text.includes(".") ? text.replace(/0+$/, "").replace(/\.$/, "") : text;
}

export function UnitConverter() {
  const [s, patch, reset] = useToolState(KEY, DEFAULTS);

  const edit = (group: UnitGroupId, source: string) => (value: string) =>
    patch({ ...s, [group]: { source, value } });

  const strength = convertAll("pressure", parseNum(s.pressure.value), s.pressure.source);
  const hasStrength = strength != null && strength.psi > 0;

  return (
    <ToolShell
      title="Unit converter"
      path="/units/convert/"
      storeKey={KEY}
      state={s}
      onReset={reset}
      summary={
        hasStrength
          ? `${fmtAuto(strength.psi)} psi = ${fmtAuto(strength.mpa)} MPa = ${fmtAuto(strength.kgcm2)} kg/cm²`
          : null
      }
      hero={
        <ResultHero
          values={[
            {
              label: "Imperial",
              value: hasStrength ? fmtAuto(strength.psi) : fmt(null),
              unit: "psi",
            },
            { label: "SI", value: hasStrength ? fmtAuto(strength.mpa) : fmt(null), unit: "MPa" },
            {
              label: "Metric",
              value: hasStrength ? fmtAuto(strength.kgcm2) : fmt(null),
              unit: "kg/cm²",
            },
          ]}
          note={hasStrength ? null : "Type a concrete strength in any pressure field."}
        />
      }
    >
      <p className="text-ink-2">Type in any field. The others in its group follow.</p>

      {UNIT_GROUPS.map((group) => {
        const state = s[group.id];
        const all = convertAll(group.id, parseNum(state.value), state.source);
        return (
          <fieldset
            key={group.id}
            className="flex flex-col gap-3 rounded-md border-2 border-line-soft p-3"
          >
            <legend className="px-1 text-label font-bold">{group.title}</legend>
            <FieldRow>
              {group.units.map((unit) => (
                <NumberField
                  key={unit.id}
                  label={unit.label}
                  value={
                    state.source === unit.id ? state.value : all ? fieldText(all[unit.id]) : ""
                  }
                  onChange={edit(group.id, unit.id)}
                />
              ))}
            </FieldRow>
          </fieldset>
        );
      })}

      <section>
        <h2 className="mb-1 text-label font-bold uppercase tracking-[0.05em]">
          Common concrete strengths
        </h2>
        <table className="w-full border-y-2 border-line">
          <caption className="sr-only">Concrete strength in psi, MPa and kg/cm²</caption>
          <thead>
            <tr className="border-b-2 border-line text-label text-ink-2">
              <th scope="col" className="py-2 text-left font-semibold">
                psi
              </th>
              <th scope="col" className="py-2 text-right font-semibold">
                MPa
              </th>
              <th scope="col" className="py-2 text-right font-semibold">
                kg/cm²
              </th>
            </tr>
          </thead>
          <tbody className="font-mono text-control font-semibold tabular-nums">
            {CONCRETE_STRENGTHS_PSI.map((psi) => (
              <tr key={psi} className="border-b border-line-soft last:border-b-0">
                <th scope="row" className="py-2.5 text-left font-bold">
                  {fmt(psi, 0)}
                </th>
                <td className="py-2.5 text-right">
                  {fmt(convert("pressure", psi, "psi", "mpa"), 1)}
                </td>
                <td className="py-2.5 text-right">
                  {fmt(convert("pressure", psi, "psi", "kgcm2"), 0)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <Basis>
        <p>
          Pressure: <code>1 psi = 0.006894757 MPa</code>. <code>1 ksi = 1,000 psi</code>.{" "}
          <code>1 MPa = 1,000 kPa</code>. <code>1 kg/cm² = 0.0980665 MPa</code>.
        </p>
        <p>
          Length and area: <code>1 ft = 0.3048 m</code>. <code>1 in = 25.4 mm</code>.{" "}
          <code>1 ft² = 0.09290304 m²</code>. <code>1 hectare = 10,000 m²</code>.
        </p>
        <p>
          Volume: <code>1 ft³ = 0.028316847 m³</code>. <code>1 m³ = 1,000 L</code>.{" "}
          <code>1 US gallon = 3.785411784 L</code>.
        </p>
        <p>
          Weight and force: <code>1 lb = 0.45359237 kg</code>. <code>1 tonne = 1,000 kg</code>.{" "}
          <code>1 kN = 101.9716 kgf</code>. Kilograms and pounds here are weights under standard
          gravity, 9.80665 m/s².
        </p>
        <p>
          Fields show six significant figures. Not covered: imperial gallons, short and long
          tons, and temperature.
        </p>
      </Basis>
    </ToolShell>
  );
}

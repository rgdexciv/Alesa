"use client";

import { TIE_WIRE_M_PER_KG, barMatTies, tieWireEstimate } from "@/lib/calc/estimate";
import { fmt, parseNum } from "@/lib/format";
import { useToolState } from "@/lib/store";
import { NumberField } from "../ui/NumberField";
import { Basis, ResultHero, Rows } from "../ui/Result";
import { Segmented } from "../ui/Segmented";
import { FieldRow, ToolShell } from "../ui/ToolShell";

type Mode = "mat" | "count";

const KEY = "estimate-tie-wire";
const DEFAULTS = {
  mode: "mat" as Mode,
  length: "6",
  width: "4",
  spacingLength: "0.20",
  spacingWidth: "0.20",
  layers: "1" as "1" | "2",
  tieEvery: "1" as "1" | "2",
  ties: "100",
  tieLength: "30",
  metresPerKg: String(TIE_WIRE_M_PER_KG),
};

const MODES: { value: Mode; label: string }[] = [
  { value: "mat", label: "Bar mat" },
  { value: "count", label: "Count" },
];
const LAYERS = [
  { value: "1" as const, label: "1 layer" },
  { value: "2" as const, label: "2 layers" },
];
const TIE_EVERY = [
  { value: "1" as const, label: "Intersection" },
  { value: "2" as const, label: "2nd intersection" },
];

export function TieWireCalculator() {
  const [s, patch, reset] = useToolState(KEY, DEFAULTS);
  const isMat = s.mode === "mat";

  const mat = isMat
    ? barMatTies({
        length: parseNum(s.length),
        width: parseNum(s.width),
        spacingAlongLength: parseNum(s.spacingLength),
        spacingAlongWidth: parseNum(s.spacingWidth),
        layers: Number(s.layers),
        tieEvery: Number(s.tieEvery),
      })
    : null;
  const tieCount = isMat ? (mat?.ties ?? NaN) : parseNum(s.ties);
  const r = tieWireEstimate(tieCount, parseNum(s.tieLength), parseNum(s.metresPerKg));

  let missing = "Enter the tie length and the wire length per kg.";
  if (isMat && !mat) missing = "Enter the mat length, width and bar spacing.";
  else if (!(tieCount > 0)) missing = "Enter the number of ties.";

  return (
    <ToolShell
      title="Tie wire"
      path="/estimate/tie-wire/"
      storeKey={KEY}
      state={s}
      onReset={reset}
      summary={
        r &&
        `${fmt(r.ties, 0)} ties, ${s.tieLength} cm each: ${fmt(r.kg)} kg of No. 16 GI wire, ${fmt(r.wireLength, 1)} m`
      }
      hero={
        <ResultHero
          values={[
            { label: "Tie wire", value: fmt(r?.kg), unit: "kg" },
            { label: "Ties", value: fmt(r?.ties, 0), unit: "pcs" },
            { label: "Wire length", value: fmt(r?.wireLength, 1), unit: "m" },
          ]}
          note={r ? null : missing}
        />
      }
    >
      <Segmented legend="Mode" value={s.mode} options={MODES} onChange={(mode) => patch({ mode })} />

      {isMat ? (
        <>
          <FieldRow>
            <NumberField label="Length" unit="m" value={s.length} onChange={(length) => patch({ length })} />
            <NumberField label="Width" unit="m" value={s.width} onChange={(width) => patch({ width })} />
          </FieldRow>
          <FieldRow>
            <NumberField
              label="Spacing along length"
              unit="m"
              value={s.spacingLength}
              onChange={(spacingLength) => patch({ spacingLength })}
            />
            <NumberField
              label="Spacing along width"
              unit="m"
              value={s.spacingWidth}
              onChange={(spacingWidth) => patch({ spacingWidth })}
            />
          </FieldRow>
          <Segmented
            legend="Layers of bars"
            value={s.layers}
            options={LAYERS}
            onChange={(layers) => patch({ layers })}
          />
          <Segmented
            legend="Tie every"
            value={s.tieEvery}
            options={TIE_EVERY}
            onChange={(tieEvery) => patch({ tieEvery })}
          />
        </>
      ) : (
        <NumberField
          integer
          label="Number of ties"
          value={s.ties}
          onChange={(ties) => patch({ ties })}
        />
      )}

      <FieldRow>
        <NumberField
          label="Tie length"
          unit="cm"
          value={s.tieLength}
          onChange={(tieLength) => patch({ tieLength })}
        />
        <NumberField
          label="Wire length per kg"
          unit="m"
          value={s.metresPerKg}
          onChange={(metresPerKg) => patch({ metresPerKg })}
        />
      </FieldRow>

      {isMat && (
        <Rows
          title="Bar mat"
          rows={[
            { label: "Bars counted along the length", value: fmt(mat?.barsAlongLength, 0), unit: "pcs" },
            { label: "Bars counted along the width", value: fmt(mat?.barsAlongWidth, 0), unit: "pcs" },
            { label: "Intersections, all layers", value: fmt(mat?.intersections, 0) },
          ]}
        />
      )}

      <Basis>
        <p>
          No. 16 GI tie wire. Wire length = <code>ties × tie length</code>. Weight ={" "}
          <code>wire length ÷ {TIE_WIRE_M_PER_KG}</code>: 1 kg of No. 16 GI wire is about{" "}
          {TIE_WIRE_M_PER_KG} m (Fajardo, Simplified Construction Estimate).
        </p>
        <p>
          Bar mat: bars each way = <code>side ÷ spacing</code>, rounded down, plus one.
          Intersections = <code>bars one way × bars the other way × layers</code>. Ties are the
          intersections, or half of them when every second one is tied.
        </p>
        <p>
          Ties are commonly 25 to 40 cm long depending on bar size. Concrete cover is not deducted
          from the mat. Ties at laps, stirrups, column ties and spacers are not in the bar mat
          count: add them with Count. No wastage is added.
        </p>
      </Basis>
    </ToolShell>
  );
}

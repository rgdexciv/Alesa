"use client";

import {
  fromDegrees,
  fromPercent,
  fromRatio,
  slopeOverRun,
  type Gradient,
} from "@/lib/calc/gradient";
import { fmt, fmtAuto, parseNum } from "@/lib/format";
import { useToolState } from "@/lib/store";
import { NumberField } from "../ui/NumberField";
import { Basis, ResultHero, Rows } from "../ui/Result";
import { ToolShell } from "../ui/ToolShell";

type Source = "percent" | "ratio" | "degrees";

const KEY = "earthwork-gradient";
const DEFAULTS = { source: "percent" as Source, value: "5", run: "10" };

const CONVERT: Record<Source, (value: number) => Gradient | null> = {
  percent: fromPercent,
  ratio: fromRatio,
  degrees: fromDegrees,
};

/** Plain number for a field: no thousands separator, trailing zeros trimmed. */
const fieldText = (value: number) => String(Number(value.toPrecision(5)));

export function GradientConverter() {
  const [s, patch, reset] = useToolState(KEY, DEFAULTS);

  const g = CONVERT[s.source](parseNum(s.value));
  const over = g ? slopeOverRun(g, parseNum(s.run)) : null;

  /** The field being typed in shows its own text; the other two show conversions. */
  const shown = (source: Source) =>
    s.source === source ? s.value : g ? fieldText(g[source]) : "";
  const edit = (source: Source) => (value: string) => patch({ source, value });

  return (
    <ToolShell
      title="Gradient converter"
      path="/earthwork/gradient/"
      storeKey={KEY}
      state={s}
      onReset={reset}
      summary={
        g && `${fmtAuto(g.percent)} % = 1 : ${fmtAuto(g.ratio)} = ${fmtAuto(g.degrees)}°`
      }
      hero={
        <ResultHero
          values={[
            { label: "Percent", value: fmtAuto(g?.percent), unit: "%" },
            { label: "Ratio", value: g ? `1:${fmtAuto(g.ratio)}` : fmt(null) },
            { label: "Degrees", value: g ? `${fmtAuto(g.degrees)}°` : fmt(null) },
          ]}
          note={g ? null : "Type a slope in any one field."}
        />
      }
    >
      <p className="text-ink-2">Type in any field. The other two follow.</p>
      <NumberField label="Percent" unit="%" value={shown("percent")} onChange={edit("percent")} />
      <NumberField
        label="Ratio, 1 vertical to n horizontal"
        unit="1 : n"
        value={shown("ratio")}
        onChange={edit("ratio")}
      />
      <NumberField
        label="Angle from horizontal"
        unit="deg"
        value={shown("degrees")}
        onChange={edit("degrees")}
        error={s.source === "degrees" && parseNum(s.value) >= 90 ? "Below 90." : null}
      />

      <NumberField
        label="Horizontal run, for rise and slope length"
        unit="m"
        value={s.run}
        onChange={(run) => patch({ run })}
      />
      <Rows
        title="Over this run"
        rows={[
          { label: "Rise or fall", value: fmt(over?.rise, 3), unit: "m" },
          { label: "Length along slope", value: fmt(over?.slopeLength, 3), unit: "m" },
        ]}
      />

      <Basis>
        <p>
          <code>percent = rise / run × 100</code>. <code>ratio n = run / rise</code>.{" "}
          <code>angle = atan(rise / run)</code>.
        </p>
        <p>
          The ratio here is 1 vertical to n horizontal, so 1 : 2 is steeper than 1 : 4. Some
          drawings write batters the other way round, horizontal first. Check the convention.
        </p>
      </Basis>
    </ToolShell>
  );
}

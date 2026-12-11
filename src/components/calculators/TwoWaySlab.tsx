"use client";

import { twoWaySlab, type SlabSystem, type SpanPosition, type TwoWayResult } from "@/lib/calc/rc-advanced";
import { STEEL_GRADES, type SteelGrade } from "@/lib/calc/rebar";
import { fmt, parseNum } from "@/lib/format";
import { useToolState } from "@/lib/store";
import { NumberField } from "../ui/NumberField";
import { Basis, ResultHero, Rows, type HeroStatus } from "../ui/Result";
import { Segmented } from "../ui/Segmented";
import { SelectField } from "../ui/SelectField";
import { FieldRow, ToolShell } from "../ui/ToolShell";
import { BAR_OPTIONS, FC_OPTIONS, FY_OPTIONS } from "./design-options";

const KEY = "design-two-way-slab";
const DEFAULTS = {
  short: "4",
  long: "5",
  supportWidth: "300",
  system: "beams" as SlabSystem,
  position: "interior" as SpanPosition,
  thickness: "125",
  cover: "20",
  fc: "20.7",
  fy: "275" as SteelGrade,
  barDiameter: "10",
  deadLoad: "1.5",
  liveLoad: "1.9",
};

const SYSTEMS = [
  { value: "beams" as const, label: "On beams", detail: "all four sides" },
  { value: "flat" as const, label: "Flat plate", detail: "on columns" },
];
const POSITIONS = [
  { value: "interior" as const, label: "Interior", detail: "span" },
  { value: "end" as const, label: "End", detail: "span" },
];
const SLAB_BARS = BAR_OPTIONS.filter((o) => Number(o.value) <= 16);

function directionRows(r: TwoWayResult | null, bar: string, beams: boolean) {
  if (!r) return [{ label: "Bars", value: fmt(null) }];
  return r.strips.flatMap((strip) => [
    {
      label: `${strip.location}, middle strip`,
      value: `${bar} at ${strip.middleStripSpacing}`,
      unit: "mm",
    },
    {
      label: `${strip.location}, column strip`,
      value: `${bar} at ${strip.columnStripSpacing}`,
      unit: "mm",
    },
    ...(beams
      ? [{ label: `${strip.location}, moment to the beam`, value: fmt(strip.beamMoment, 1), unit: "kN·m" }]
      : []),
  ]);
}

export function TwoWaySlab() {
  const [s, patch, reset] = useToolState(KEY, DEFAULTS);

  const short = parseNum(s.short);
  const long = parseNum(s.long);
  const common = {
    supportWidth: parseNum(s.supportWidth),
    system: s.system,
    position: s.position,
    thickness: parseNum(s.thickness),
    cover: parseNum(s.cover),
    fc: Number(s.fc),
    fy: STEEL_GRADES[s.fy].fy,
    barDiameter: Number(s.barDiameter),
    deadLoad: parseNum(s.deadLoad),
    liveLoad: parseNum(s.liveLoad),
  };
  const alongShort = twoWaySlab({ ...common, l1: short, l2: long });
  const alongLong = twoWaySlab({ ...common, l1: long, l2: short });
  const done = alongShort && alongLong;
  const beams = s.system === "beams";

  const ratio = long / short;
  const tightest = done
    ? Math.min(...[...alongShort.strips, ...alongLong.strips].flatMap((x) => [x.middleStripSpacing, x.columnStripSpacing]))
    : null;

  let status: HeroStatus | null = null;
  if (done) {
    const problems = [
      alongShort.thicknessOk ? null : `thinner than the ${fmt(Math.ceil(alongShort.minThickness), 0)} mm minimum`,
      ratio > 2 ? "long side over twice the short side: design it as a one-way slab" : null,
      ratio < 1 ? "enter the shorter span first" : null,
    ].filter(Boolean);
    status = problems.length
      ? { tone: "bad", text: `Check: ${problems.join("; ")}.` }
      : { tone: "ok", text: "Thickness meets the minimum." };
  }

  return (
    <ToolShell
      title="Two-way slab"
      path="/design/two-way-slab/"
      storeKey={KEY}
      state={s}
      onReset={reset}
      summary={
        done && tightest != null
          ? `${s.short} × ${s.long} m panel, ${s.thickness} mm: ${s.barDiameter} mm bars, closest spacing ${tightest} mm`
          : null
      }
      hero={
        <ResultHero
          values={[
            { label: `Closest ${s.barDiameter} mm at`, plain: true, value: tightest != null ? String(tightest) : fmt(null), unit: "mm" },
            { label: "Min thickness", value: done ? fmt(Math.ceil(alongShort.minThickness), 0) : fmt(null), unit: "mm" },
          ]}
          status={status}
          note={done ? null : "Enter spans, thickness and loads. If they are in, the slab is too thin for the moment."}
        />
      }
    >
      <Segmented legend="Slab system" value={s.system} options={SYSTEMS} onChange={(system) => patch({ system })} />
      <FieldRow>
        <NumberField label="Short span" unit="m" value={s.short} onChange={(value) => patch({ short: value })} />
        <NumberField label="Long span" unit="m" value={s.long} onChange={(value) => patch({ long: value })} />
      </FieldRow>
      <p className="-mt-3 text-label text-ink-2">Spans are centre to centre of supports.</p>
      <FieldRow>
        <NumberField
          label={beams ? "Beam width" : "Column size"}
          unit="mm"
          value={s.supportWidth}
          onChange={(supportWidth) => patch({ supportWidth })}
        />
        <NumberField label="Thickness" unit="mm" value={s.thickness} onChange={(thickness) => patch({ thickness })} />
      </FieldRow>
      <Segmented legend="Panel position" value={s.position} options={POSITIONS} onChange={(position) => patch({ position })} />
      <FieldRow>
        <NumberField label="Added dead load" unit="kPa" value={s.deadLoad} onChange={(deadLoad) => patch({ deadLoad })} />
        <NumberField label="Live load" unit="kPa" value={s.liveLoad} onChange={(liveLoad) => patch({ liveLoad })} />
      </FieldRow>
      <SelectField label="Concrete f'c" value={s.fc} options={FC_OPTIONS} onChange={(fc) => patch({ fc })} />
      <SelectField label="Steel fy" value={s.fy} options={FY_OPTIONS} onChange={(fy) => patch({ fy: fy as SteelGrade })} />
      <FieldRow>
        <SelectField label="Bar size" value={s.barDiameter} options={SLAB_BARS} onChange={(barDiameter) => patch({ barDiameter })} />
        <NumberField label="Clear cover" unit="mm" value={s.cover} onChange={(cover) => patch({ cover })} />
      </FieldRow>

      <Rows
        title="Panel"
        rows={[
          { label: "Factored load wu", value: fmt(alongShort?.wu, 2), unit: "kPa" },
          { label: "Static moment Mo, short span", value: fmt(alongShort?.Mo, 1), unit: "kN·m" },
          { label: "Static moment Mo, long span", value: fmt(alongLong?.Mo, 1), unit: "kN·m" },
          { label: "Column strip width", value: fmt(alongShort?.columnStripWidth, 2), unit: "m" },
          { label: "Minimum steel", value: fmt(alongShort?.AsMin, 0), unit: "mm²/m" },
          { label: "Largest bar spacing", value: fmt(alongShort?.maxSpacing, 0), unit: "mm" },
        ]}
      />
      <Rows title="Bars along the short span" rows={directionRows(alongShort, `${s.barDiameter} mm`, beams)} />
      <Rows title="Bars along the long span" rows={directionRows(alongLong, `${s.barDiameter} mm`, beams)} />

      <Basis>
        <p>
          NSCP 2015 Chapter 4 (ACI 318-14 section 8.10), direct design method. For each
          direction <code>Mo = wu·l2·ln² / 8</code>, with ln the clear span and l2 the span
          across. Support moments give top bars; midspan moments give bottom bars.
        </p>
        <p>
          Interior span: 65% of Mo at the supports, 35% at midspan. End span on beams: 16%, 57%,
          70% at the exterior support, midspan and first interior support. End span of a flat
          plate without an edge beam: 26%, 52%, 70%.
        </p>
        <p>
          On beams, taken as stiff, the column strip takes 90%, 75% or 45% of each moment for a
          span ratio l2/l1 of 0.5, 1 or 2, and the beam carries 85% of that. At an exterior
          support the share rises towards 100% as the edge beam gets weaker in torsion. Its
          stiffness is not an input, so the column strip and beam are sized for 100% and the
          middle strip for the stiff-beam share. In a flat plate the
          column strip takes 75% at interior supports, 60% at midspan and all of it at an
          exterior support.
        </p>
        <p>
          Minimum thickness: on stiff beams{" "}
          <code>ln·(0.8 + fy/1400) / (36 + 9β)</code>, at least 90 mm; flat plates ln/30 to
          ln/36 by steel grade and panel, at least 125 mm. Bars no further apart than 2h.
        </p>
        <p>
          The method needs three or more spans each way, panels no longer than twice their
          width, spans within a third of each other and live load at most twice the dead load.
          Punching shear at columns of a flat plate, beam design and deflection are not
          checked here.
        </p>
      </Basis>
    </ToolShell>
  );
}

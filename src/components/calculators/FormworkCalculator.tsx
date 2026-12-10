"use client";

import {
  FORM_FRAME_BDFT,
  formworkEstimate,
  type FormMember,
  type FormworkInput,
  type FrameSize,
  type PlywoodThickness,
} from "@/lib/calc/estimate";
import { fmt, parseNum } from "@/lib/format";
import { useToolState } from "@/lib/store";
import { NumberField } from "../ui/NumberField";
import { Basis, ResultHero, Rows } from "../ui/Result";
import { Segmented } from "../ui/Segmented";
import { FieldRow, ToolShell } from "../ui/ToolShell";

const KEY = "estimate-formworks";
const DEFAULTS = {
  member: "column" as FormMember,
  columnA: "0.30",
  columnB: "0.30",
  columnHeight: "3",
  beamWidth: "0.25",
  beamDepth: "0.40",
  beamLength: "4",
  slabLength: "5",
  slabWidth: "4",
  count: "1",
  plywood: "12" as PlywoodThickness,
  frame: "2x2" as FrameSize,
  waste: "0",
};

const MEMBERS: { value: FormMember; label: string }[] = [
  { value: "column", label: "Column" },
  { value: "beam", label: "Beam" },
  { value: "slab", label: "Slab" },
];
const PLYWOODS: { value: PlywoodThickness; label: string; detail: string }[] = [
  { value: "6", label: "6 mm", detail: "1/4 in" },
  { value: "12", label: "12 mm", detail: "1/2 in" },
];
const FRAMES: { value: FrameSize; label: string }[] = [
  { value: "2x2", label: "2 × 2 in" },
  { value: "2x3", label: "2 × 3 in" },
];
const FRAME_LABEL: Record<FrameSize, string> = { "2x2": "2 × 2", "2x3": "2 × 3" };
const MISSING: Record<FormMember, string> = {
  column: "Enter the column sides, height and quantity.",
  beam: "Enter the beam width, depth, length and quantity.",
  slab: "Enter the slab length, width and quantity.",
};

function toInput(s: typeof DEFAULTS): FormworkInput {
  const common = {
    count: parseNum(s.count),
    plywood: s.plywood,
    frame: s.frame,
    wastagePct: parseNum(s.waste),
  };
  if (s.member === "column") {
    return {
      ...common,
      member: "column",
      sideA: parseNum(s.columnA),
      sideB: parseNum(s.columnB),
      height: parseNum(s.columnHeight),
    };
  }
  if (s.member === "beam") {
    return {
      ...common,
      member: "beam",
      width: parseNum(s.beamWidth),
      depth: parseNum(s.beamDepth),
      length: parseNum(s.beamLength),
    };
  }
  return {
    ...common,
    member: "slab",
    length: parseNum(s.slabLength),
    width: parseNum(s.slabWidth),
  };
}

export function FormworkCalculator() {
  const [s, patch, reset] = useToolState(KEY, DEFAULTS);
  const r = formworkEstimate(toInput(s));
  const framed = s.member !== "slab";
  const factor = s.member === "slab" ? null : FORM_FRAME_BDFT[s.member][s.plywood][s.frame];
  const f = FORM_FRAME_BDFT;

  return (
    <ToolShell
      title="Formworks"
      path="/estimate/formworks/"
      storeKey={KEY}
      state={s}
      onReset={reset}
      summary={
        r &&
        `${fmt(r.area)} m² of ${s.member} forms: ${fmt(r.sheetsWhole, 0)} plywood (${s.plywood} mm)` +
          (r.lumberBdFt == null
            ? ""
            : `, ${fmt(r.lumberBdFt, 1)} bd ft of ${FRAME_LABEL[s.frame]} lumber`)
      }
      hero={
        <ResultHero
          values={[
            { label: "Plywood", value: fmt(r?.sheetsWhole, 0), unit: "pcs" },
            { label: "Frame lumber", value: fmt(r?.lumberBdFt, 1), unit: "bd ft" },
            { label: "Contact area", value: fmt(r?.area), unit: "m²" },
          ]}
          note={
            r
              ? framed
                ? null
                : "Slab: plywood only. Joists and scaffolding are estimated separately."
              : MISSING[s.member]
          }
        />
      }
    >
      <Segmented
        legend="Member"
        value={s.member}
        options={MEMBERS}
        onChange={(member) => patch({ member })}
      />

      {s.member === "column" && (
        <FieldRow columns={3}>
          <NumberField
            dense
            label="Side a"
            unit="m"
            value={s.columnA}
            onChange={(columnA) => patch({ columnA })}
          />
          <NumberField
            dense
            label="Side b"
            unit="m"
            value={s.columnB}
            onChange={(columnB) => patch({ columnB })}
          />
          <NumberField
            dense
            label="Height"
            unit="m"
            value={s.columnHeight}
            onChange={(columnHeight) => patch({ columnHeight })}
          />
        </FieldRow>
      )}
      {s.member === "beam" && (
        <FieldRow columns={3}>
          <NumberField
            dense
            label="Width b"
            unit="m"
            value={s.beamWidth}
            onChange={(beamWidth) => patch({ beamWidth })}
          />
          <NumberField
            dense
            label="Depth d"
            unit="m"
            value={s.beamDepth}
            onChange={(beamDepth) => patch({ beamDepth })}
          />
          <NumberField
            dense
            label="Length"
            unit="m"
            value={s.beamLength}
            onChange={(beamLength) => patch({ beamLength })}
          />
        </FieldRow>
      )}
      {s.member === "slab" && (
        <FieldRow>
          <NumberField
            label="Length"
            unit="m"
            value={s.slabLength}
            onChange={(slabLength) => patch({ slabLength })}
          />
          <NumberField
            label="Width"
            unit="m"
            value={s.slabWidth}
            onChange={(slabWidth) => patch({ slabWidth })}
          />
        </FieldRow>
      )}

      <FieldRow>
        <NumberField
          integer
          label={`Number of ${s.member}s`}
          value={s.count}
          onChange={(count) => patch({ count })}
        />
        <NumberField label="Wastage" unit="%" value={s.waste} onChange={(waste) => patch({ waste })} />
      </FieldRow>
      <Segmented
        legend="Plywood thickness"
        value={s.plywood}
        options={PLYWOODS}
        onChange={(plywood) => patch({ plywood })}
      />
      {framed && (
        <Segmented
          legend="Frame lumber size"
          value={s.frame}
          options={FRAMES}
          onChange={(frame) => patch({ frame })}
        />
      )}

      <Rows
        title="Breakdown"
        rows={[
          { label: "Plywood, exact", value: fmt(r?.sheets), unit: "pcs" },
          { label: `Contact area per ${s.member}`, value: fmt(r?.areaPerMember), unit: "m²" },
          ...(framed
            ? [{ label: "Frame lumber per plywood sheet", value: fmt(factor), unit: "bd ft" }]
            : []),
        ]}
      />

      <Basis>
        <p>
          Plywood forms on a lumber frame (Fajardo, Simplified Construction Estimate). Contact
          area of a column = <code>(2(a + b) + 0.20) × height</code>. Of a beam ={" "}
          <code>(b + 2d + 0.10) × length</code>, the two sides and the bottom. Of a slab ={" "}
          <code>length × width</code>.
        </p>
        <p>
          The <code>0.20</code> m and <code>0.10</code> m are allowances for the laps of the form.
          Plywood = <code>area ÷ 2.88</code>, the area in m² of one 1.20 × 2.40 m (4 ft × 8 ft)
          sheet, rounded up.
        </p>
        <p>
          Frame lumber = exact sheets × board feet per sheet. Column, 6 mm plywood:{" "}
          <code>{fmt(f.column["6"]["2x2"])}</code> for a 2 × 2 frame,{" "}
          <code>{fmt(f.column["6"]["2x3"])}</code> for 2 × 3. Column, 12 mm:{" "}
          <code>{fmt(f.column["12"]["2x2"])}</code> and <code>{fmt(f.column["12"]["2x3"])}</code>.
          Beam, 6 mm: <code>{fmt(f.beam["6"]["2x2"])}</code> and{" "}
          <code>{fmt(f.beam["6"]["2x3"])}</code>. Beam, 12 mm:{" "}
          <code>{fmt(f.beam["12"]["2x2"])}</code> and <code>{fmt(f.beam["12"]["2x3"])}</code>.
        </p>
        <p>
          Forms are often reused 3 or more times: divide the quantities by the number of uses.
          Wastage, if any, is added to plywood and lumber.
        </p>
        <p>
          For a slab only the plywood is counted: joists and scaffolding are estimated separately.
          Staging, braces, nails and form oil are not included for any member.
        </p>
      </Basis>
    </ToolShell>
  );
}

"use client";

import { smfBeam, smfColumn } from "@/lib/calc/rc-advanced";
import { STEEL_GRADES, type SteelGrade } from "@/lib/calc/rebar";
import { fmt, parseNum, parseOptional } from "@/lib/format";
import { useToolState } from "@/lib/store";
import { NumberField } from "../ui/NumberField";
import { Basis, ResultHero, Rows, type HeroStatus } from "../ui/Result";
import { Segmented } from "../ui/Segmented";
import { SelectField } from "../ui/SelectField";
import { FieldRow, ToolShell } from "../ui/ToolShell";
import { BAR_OPTIONS, FC_OPTIONS, FY_OPTIONS } from "./design-options";

type Member = "beam" | "column";

const KEY = "design-seismic-detail";
const DEFAULTS = {
  member: "beam" as Member,
  width: "300",
  depth: "500",
  cover: "40",
  clearLength: "5",
  barDiameter: "20",
  hoopDiameter: "10",
  hx: "200",
  fc: "27.6",
  fyt: "415" as SteelGrade,
  Pu: "",
  tiedBars: "8",
};

const MEMBERS = [
  { value: "beam" as const, label: "Beam" },
  { value: "column" as const, label: "Column" },
];
const HOOPS = BAR_OPTIONS.filter((o) => Number(o.value) <= 16);
/** Site figure: round down to 5 mm, because these are upper limits. */
const limit = (mm: number | undefined) => (mm == null ? fmt(null) : fmt(Math.floor(mm / 5 + 1e-9) * 5, 0));

export function SeismicDetailing() {
  const [s, patch, reset] = useToolState(KEY, DEFAULTS);
  const isBeam = s.member === "beam";

  const width = parseNum(s.width);
  const depth = parseNum(s.depth);
  const cover = parseNum(s.cover);
  const bar = Number(s.barDiameter);
  const hoop = Number(s.hoopDiameter);
  const clear = parseNum(s.clearLength) * 1000;
  const d = depth - cover - hoop - bar / 2;

  const beam = isBeam ? smfBeam(width, depth, d, clear, bar) : null;
  const column = isBeam
    ? null
    : smfColumn({
        width,
        depth,
        clearHeight: clear,
        barDiameter: bar,
        hoopDiameter: hoop,
        hx: parseNum(s.hx),
        cover,
        fc: Number(s.fc),
        fyt: STEEL_GRADES[s.fyt].fy,
        Pu: parseOptional(s.Pu) ?? 0,
        supportedBars: parseNum(s.tiedBars),
      });

  let status: HeroStatus | null = null;
  if (beam) {
    const problems = [
      beam.widthOk ? null : `width under ${fmt(beam.minWidth, 0)} mm`,
      beam.spanOk ? null : "clear span under 4d",
    ].filter(Boolean);
    status = problems.length
      ? { tone: "bad", text: `Section does not qualify: ${problems.join("; ")}.` }
      : { tone: "ok", text: "Section proportions qualify." };
  } else if (column) {
    const problems = [
      column.dimensionsOk ? null : "needs a least side of 250 mm and a side ratio of 0.4 or more",
      column.hxOk ? null : `tied bar spacing hx over ${column.hxLimit} mm`,
    ].filter(Boolean);
    status = problems.length
      ? { tone: "bad", text: `Section does not qualify: ${problems.join("; ")}.` }
      : { tone: "ok", text: "Section proportions qualify." };
  }
  const spacing = beam?.hoopSpacing ?? column?.hoopSpacing;
  const zone = beam?.hoopZone ?? column?.confinedLength;

  return (
    <ToolShell
      title="Seismic detailing"
      path="/design/seismic-detail/"
      storeKey={KEY}
      state={s}
      onReset={reset}
      summary={
        spacing != null && zone != null
          ? `${s.width} × ${s.depth} ${s.member}: ${s.hoopDiameter} mm hoops at ${limit(spacing)} mm over ${fmt(zone, 0)} mm`
          : null
      }
      hero={
        <ResultHero
          values={[
            { label: "Hoops at most", value: limit(spacing), unit: "mm" },
            { label: isBeam ? "From each support" : "From each joint", value: fmt(zone, 0), unit: "mm" },
          ]}
          status={status}
          note={spacing != null ? null : "Enter the section, bar sizes and clear length."}
        />
      }
    >
      <Segmented legend="Member of a special moment frame" value={s.member} options={MEMBERS} onChange={(member) => patch({ member })} />
      <FieldRow>
        <NumberField label="Width" unit="mm" value={s.width} onChange={(value) => patch({ width: value })} />
        <NumberField label="Depth" unit="mm" value={s.depth} onChange={(value) => patch({ depth: value })} />
      </FieldRow>
      <FieldRow>
        <NumberField
          label={isBeam ? "Clear span" : "Clear height"}
          unit="m"
          value={s.clearLength}
          onChange={(clearLength) => patch({ clearLength })}
        />
        <NumberField label="Clear cover" unit="mm" value={s.cover} onChange={(value) => patch({ cover: value })} />
      </FieldRow>
      <FieldRow>
        <SelectField
          label={isBeam ? "Smallest main bar" : "Vertical bar"}
          value={s.barDiameter}
          options={BAR_OPTIONS}
          onChange={(barDiameter) => patch({ barDiameter })}
        />
        <SelectField label="Hoop bar" value={s.hoopDiameter} options={HOOPS} onChange={(hoopDiameter) => patch({ hoopDiameter })} />
      </FieldRow>
      {!isBeam && (
        <>
          <NumberField
            label="Spacing of tied vertical bars, hx"
            unit="mm"
            value={s.hx}
            onChange={(hx) => patch({ hx })}
            hint="Largest centre-to-centre distance between bars held by a hoop corner or crosstie. At most 350 mm, or 200 mm in a heavily loaded column."
          />
          <SelectField label="Concrete f'c" value={s.fc} options={FC_OPTIONS} onChange={(fc) => patch({ fc })} />
          <SelectField label="Hoop steel fyt" value={s.fyt} options={FY_OPTIONS} onChange={(fyt) => patch({ fyt: fyt as SteelGrade })} />
          <NumberField
            label="Factored axial load Pu, optional"
            unit="kN"
            value={s.Pu}
            onChange={(Pu) => patch({ Pu })}
            hint={`Enter it when it is more than ${column ? fmt(column.axialThreshold, 0) : "0.3·Ag·f'c in"} kN. It then adds a third hoop area check.`}
          />
          {column?.highAxial && (
            <NumberField
              label="Vertical bars tied by a hoop corner or crosstie"
              value={s.tiedBars}
              onChange={(tiedBars) => patch({ tiedBars })}
              hint="Count around the core. A heavily loaded column needs every bar tied."
            />
          )}
        </>
      )}

      {isBeam ? (
        <Rows
          title="Beam hoops and stirrups"
          rows={[
            { label: "Effective depth d", value: fmt(d > 0 ? d : null, 0), unit: "mm" },
            { label: "Hoop zone from each support face, 2h", value: fmt(beam?.hoopZone, 0), unit: "mm" },
            { label: "First hoop from the face, at most", value: fmt(beam?.firstHoop, 0), unit: "mm" },
            { label: "Hoop spacing in the zone, at most", value: limit(beam?.hoopSpacing), unit: "mm" },
            { label: "Stirrup spacing elsewhere, at most", value: limit(beam?.spacingElsewhere), unit: "mm" },
            { label: "Hoop spacing over a lap, at most", value: limit(beam?.spliceSpacing), unit: "mm" },
            { label: "Smallest web width", value: fmt(beam?.minWidth, 0), unit: "mm" },
          ]}
        />
      ) : (
        <Rows
          title="Column hoops"
          rows={[
            { label: "Confined length lo from each joint", value: fmt(column?.confinedLength, 0), unit: "mm" },
            { label: "Hoop spacing within lo, at most", value: limit(column?.hoopSpacing), unit: "mm" },
            { label: "Hoop spacing elsewhere, at most", value: limit(column?.spacingElsewhere), unit: "mm" },
            { label: "Limit so from bar spacing", value: fmt(column?.so, 0), unit: "mm" },
            { label: "Heavily loaded above 0.3·Ag·f'c", value: fmt(column?.axialThreshold, 0), unit: "kN" },
            { label: "Hoop area across the width, Ash", value: fmt(column?.AshAcrossWidth, 0), unit: "mm²" },
            { label: `Legs of ${s.hoopDiameter} mm across the width`, value: column ? String(column.legsAcrossWidth) : fmt(null) },
            { label: "Hoop area across the depth, Ash", value: fmt(column?.AshAcrossDepth, 0), unit: "mm²" },
            { label: `Legs of ${s.hoopDiameter} mm across the depth`, value: column ? String(column.legsAcrossDepth) : fmt(null) },
          ]}
        />
      )}

      <Basis>
        <p>
          NSCP 2015 Section 418 (ACI 318-14 Chapter 18), special moment frames, required for
          concrete frames resisting earthquakes in Seismic Zone 4. Spacings are upper limits,
          rounded down to 5 mm.
        </p>
        {isBeam ? (
          <>
            <p>
              Hoops over <code>2h</code> from each support face, the first within 50 mm, spaced
              at no more than the least of <code>d/4</code>, six diameters of the smallest main
              bar and 150 mm. Elsewhere, stirrups with seismic hooks at <code>d/2</code> or
              less.
            </p>
            <p>
              Web width at least <code>0.3h</code> and at least 200 mm, as the 2019 second
              printing reads; the first printing asked for the smaller of <code>0.3h</code> and
              250 mm. Clear span at least <code>4d</code>. Steel ratio at most 0.025, with two
              bars continuous top and bottom. Positive moment strength at the joint face at
              least half the negative.
            </p>
            <p>
              No lap splices in joints, within <code>2h</code> of a joint face or where the
              beam yields. Hoops over a lap at the smaller of <code>d/4</code> and 100 mm.
            </p>
          </>
        ) : (
          <>
            <p>
              Confined length <code>lo</code>: the largest of the column depth, one sixth of the
              clear height and 450 mm. Hoop spacing within it: the least of a quarter of the
              smaller side, six bar diameters and <code>so = 100 + (350 − hx) / 3</code>, with
              so between 100 and 150 mm. Elsewhere: six bar diameters or 150 mm.
            </p>
            <p>
              Hoop area each way: the larger of{" "}
              <code>0.3·s·bc·f&apos;c / fyt × (Ag/Ach − 1)</code> and{" "}
              <code>0.09·s·bc·f&apos;c / fyt</code>, with the core measured to the outside of
              the hoops. When Pu is more than <code>0.3·Ag·f&apos;c</code>, or f&apos;c is over
              70 MPa, also <code>0.2·kf·kn·Pu·s·bc / (fyt·Ach)</code>, with{" "}
              <code>kf = f&apos;c/175 + 0.6</code>, at least 1, and{" "}
              <code>kn = nl / (nl − 2)</code> for nl tied bars. Every vertical bar must then be
              tied and hx kept to 200 mm.
            </p>
            <p>
              Least side 250 mm as the 2019 second printing reads (300 mm in the first), side
              ratio 0.4 or more, vertical steel 1% to 6%, lap splices
              only in the middle half of the height. Column flexural strengths at a joint must
              total at least 1.2 times the beam strengths.
            </p>
          </>
        )}
        <p>
          Main bars in special moment frames are limited to Grade 420, sold as Grade 60 or 415
          (Table 420.2.2.4(a)). Not covered: joint shear, the capacity design shear of beams
          and columns, the steel ratio checks, and walls.
        </p>
      </Basis>
    </ToolShell>
  );
}

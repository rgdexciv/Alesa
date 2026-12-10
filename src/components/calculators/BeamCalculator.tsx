"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { analyzeBeam, bendingStress, flexuralStiffness } from "@/lib/calc/beam";
import { fmt, parseNum, parseOptional } from "@/lib/format";
import { useToolState } from "@/lib/store";
import { NumberField } from "../ui/NumberField";
import { Basis, ResultHero, Rows } from "../ui/Result";
import { FieldRow, ToolShell } from "../ui/ToolShell";
import { BeamDiagrams } from "./BeamDiagrams";

export const BEAM_KEY = "structural-beam-ph";
export const BEAM_DEFAULTS = {
  span: "6",
  udl: "10",
  pointLoad: "0",
  pointAt: "3",
  E: "200",
  I: "8495",
  /** Section modulus, cm³. Filled when a section is picked from the table. */
  W: "547.4",
  /** Designation of the picked section; cleared when I is typed by hand. */
  section: "W12×26",
};

export function BeamCalculator() {
  const [s, patch, reset] = useToolState(BEAM_KEY, BEAM_DEFAULTS);
  const [cursor, setCursor] = useState<number | null>(null);

  const span = parseNum(s.span);
  const udl = parseOptional(s.udl) ?? 0;
  const P = parseOptional(s.pointLoad) ?? 0;
  const a = parseNum(s.pointAt);
  const E = parseNum(s.E);
  const I = parseNum(s.I);
  const W = parseNum(s.W);

  const hasPoint = P > 0;
  const pointOffSpan = hasPoint && span > 0 && !(a >= 0 && a <= span);
  const point = hasPoint && !pointOffSpan && Number.isFinite(a) ? { P, a } : null;
  const EI = E > 0 && I > 0 ? flexuralStiffness(E, I) : null;

  const r = analyzeBeam({ span, udl, pointLoads: hasPoint ? [{ P, a }] : [], EI });

  const deflectionMm = r?.deflection != null ? r.deflection * 1000 : null;
  const stress = r && s.section && W > 0 ? bendingStress(r.Mmax, W) : null;
  const note = r
    ? null
    : pointOffSpan
      ? "Move the point load onto the span."
      : "Enter a span and at least one load.";

  return (
    <ToolShell
      title="Beam analysis"
      path="/structural/beam/"
      storeKey={BEAM_KEY}
      state={s}
      onReset={() => {
        reset();
        setCursor(null);
      }}
      summary={
        r &&
        `${s.span} m span: M ${fmt(r.Mmax, 1)} kN·m, V ${fmt(r.Vmax, 1)} kN` +
          (deflectionMm != null ? `, deflection ${fmt(deflectionMm, 1)} mm` : "")
      }
      hero={
        <ResultHero
          values={[
            { label: "M max", value: fmt(r?.Mmax, 1), unit: "kN·m" },
            { label: "V max", value: fmt(r?.Vmax, 1), unit: "kN" },
            { label: "Deflection", value: fmt(deflectionMm, 1), unit: "mm" },
          ]}
          note={note}
        />
      }
    >
      <NumberField
        label="Span, simply supported"
        unit="m"
        value={s.span}
        onChange={(value) => patch({ span: value })}
      />
      <NumberField
        label="Uniform load, full span"
        unit="kN/m"
        value={s.udl}
        onChange={(value) => patch({ udl: value })}
        hint="Enter 0 for none. Include self weight."
      />
      <FieldRow>
        <NumberField
          label="Point load"
          unit="kN"
          value={s.pointLoad}
          onChange={(value) => patch({ pointLoad: value })}
        />
        <NumberField
          label="From left support"
          unit="m"
          value={s.pointAt}
          onChange={(value) => patch({ pointAt: value })}
          error={pointOffSpan ? "Outside the span." : null}
        />
      </FieldRow>

      <fieldset className="flex flex-col gap-3 rounded-md border-2 border-line-soft p-3">
        <legend className="px-1 text-label font-bold">Stiffness, for deflection</legend>
        <FieldRow>
          <NumberField
            label="Modulus E"
            unit="GPa"
            value={s.E}
            onChange={(value) => patch({ E: value })}
          />
          <NumberField
            label="Inertia I"
            unit="cm⁴"
            value={s.I}
            onChange={(value) => patch({ I: value, W: "", section: "" })}
          />
        </FieldRow>
        <p className="text-label text-ink-2">
          {s.section ? (
            <>
              Using <b className="font-semibold text-ink">{s.section}</b>, strong axis.{" "}
            </>
          ) : null}
          Steel 200 GPa. Concrete 25 to 30. Softwood about 10.
        </p>
        <Link
          href="/structural/sections/"
          className="control flex min-h-14 items-center justify-between gap-2 rounded-md border-2 border-line px-4 text-control font-bold transition-transform duration-100 active:scale-[0.98] active:bg-surface"
        >
          Pick a steel section
          <ArrowRight aria-hidden="true" className="size-5" />
        </Link>
      </fieldset>

      {r && (
        <BeamDiagrams
          span={span}
          udl={udl}
          point={point}
          result={r}
          cursor={cursor ?? r.xM / span}
          onCursor={setCursor}
        />
      )}

      <Rows
        title="Results"
        rows={[
          { label: "Reaction, left", value: fmt(r?.Ra, 2), unit: "kN" },
          { label: "Reaction, right", value: fmt(r?.Rb, 2), unit: "kN" },
          { label: "M max at", value: fmt(r?.xM, 2), unit: "m" },
          { label: "Deflection max at", value: fmt(r?.xDeflection, 2), unit: "m" },
          {
            label: "Span / deflection",
            value: r?.spanRatio != null ? `L/${fmt(r.spanRatio, 0)}` : fmt(null),
          },
          ...(s.section
            ? [{ label: `Bending stress, ${s.section}`, value: fmt(stress, 1), unit: "MPa" }]
            : []),
        ]}
      />

      <Basis>
        <p>
          Elastic analysis of a simply supported beam by superposition. Loads act downward.
          Deflection ignores shear deformation.
        </p>
        <p>
          Uniform load: <code>M = wL²/8</code>, <code>V = wL/2</code>,{" "}
          <code>δ = 5wL⁴ / 384EI</code>.
        </p>
        <p>
          Point load at a, with b = L − a: <code>M = Pab/L</code>,{" "}
          <code>δ = Pb(L² − b²)^1.5 / (9√3 · EI · L)</code> for the shorter side b.
        </p>
        <p>
          Bending stress = <code>M / W</code>, elastic section modulus. Results are service
          values with no load factors. Check strength, buckling and deflection limits to your
          design code.
        </p>
      </Basis>
    </ToolShell>
  );
}

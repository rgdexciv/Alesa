"use client";

import { GALLONS_PER_PAIL, paintEstimate } from "@/lib/calc/estimate";
import { fmt, parseNum } from "@/lib/format";
import { useToolState } from "@/lib/store";
import { NumberField } from "../ui/NumberField";
import { Basis, ResultHero, Rows } from "../ui/Result";
import { FieldRow, ToolShell } from "../ui/ToolShell";

const KEY = "estimate-paint";
const DEFAULTS = {
  length: "10",
  height: "3",
  openings: "0",
  sides: "1",
  coverage: "25",
  primerCoats: "1",
  topcoatCoats: "2",
  waste: "5",
};

export function PaintCalculator() {
  const [s, patch, reset] = useToolState(KEY, DEFAULTS);

  const r = paintEstimate({
    length: parseNum(s.length),
    height: parseNum(s.height),
    openingsArea: parseNum(s.openings),
    sides: parseNum(s.sides),
    coverage: parseNum(s.coverage),
    primerCoats: parseNum(s.primerCoats),
    topcoatCoats: parseNum(s.topcoatCoats),
    wastagePct: parseNum(s.waste),
  });

  const gross = parseNum(s.length) * parseNum(s.height);
  const openingsTooLarge = gross > 0 && parseNum(s.openings) >= gross;

  return (
    <ToolShell
      title="Painting"
      path="/estimate/paint/"
      storeKey={KEY}
      state={s}
      onReset={reset}
      summary={
        r &&
        `${fmt(r.area)} m²: ${fmt(r.primer.gallonsWhole, 0)} gal primer, ${fmt(r.topcoat.gallonsWhole, 0)} gal topcoat (${s.topcoatCoats} coats)`
      }
      hero={
        <ResultHero
          values={[
            { label: "Primer", value: fmt(r?.primer.gallonsWhole, 0), unit: "gal" },
            { label: "Topcoat", value: fmt(r?.topcoat.gallonsWhole, 0), unit: "gal" },
            { label: "Area", value: fmt(r?.area), unit: "m²" },
          ]}
          note={r ? null : "Enter the length, height, coverage and coats."}
        />
      }
    >
      <FieldRow>
        <NumberField label="Length" unit="m" value={s.length} onChange={(length) => patch({ length })} />
        <NumberField label="Height" unit="m" value={s.height} onChange={(height) => patch({ height })} />
      </FieldRow>
      <FieldRow>
        <NumberField
          label="Openings"
          unit="m²"
          value={s.openings}
          onChange={(openings) => patch({ openings })}
          error={openingsTooLarge ? "Larger than the surface." : null}
        />
        <NumberField
          integer
          label="Sides or surfaces"
          value={s.sides}
          onChange={(sides) => patch({ sides })}
        />
      </FieldRow>
      <FieldRow>
        <NumberField
          integer
          label="Primer coats"
          value={s.primerCoats}
          onChange={(primerCoats) => patch({ primerCoats })}
        />
        <NumberField
          integer
          label="Topcoat coats"
          value={s.topcoatCoats}
          onChange={(topcoatCoats) => patch({ topcoatCoats })}
        />
      </FieldRow>
      <FieldRow>
        <NumberField
          label="Coverage per coat"
          unit="m²/gal"
          hint="One 4-litre gallon."
          value={s.coverage}
          onChange={(coverage) => patch({ coverage })}
        />
        <NumberField label="Wastage" unit="%" value={s.waste} onChange={(waste) => patch({ waste })} />
      </FieldRow>

      <Rows
        title="Breakdown"
        rows={[
          { label: "Primer, exact", value: fmt(r?.primer.gallons), unit: "gal" },
          { label: "Topcoat, exact", value: fmt(r?.topcoat.gallons), unit: "gal" },
          { label: "Primer in 16-litre pails", value: fmt(r?.primer.pails, 0), unit: "pails" },
          { label: "Topcoat in 16-litre pails", value: fmt(r?.topcoat.pails, 0), unit: "pails" },
        ]}
      />

      <Basis>
        <p>
          Gallons = <code>area × coats ÷ coverage × (1 + wastage)</code>, worked out for the primer
          and for the topcoat and rounded up to whole 4-litre gallons. Area ={" "}
          <code>(length × height − openings) × surfaces</code>.
        </p>
        <p>
          A 16-litre pail holds {GALLONS_PER_PAIL} gallons: pails ={" "}
          <code>gallons ÷ {GALLONS_PER_PAIL}</code>, rounded up. The pails are the same paint in a
          bigger container, not an addition to the gallons.
        </p>
        <p>
          Makers print about <code>30</code> to <code>35</code> m² per 4-litre gallon per coat
          for latex topcoats, and <code>20</code> to <code>30</code> for primers, sealers and
          elastomeric paint. The default of 25 buys a little extra. Rough or unprimed surfaces take more. Follow the
          can.
        </p>
        <p>
          Putty, skim coat, concrete neutralizer, thinner, rollers and scaffolding are not
          included.
        </p>
      </Basis>
    </ToolShell>
  );
}

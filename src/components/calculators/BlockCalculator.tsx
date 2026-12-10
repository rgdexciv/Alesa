"use client";

import { masonryEstimate } from "@/lib/calc/masonry";
import { fmt, parseNum } from "@/lib/format";
import { useToolState } from "@/lib/store";
import { NumberField } from "../ui/NumberField";
import { Basis, ResultHero, Rows } from "../ui/Result";
import { Segmented } from "../ui/Segmented";
import { SelectField } from "../ui/SelectField";
import { FieldRow, ToolShell } from "../ui/ToolShell";

/** Actual unit sizes in mm: length, height, thickness. */
const PRESETS: Record<string, { label: string; size: [string, string, string] }> = {
  block100: { label: "Block 400 × 200 × 100", size: ["390", "190", "90"] },
  block150: { label: "Block 400 × 200 × 150", size: ["390", "190", "140"] },
  block200: { label: "Block 400 × 200 × 200", size: ["390", "190", "190"] },
  brick: { label: "Modular brick 200 × 100 × 100", size: ["190", "90", "90"] },
};

const PRESET_OPTIONS = Object.entries(PRESETS).map(([value, preset]) => ({
  value,
  label: preset.label,
}));

const MORTARS = ["3", "4", "5", "6"].map((sand) => ({ value: sand, label: `1:${sand}` }));
const BAGS = [
  { value: "50", label: "50 kg" },
  { value: "40", label: "40 kg" },
  { value: "25", label: "25 kg" },
];

const KEY = "concrete-block";
const DEFAULTS = {
  wallLength: "6",
  wallHeight: "3",
  openings: "0",
  preset: "block150",
  unitLength: "390",
  unitHeight: "190",
  unitThickness: "140",
  joint: "10",
  waste: "5",
  mortar: "4",
  bag: "50",
};

export function BlockCalculator() {
  const [s, patch, reset] = useToolState(KEY, DEFAULTS);

  const r = masonryEstimate({
    wallLength: parseNum(s.wallLength),
    wallHeight: parseNum(s.wallHeight),
    openingsArea: parseNum(s.openings),
    unitLength: parseNum(s.unitLength),
    unitHeight: parseNum(s.unitHeight),
    unitThickness: parseNum(s.unitThickness),
    joint: parseNum(s.joint),
    wastagePct: parseNum(s.waste),
    mortarSandParts: parseNum(s.mortar),
    bagKg: parseNum(s.bag),
  });

  const gross = parseNum(s.wallLength) * parseNum(s.wallHeight);
  const openingsTooLarge = gross > 0 && parseNum(s.openings) >= gross;

  const choosePreset = (preset: string) => {
    const [unitLength, unitHeight, unitThickness] = PRESETS[preset].size;
    patch({ preset, unitLength, unitHeight, unitThickness });
  };

  return (
    <ToolShell
      title="Block & mortar estimator"
      path="/concrete/block/"
      storeKey={KEY}
      state={s}
      onReset={reset}
      summary={
        r &&
        `${fmt(r.netArea)} m² wall: ${fmt(r.unitsToOrder, 0)} units, ${r.cementBagsWhole} bags cement, ${fmt(r.sandVolume)} m³ sand`
      }
      hero={
        <ResultHero
          values={[
            { label: "Units", value: r ? fmt(r.unitsToOrder, 0) : fmt(null) },
            { label: "Cement", value: r ? String(r.cementBagsWhole) : fmt(null), unit: "bags" },
            { label: "Sand", value: fmt(r?.sandVolume), unit: "m³" },
          ]}
          note={r ? null : "Enter the wall and unit sizes."}
        />
      }
    >
      <FieldRow>
        <NumberField
          label="Wall length"
          unit="m"
          value={s.wallLength}
          onChange={(wallLength) => patch({ wallLength })}
        />
        <NumberField
          label="Wall height"
          unit="m"
          value={s.wallHeight}
          onChange={(wallHeight) => patch({ wallHeight })}
        />
      </FieldRow>
      <FieldRow>
        <NumberField
          label="Openings"
          unit="m²"
          value={s.openings}
          onChange={(openings) => patch({ openings })}
          error={openingsTooLarge ? "Larger than the wall." : null}
        />
        <NumberField label="Wastage" unit="%" value={s.waste} onChange={(waste) => patch({ waste })} />
      </FieldRow>

      <SelectField
        label="Masonry unit, nominal size in mm"
        value={s.preset}
        options={PRESET_OPTIONS}
        placeholder="Custom size"
        onChange={choosePreset}
      />
      <FieldRow columns={3}>
        <NumberField
          dense
          label="Length, mm"
          value={s.unitLength}
          onChange={(unitLength) => patch({ unitLength, preset: "custom" })}
        />
        <NumberField
          dense
          label="Height, mm"
          value={s.unitHeight}
          onChange={(unitHeight) => patch({ unitHeight, preset: "custom" })}
        />
        <NumberField
          dense
          label="Thick, mm"
          value={s.unitThickness}
          onChange={(unitThickness) => patch({ unitThickness, preset: "custom" })}
        />
      </FieldRow>
      <NumberField
        label="Mortar joint"
        unit="mm"
        value={s.joint}
        onChange={(joint) => patch({ joint })}
        hint="Actual unit size plus one joint gives the nominal size."
      />
      <Segmented
        legend="Mortar mix, cement : sand"
        value={s.mortar}
        options={MORTARS}
        onChange={(mortar) => patch({ mortar })}
      />
      <Segmented legend="Cement bag" value={s.bag} options={BAGS} onChange={(bag) => patch({ bag })} />

      <Rows
        title="Breakdown"
        rows={[
          { label: "Net wall area", value: fmt(r?.netArea), unit: "m²" },
          { label: "Units per m²", value: fmt(r?.unitsPerM2, 1) },
          { label: "Units before wastage", value: fmt(r?.units, 0) },
          { label: "Mortar in joints", value: fmt(r?.mortarWetVolume, 3), unit: "m³" },
          { label: "Dry mortar materials", value: fmt(r?.mortarDryVolume, 3), unit: "m³" },
          { label: "Cement, exact", value: fmt(r?.cementBags), unit: "bags" },
        ]}
      />

      <Basis>
        <p>
          <code>Units per m² = 1 / ((length + joint) × (height + joint))</code>. Wastage is added
          to both units and mortar.
        </p>
        <p>
          Mortar = wall volume less unit volume, for fully bedded joints, ×{" "}
          <code>1.33</code> for dry materials. Cement at <code>1440 kg/m³</code>.
        </p>
        <p>
          Hollow blocks laid on face shells use less mortar than shown. Core fill, plaster and
          lintels are not included.
        </p>
      </Basis>
    </ToolShell>
  );
}

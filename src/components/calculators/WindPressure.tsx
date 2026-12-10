"use client";

import { wallPressures, type Exposure } from "@/lib/calc/nscp";
import { fmt, parseNum, parseOptional } from "@/lib/format";
import { useToolState } from "@/lib/store";
import { NumberField } from "../ui/NumberField";
import { Basis, ResultHero, Rows } from "../ui/Result";
import { Segmented } from "../ui/Segmented";
import { SelectField } from "../ui/SelectField";
import { FieldRow, ToolShell } from "../ui/ToolShell";

const KEY = "design-wind";
const DEFAULTS = {
  speed: "250",
  exposure: "C" as Exposure,
  roofHeight: "10",
  z: "",
  Kzt: "1",
  Kd: "0.85",
  G: "0.85",
  leeward: "-0.5",
  enclosure: "0.18" as "0.18" | "0.55",
};

const EXPOSURES: { value: Exposure; label: string; detail: string }[] = [
  { value: "B", label: "B", detail: "town, trees" },
  { value: "C", label: "C", detail: "open land" },
  { value: "D", label: "D", detail: "coast, flat" },
];
const LEEWARD = [
  { value: "-0.5", label: "Length / width up to 1: −0.5" },
  { value: "-0.3", label: "Length / width of 2: −0.3" },
  { value: "-0.2", label: "Length / width of 4 or more: −0.2" },
];
const ENCLOSURE = [
  { value: "0.18" as const, label: "Enclosed", detail: "±0.18" },
  { value: "0.55" as const, label: "Partly open", detail: "±0.55" },
];

export function WindPressure() {
  const [s, patch, reset] = useToolState(KEY, DEFAULTS);

  const roofHeight = parseNum(s.roofHeight);
  const z = parseOptional(s.z) ?? roofHeight;
  const r = wallPressures({
    speedKph: parseNum(s.speed),
    exposure: s.exposure,
    roofHeight,
    z,
    Kzt: parseNum(s.Kzt),
    Kd: parseNum(s.Kd),
    G: parseNum(s.G),
    leewardCp: Number(s.leeward),
    GCpi: Number(s.enclosure),
  });

  return (
    <ToolShell
      title="Wind pressure"
      path="/design/wind/"
      storeKey={KEY}
      state={s}
      onReset={reset}
      summary={
        r &&
        `${s.speed} km/h, exposure ${s.exposure}, ${s.roofHeight} m: qh ${fmt(r.qh, 2)} kPa, walls ${fmt(r.combined, 2)} kPa`
      }
      hero={
        <ResultHero
          values={[
            { label: "qh, roof level", plain: true, value: fmt(r?.qh, 2), unit: "kPa" },
            { label: "Windward", value: fmt(r?.windward, 2), unit: "kPa" },
            { label: "Both walls", value: fmt(r?.combined, 2), unit: "kPa" },
          ]}
          note={r ? null : "Enter wind speed and roof height. The wall height cannot exceed the roof."}
        />
      }
    >
      <NumberField
        label="Basic wind speed V"
        unit="km/h"
        value={s.speed}
        onChange={(speed) => patch({ speed })}
        hint="From the NSCP 2015 wind map for the site and occupancy category."
      />
      <Segmented legend="Exposure category" value={s.exposure} options={EXPOSURES} onChange={(exposure) => patch({ exposure })} />
      <FieldRow>
        <NumberField label="Mean roof height h" unit="m" value={s.roofHeight} onChange={(value) => patch({ roofHeight: value })} />
        <NumberField
          label="Height on wall z"
          unit="m"
          value={s.z}
          onChange={(value) => patch({ z: value })}
          error={z > roofHeight ? "Above the roof." : null}
          hint="Empty uses h."
        />
      </FieldRow>
      <FieldRow columns={3}>
        <NumberField dense label="Kzt, terrain" value={s.Kzt} onChange={(Kzt) => patch({ Kzt })} />
        <NumberField dense label="Kd, direction" value={s.Kd} onChange={(Kd) => patch({ Kd })} />
        <NumberField dense label="G, gust" value={s.G} onChange={(G) => patch({ G })} />
      </FieldRow>
      <SelectField label="Leeward wall coefficient" value={s.leeward} options={LEEWARD} onChange={(leeward) => patch({ leeward })} />
      <Segmented legend="Enclosure, internal pressure" value={s.enclosure} options={ENCLOSURE} onChange={(enclosure) => patch({ enclosure })} />

      <Rows
        title="Velocity pressure"
        rows={[
          { label: "Kz at height z", value: fmt(r?.Kz, 2) },
          { label: "Kh at roof height", value: fmt(r?.Kh, 2) },
          { label: "qz", value: fmt(r?.qz, 2), unit: "kPa" },
          { label: "qh", value: fmt(r?.qh, 2), unit: "kPa" },
        ]}
      />
      <Rows
        title="Wall pressures, main frame"
        rows={[
          { label: "Windward wall, pushing in", value: fmt(r?.windward, 2), unit: "kPa" },
          { label: "Leeward wall, suction", value: fmt(r?.leeward, 2), unit: "kPa" },
          { label: "Side walls, suction", value: fmt(r?.side, 2), unit: "kPa" },
          { label: "Internal, either way", value: r ? `±${fmt(r.internal, 2)}` : fmt(null), unit: "kPa" },
          { label: "Windward plus leeward", value: fmt(r?.combined, 2), unit: "kPa" },
        ]}
      />

      <Basis>
        <p>
          NSCP 2015 Section 207, directional procedure for the main wind-force resisting system
          (after ASCE 7-10). <code>qz = 0.613·Kz·Kzt·Kd·V²</code> in N/m², with V in m/s.
        </p>
        <p>
          <code>Kz = 2.01·(z / zg)^(2/α)</code>, taking z as at least 4.6 m. Exposure B: α 7.0,
          zg 366 m. C: α 9.5, zg 274 m. D: α 11.5, zg 213 m.
        </p>
        <p>
          External wall pressure <code>p = q·G·Cp</code>: windward Cp = 0.8 with qz, leeward and
          side walls with qh, side walls Cp = −0.7. Internal pressure <code>qh·GCpi</code> acts
          both ways and cancels across the whole building, but not on a single wall.
        </p>
        <p>
          The basic wind speed is a 3-second gust at strength level, read from the code maps;
          this tool does not store them. Roof pressures, cladding and components, topography and
          the code minimum pressure are not covered.
        </p>
      </Basis>
    </ToolShell>
  );
}

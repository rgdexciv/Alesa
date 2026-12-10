"use client";

import { ChevronDown, Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import {
  STEEL_SECTIONS,
  searchSections,
  type SectionFamily,
  type SteelSection,
} from "@/lib/data/steel-sections";
import { fmt } from "@/lib/format";
import { useToolState } from "@/lib/store";
import { Button } from "../ui/Button";
import { Segmented } from "../ui/Segmented";
import { BEAM_DEFAULTS, BEAM_KEY } from "./BeamCalculator";

type FamilyFilter = SectionFamily | "all";

const KEY = "structural-sections-ph";
const DEFAULTS = { query: "", family: "all" as FamilyFilter };

const FAMILIES: { value: FamilyFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "W", label: "W" },
  { value: "C", label: "C" },
  { value: "H", label: "H" },
  { value: "L", label: "L" },
  { value: "LC", label: "LC" },
];

const plain = (value: number) => String(value);
/** Handbook-style figure: whole numbers when large, one decimal when small. */
const figure = (value: number) => fmt(value, value < 100 ? 2 : value < 1000 ? 1 : 0);

export function SectionsBrowser() {
  const router = useRouter();
  const searchId = useId();
  const [s, patch] = useToolState(KEY, DEFAULTS);
  const [, patchBeam] = useToolState(BEAM_KEY, BEAM_DEFAULTS);
  const [open, setOpen] = useState<string | null>(null);

  const matches = searchSections(s.query, s.family);

  const sendToBeam = (section: SteelSection) => {
    patchBeam({
      E: "200",
      I: plain(section.Ix),
      W: plain(section.Wx),
      section: section.designation,
    });
    router.push("/structural/beam/");
  };

  return (
    <main className="mx-auto w-full max-w-xl px-4 pb-8">
      <h1 className="mb-3 mt-4 text-title font-bold">Steel sections</h1>

      <div className="flex flex-col gap-4">
        <div>
          <label htmlFor={searchId} className="mb-1.5 block text-label font-semibold">
            Search by designation or size
          </label>
          <div className="flex h-14 items-center gap-2 rounded-md border-2 border-line px-3 has-[input:focus-visible]:outline-3 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-ink">
            <Search aria-hidden="true" className="size-5 shrink-0" />
            <input
              id={searchId}
              type="search"
              enterKeyHint="search"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="characters"
              spellCheck={false}
              placeholder="W8x31, 200x100, L50x6"
              value={s.query}
              onChange={(event) => patch({ query: event.target.value })}
              className="kbd h-full w-full min-w-0 flex-1 bg-transparent font-mono text-input font-semibold outline-none placeholder:font-sans placeholder:text-control placeholder:font-normal placeholder:text-ink-2"
            />
          </div>
        </div>

        <div>
          <Segmented
            legend="Family"
            value={s.family}
            options={FAMILIES}
            columns={3}
            onChange={(family) => patch({ family })}
          />
          <p className="mt-1.5 text-label text-ink-2">
            W wide flange and C channel (AISC). H is the JIS H-beam. L angle bar. LC C-purlin.
          </p>
        </div>

        <p role="status" className="text-label font-semibold text-ink-2">
          {matches.length === 0
            ? "No section matches. Try a size such as 200, or clear the search."
            : `${matches.length} of ${STEEL_SECTIONS.length} sections. Tap one for its properties.`}
        </p>

        <ul className="border-t-2 border-line">
          {matches.map((section) => {
            const expanded = open === section.id;
            return (
              <li key={section.id} className="border-b-2 border-line-soft last:border-line">
                <button
                  type="button"
                  aria-expanded={expanded}
                  onClick={() => setOpen(expanded ? null : section.id)}
                  className="flex min-h-16 w-full items-center gap-3 py-2 text-left active:bg-surface"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block font-mono text-control font-bold">
                      {section.designation}
                    </span>
                    <span className="block text-label text-ink-2">
                      {section.alias ?? `${section.kind}, ${fmt(section.h, 0)} × ${fmt(section.b, 0)} mm`}
                    </span>
                  </span>
                  <span className="shrink-0 text-right font-mono text-control font-semibold tabular-nums">
                    {fmt(section.mass, section.mass < 10 ? 2 : 1)}
                    <span className="ml-1 font-sans text-label text-ink-2">kg/m</span>
                  </span>
                  <ChevronDown
                    aria-hidden="true"
                    className={`size-5 shrink-0 transition-transform duration-150 ${expanded ? "rotate-180" : ""}`}
                  />
                </button>
                {expanded && <SectionDetail section={section} onUse={() => sendToBeam(section)} />}
              </li>
            );
          })}
        </ul>

        <p className="text-label text-ink-2">
          W and C shapes are AISC shapes (ASTM A6), as used by NSCP and the ASEP Steel Handbook.
          H-beams are to JIS G 3192. W and H properties are computed from the rolled dimensions
          and unit mass and agree with handbook values to about 1%. Angle bars and C-purlins are
          computed from nominal sizes with square corners; lip and thickness vary by maker.
          Confirm against the mill certificate or the supplier before final design.
        </p>
      </div>
    </main>
  );
}

function SectionDetail({ section, onUse }: { section: SteelSection; onUse: () => void }) {
  const thin = section.family === "L" || section.family === "LC";
  const dimensions = [
    { label: section.family === "L" ? "Leg" : "Depth", value: plain(section.h), unit: "mm" },
    ...(section.family === "L" ? [] : [{ label: "Flange width", value: plain(section.b), unit: "mm" }]),
    ...(thin
      ? [{ label: "Thickness", value: plain(section.tw), unit: "mm" }]
      : [
          { label: "Web", value: plain(section.tw), unit: "mm" },
          { label: "Flange", value: plain(section.tf), unit: "mm" },
        ]),
    ...(section.lip ? [{ label: "Lip", value: plain(section.lip), unit: "mm" }] : []),
    { label: "Area", value: figure(section.area), unit: "cm²" },
    { label: "Mass", value: fmt(section.mass, 2), unit: "kg/m" },
  ];
  const properties = [
    { label: "Ix, strong", value: figure(section.Ix), unit: "cm⁴" },
    { label: "Sx, strong", value: figure(section.Wx), unit: "cm³" },
    { label: "Iy, weak", value: figure(section.Iy), unit: "cm⁴" },
    { label: "Sy, weak", value: figure(section.Wy), unit: "cm³" },
  ];

  return (
    <div className="flex flex-col gap-3 pb-4">
      <div className="grid grid-cols-[5.5rem_1fr] items-start gap-4">
        <SectionOutline section={section} />
        <dl className="divide-y divide-line-soft">
          {properties.map((item) => (
            <div key={item.label} className="flex items-baseline justify-between gap-2 py-1.5">
              <dt className="text-label text-ink-2">{item.label}</dt>
              <dd className="font-mono text-control font-bold tabular-nums">
                {item.value}
                <span className="ml-1 font-sans text-caption font-semibold text-ink-2">
                  {item.unit}
                </span>
              </dd>
            </div>
          ))}
        </dl>
      </div>
      <dl className="grid grid-cols-2 gap-x-4 border-t border-line-soft pt-1">
        {dimensions.map((item) => (
          <div key={item.label} className="flex items-baseline justify-between gap-2 py-1.5">
            <dt className="text-label text-ink-2">{item.label}</dt>
            <dd className="font-mono text-body font-semibold tabular-nums">
              {item.value}
              <span className="ml-1 font-sans text-caption text-ink-2">{item.unit}</span>
            </dd>
          </div>
        ))}
      </dl>
      {section.nominal && (
        <p className="text-label text-ink-2">
          Nominal: computed from the stated size with square corners.
        </p>
      )}
      <Button variant="solid" onClick={onUse}>
        Use in beam analysis
      </Button>
    </div>
  );
}

/** Cross-section drawn to scale from the tabulated dimensions. */
function SectionOutline({ section }: { section: SteelSection }) {
  const { h, b, family } = section;
  const size = 88;
  const scale = (size - 8) / Math.max(h, b);
  const width = b * scale;
  const height = h * scale;
  const x0 = (size - width) / 2;
  const y0 = (size - height) / 2;
  const x1 = x0 + width;
  const y1 = y0 + height;
  // Thin plates still need to show at this size.
  const web = Math.max(section.tw * scale, 2);
  const flange = Math.max(section.tf * scale, 2);
  const lip = (section.lip ?? 0) * scale;

  let path: string;
  if (family === "L") {
    path = `M${x0} ${y0}H${x0 + web}V${y1 - web}H${x1}V${y1}H${x0}Z`;
  } else if (family === "LC") {
    path = `M${x1} ${y0 + lip}V${y0}H${x0}V${y1}H${x1}V${y1 - lip}H${x1 - web}V${y1 - web}H${x0 + web}V${y0 + web}H${x1 - web}V${y0 + lip}Z`;
  } else if (family === "C") {
    path = `M${x0} ${y0}H${x1}V${y0 + flange}H${x0 + web}V${y1 - flange}H${x1}V${y1}H${x0}Z`;
  } else {
    path = `M${x0} ${y0}H${x1}V${y0 + flange}H${(size + web) / 2}V${y1 - flange}H${x1}V${y1}H${x0}V${y1 - flange}H${(size - web) / 2}V${y0 + flange}H${x0}Z`;
  }

  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      role="img"
      aria-label={`${section.designation} cross-section, ${fmt(h, 0)} mm deep and ${fmt(b, 0)} mm wide, drawn to scale`}
      className="w-full text-ink"
    >
      <path d={path} fill="currentColor" />
    </svg>
  );
}

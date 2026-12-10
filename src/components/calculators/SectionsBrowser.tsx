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

const KEY = "structural-sections";
const DEFAULTS = { query: "", family: "all" as FamilyFilter };

const FAMILIES: { value: FamilyFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "IPE", label: "IPE" },
  { value: "HEA", label: "HE A" },
  { value: "HEB", label: "HE B" },
  { value: "UPN", label: "UPN" },
];

/** Trim trailing zeros: 5.60 reads as 5.6, 200.0 as 200. */
const plain = (value: number) => String(value);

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
              placeholder="IPE 200, HEB300, 240"
              value={s.query}
              onChange={(event) => patch({ query: event.target.value })}
              className="kbd h-full w-full min-w-0 flex-1 bg-transparent font-mono text-input font-semibold outline-none placeholder:font-sans placeholder:text-control placeholder:font-normal placeholder:text-ink-2"
            />
          </div>
        </div>

        <Segmented
          legend="Family"
          value={s.family}
          options={FAMILIES}
          onChange={(family) => patch({ family })}
        />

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
                    <span className="block font-mono text-input font-bold">
                      {section.designation}
                    </span>
                    <span className="block text-label text-ink-2">
                      {section.kind}, {plain(section.h)} × {plain(section.b)} mm
                    </span>
                  </span>
                  <span className="shrink-0 text-right font-mono text-control font-semibold tabular-nums">
                    {plain(section.mass)}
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
          European hot-rolled sections. IPE to Euronorm 19-57, HE to Euronorm 53-62, UPN to
          DIN 1026-1. Axis x-x is the strong axis. Confirm against the mill certificate before
          final design.
        </p>
      </div>
    </main>
  );
}

function SectionDetail({ section, onUse }: { section: SteelSection; onUse: () => void }) {
  const dimensions = [
    { label: "Depth h", value: plain(section.h), unit: "mm" },
    { label: "Width b", value: plain(section.b), unit: "mm" },
    { label: "Web tw", value: plain(section.tw), unit: "mm" },
    { label: "Flange tf", value: plain(section.tf), unit: "mm" },
    { label: "Root radius r", value: plain(section.r), unit: "mm" },
    { label: "Area A", value: plain(section.area), unit: "cm²" },
    { label: "Mass", value: plain(section.mass), unit: "kg/m" },
  ];
  const properties = [
    { label: "Ix, strong", value: fmt(section.Ix, section.Ix < 1000 ? 1 : 0), unit: "cm⁴" },
    { label: "Wx, strong", value: fmt(section.Wx, section.Wx < 1000 ? 1 : 0), unit: "cm³" },
    { label: "Iy, weak", value: fmt(section.Iy, section.Iy < 1000 ? 1 : 0), unit: "cm⁴" },
    { label: "Wy, weak", value: fmt(section.Wy, section.Wy < 1000 ? 1 : 0), unit: "cm³" },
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
      <Button variant="solid" onClick={onUse}>
        Use in beam analysis
      </Button>
    </div>
  );
}

/** Cross-section drawn to scale from the tabulated dimensions. */
function SectionOutline({ section }: { section: SteelSection }) {
  const { h, b, tw, tf } = section;
  const size = 88;
  const scale = (size - 8) / Math.max(h, b);
  const width = b * scale;
  const height = h * scale;
  const x0 = (size - width) / 2;
  const y0 = (size - height) / 2;
  const web = Math.max(tw * scale, 1.5);
  const flange = Math.max(tf * scale, 1.5);
  const x1 = x0 + width;
  const y1 = y0 + height;

  const path =
    section.family === "UPN"
      ? `M${x0} ${y0}H${x1}V${y0 + flange}H${x0 + web}V${y1 - flange}H${x1}V${y1}H${x0}Z`
      : `M${x0} ${y0}H${x1}V${y0 + flange}H${(size + web) / 2}V${y1 - flange}H${x1}V${y1}H${x0}V${y1 - flange}H${(size - web) / 2}V${y0 + flange}H${x0}Z`;

  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      role="img"
      aria-label={`${section.designation} cross-section, ${plain(h)} mm deep and ${plain(b)} mm wide, drawn to scale`}
      className="w-full text-ink"
    >
      <path d={path} fill="currentColor" />
    </svg>
  );
}

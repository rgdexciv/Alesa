"use client";

import { Plus, Trash2 } from "lucide-react";
import {
  LOT_SURVEY_PRECISION,
  MIN_COURSES,
  closeTraverse,
  courseIssue,
  type Course,
  type CourseIssue,
} from "@/lib/calc/traverse";
import { fmt, parseNum, parseOptional } from "@/lib/format";
import { useToolState } from "@/lib/store";
import { Button } from "../ui/Button";
import { NumberField } from "../ui/NumberField";
import { Basis, Notice, ResultHero, Rows, type HeroStatus } from "../ui/Result";
import { Segmented } from "../ui/Segmented";
import { ToolShell } from "../ui/ToolShell";

interface Row {
  ns: Course["ns"];
  degrees: string;
  minutes: string;
  ew: Course["ew"];
  distance: string;
}

const KEY = "survey-traverse";
const DEFAULTS: { courses: Row[] } = {
  courses: [
    { ns: "N", degrees: "45", minutes: "00", ew: "E", distance: "50.00" },
    { ns: "S", degrees: "45", minutes: "00", ew: "E", distance: "50.00" },
    { ns: "S", degrees: "45", minutes: "00", ew: "W", distance: "50.00" },
    { ns: "N", degrees: "45", minutes: "00", ew: "W", distance: "50.00" },
  ],
};

const NS: { value: Course["ns"]; label: string }[] = [
  { value: "N", label: "N" },
  { value: "S", label: "S" },
];

const EW: { value: Course["ew"]; label: string }[] = [
  { value: "E", label: "E" },
  { value: "W", label: "W" },
];

const ISSUES: Record<CourseIssue, string> = {
  degrees: "Enter degrees from 0 to 90.",
  minutes: "Minutes must be below 60.",
  bearing: "The bearing passes 90°. Check the degrees and minutes.",
  distance: "Enter a distance above 0.",
};

/** Sheds decimals as the figure grows, so three figures fit a 320 px screen. */
function heroFigure(value: number | null | undefined, digits: number): string {
  let places = digits;
  while (places > 0 && fmt(value, places).length > 8) places -= 1;
  return fmt(value, places);
}

/** Rounded down, so the ratio shown never claims more than was reached. */
function precisionText(precision: number, separator: string): string {
  return Number.isFinite(precision)
    ? `1${separator}${fmt(Math.floor(precision), 0)}`
    : "Exact";
}

export function TraverseCalculator() {
  const [s, patch, reset] = useToolState(KEY, DEFAULTS);

  const courses: Course[] = s.courses.map((row) => ({
    ns: row.ns,
    degrees: parseNum(row.degrees),
    // An empty minutes field reads as 00′.
    minutes: parseOptional(row.minutes) ?? 0,
    ew: row.ew,
    distance: parseNum(row.distance),
  }));
  const issues = courses.map(courseIssue);
  const r = closeTraverse(courses);

  let status: HeroStatus | null = null;
  if (r) {
    status =
      r.precision >= LOT_SURVEY_PRECISION
        ? { tone: "ok", text: "Closes to 1 : 5,000 or better." }
        : { tone: "bad", text: "Below 1 : 5,000. Recheck bearings and distances." };
  }

  const update = (index: number, change: Partial<Row>) =>
    patch({ courses: s.courses.map((row, i) => (i === index ? { ...row, ...change } : row)) });
  const remove = (index: number) =>
    patch({ courses: s.courses.filter((_, i) => i !== index) });
  const add = () =>
    patch({
      courses: [...s.courses, { ns: "N", degrees: "", minutes: "", ew: "E", distance: "" }],
    });

  return (
    <ToolShell
      title="Traverse and lot area"
      path="/survey/traverse/"
      storeKey={KEY}
      state={s}
      onReset={reset}
      summary={
        r
          ? `${s.courses.length} courses: ${fmt(r.area, 2)} m², closure ${fmt(r.closureError, 3)} m, precision ${precisionText(r.precision, " : ").toLowerCase()}`
          : null
      }
      hero={
        <ResultHero
          values={[
            { label: "Area", value: heroFigure(r?.area, 2), unit: "m²" },
            { label: "Closure", value: heroFigure(r?.closureError, 3), unit: "m" },
            { label: "Precision", value: r ? precisionText(r.precision, ":") : fmt(null) },
          ]}
          status={status}
          note={r ? null : "Enter a bearing and a distance for every course."}
        />
      }
    >
      <p className="text-ink-2">
        Enter the courses in order around the lot, as written on the title. Seconds go in as
        decimal minutes: 30″ is 0.5′.
      </p>

      <ol className="flex flex-col gap-3">
        {s.courses.map((row, index) => {
          const adjusted = r?.courses[index];
          const issue = issues[index];
          return (
            <li key={index} className="rounded-md border-2 border-line-soft p-3">
              <div className="mb-2 flex min-h-11 items-center justify-between gap-2">
                <h2 className="text-label font-bold">Course {index + 1}</h2>
                {s.courses.length > MIN_COURSES && (
                  <button
                    type="button"
                    onClick={() => remove(index)}
                    aria-label={`Remove course ${index + 1}`}
                    className="flex size-11 shrink-0 items-center justify-center rounded-md border-2 border-line active:bg-surface"
                  >
                    <Trash2 aria-hidden="true" className="size-5" />
                  </button>
                )}
              </div>
              <div className="grid grid-cols-2 items-start gap-2">
                <Segmented
                  legend="North or south"
                  value={row.ns}
                  options={NS}
                  onChange={(ns) => update(index, { ns })}
                />
                <Segmented
                  legend="East or west"
                  value={row.ew}
                  options={EW}
                  onChange={(ew) => update(index, { ew })}
                />
              </div>
              <div className="mt-2 grid grid-cols-2 items-start gap-2">
                <NumberField
                  dense
                  integer
                  label="Degrees"
                  value={row.degrees}
                  onChange={(degrees) => update(index, { degrees })}
                />
                <NumberField
                  dense
                  label="Minutes"
                  value={row.minutes}
                  onChange={(minutes) => update(index, { minutes })}
                />
              </div>
              <div className="mt-2">
                <NumberField
                  dense
                  label="Distance"
                  unit="m"
                  value={row.distance}
                  onChange={(distance) => update(index, { distance })}
                />
              </div>
              <dl className="mt-2 grid grid-cols-2 gap-2 border-t border-line-soft pt-2">
                <div>
                  <dt className="text-caption font-semibold text-ink-2">Adjusted latitude</dt>
                  <dd className="font-mono text-control font-semibold tabular-nums">
                    {fmt(adjusted?.adjustedLatitude, 3)}
                  </dd>
                </div>
                <div className="text-right">
                  <dt className="text-caption font-semibold text-ink-2">Adjusted departure</dt>
                  <dd className="font-mono text-control font-semibold tabular-nums">
                    {fmt(adjusted?.adjustedDeparture, 3)}
                  </dd>
                </div>
              </dl>
              {issue && (
                <div className="mt-2">
                  <Notice tone="bad">{ISSUES[issue]}</Notice>
                </div>
              )}
            </li>
          );
        })}
      </ol>
      <Button onClick={add} icon={<Plus aria-hidden="true" className="size-5" />}>
        Add course
      </Button>

      <Rows
        title="Area and closure"
        rows={[
          { label: "Area", value: fmt(r?.area, 2), unit: "m²" },
          { label: "Area in hectares", value: fmt(r?.hectares, 4), unit: "ha" },
          { label: "Perimeter", value: fmt(r?.perimeter, 2), unit: "m" },
          { label: "Sum of latitudes", value: fmt(r?.sumLatitude, 3), unit: "m" },
          { label: "Sum of departures", value: fmt(r?.sumDeparture, 3), unit: "m" },
        ]}
      />

      <Basis>
        <p>
          Bearings are in quadrant form. <code>latitude = distance × cos(bearing)</code>, north
          positive. <code>departure = distance × sin(bearing)</code>, east positive.
        </p>
        <p>
          <code>closure error = √(ΣL² + ΣD²)</code>. <code>precision = 1 : perimeter / error</code>
          . A misclosure under one part per million shows as exact.
        </p>
        <p>
          Compass (Bowditch) rule: each latitude is corrected by{" "}
          <code>−ΣL × distance / perimeter</code>, and each departure by{" "}
          <code>−ΣD × distance / perimeter</code>.
        </p>
        <p>
          Area by double meridian distance on the adjusted courses. The first DMD is the first
          departure. Each next <code>DMD = previous DMD + previous departure + this departure</code>
          . <code>area = |Σ(DMD × latitude)| / 2</code>.
        </p>
        <p>
          1 : 5,000 is a common minimum for lot surveys. The accuracy standard for the class of
          survey governs.
        </p>
        <p>
          The courses must return to the starting corner. Leave out the tie line from the
          reference monument to corner 1. Curved boundaries and grid or sea level corrections
          are not covered.
        </p>
      </Basis>
    </ToolShell>
  );
}

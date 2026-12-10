"use client";

import { Plus, Trash2 } from "lucide-react";
import { useId } from "react";
import {
  misclosure,
  reduceLevels,
  type LevelRowIssue,
} from "@/lib/calc/leveling";
import { fmt, parseNum, parseOptional } from "@/lib/format";
import { useToolState } from "@/lib/store";
import { Button } from "../ui/Button";
import { NumberField } from "../ui/NumberField";
import { Basis, Notice, ResultHero, Rows, type HeroStatus } from "../ui/Result";
import { FieldRow, ToolShell } from "../ui/ToolShell";

interface Row {
  name: string;
  bs: string;
  is: string;
  fs: string;
}

const KEY = "survey-leveling";
const DEFAULTS = {
  benchmark: "100.000",
  rows: [
    { name: "BM 1", bs: "1.525", is: "", fs: "" },
    { name: "A", bs: "", is: "1.210", fs: "" },
    { name: "CP 1", bs: "1.875", is: "", fs: "0.985" },
    { name: "B", bs: "", is: "", fs: "1.430" },
  ] as Row[],
  closingRL: "",
  distanceKm: "",
  k: "12",
};

const ISSUES: Record<LevelRowIssue, string> = {
  "first-needs-backsight": "Start with a backsight on the benchmark.",
  "needs-sight": "Enter an intermediate sight or a foresight.",
  "both-sights": "Use an intermediate sight or a foresight, not both.",
  "no-instrument": "No instrument height. Add a backsight at the station before this one.",
};

export function LevelingCalculator() {
  const [s, patch, reset] = useToolState(KEY, DEFAULTS);

  const r = reduceLevels(
    parseNum(s.benchmark),
    s.rows.map((row) => ({
      bs: parseOptional(row.bs),
      is: parseOptional(row.is),
      fs: parseOptional(row.fs),
    })),
  );

  const closingRL = parseOptional(s.closingRL);
  const closure =
    r?.lastRL != null && closingRL != null
      ? misclosure(r.lastRL, closingRL, parseOptional(s.distanceKm), parseNum(s.k))
      : null;

  let status: HeroStatus | null = null;
  if (r?.closed) {
    status = r.checkOk
      ? { tone: "ok", text: "Arithmetic check passes: ΣBS − ΣFS = last RL − first RL." }
      : { tone: "bad", text: "Arithmetic check fails. Recheck the booking." };
  }

  const update = (index: number, change: Partial<Row>) =>
    patch({ rows: s.rows.map((row, i) => (i === index ? { ...row, ...change } : row)) });
  const add = () => patch({ rows: [...s.rows, { name: "", bs: "", is: "", fs: "" }] });

  return (
    <ToolShell
      title="Elevation leveling"
      path="/survey/leveling/"
      storeKey={KEY}
      state={s}
      onReset={reset}
      summary={
        r?.lastRL != null
          ? `${s.rows.length} stations: last RL ${fmt(r.lastRL, 3)} m` +
            (closure ? `, misclosure ${fmt(closure.error * 1000, 0)} mm` : "")
          : null
      }
      hero={
        <ResultHero
          values={[
            { label: "Last RL", value: fmt(r?.lastRL, 3), unit: "m" },
            {
              label: "Rise or fall",
              value: r?.lastRL != null ? fmt(r.lastRL - r.firstRL, 3) : fmt(null),
              unit: "m",
            },
          ]}
          status={status}
          note={r?.closed ? null : "End the run on a foresight to check the booking."}
        />
      }
    >
      <NumberField
        label="Benchmark reduced level"
        unit="m"
        allowNegative
        value={s.benchmark}
        onChange={(benchmark) => patch({ benchmark })}
      />

      <ol className="flex flex-col gap-3">
        {s.rows.map((row, index) => {
          const reduced = r?.rows[index];
          return (
            <li key={index} className="rounded-md border-2 border-line-soft p-3">
              <StationHeader
                index={index}
                name={row.name}
                onName={(name) => update(index, { name })}
                onRemove={
                  index > 0 && s.rows.length > 2
                    ? () => patch({ rows: s.rows.filter((_, i) => i !== index) })
                    : null
                }
              />
              <div className="mt-2 grid grid-cols-3 items-start gap-2">
                <NumberField
                  dense
                  label="Backsight"
                  value={row.bs}
                  onChange={(bs) => update(index, { bs })}
                />
                {/* The benchmark is only ever sighted back to. */}
                {index > 0 && (
                  <>
                    <NumberField
                      dense
                      label="Intermediate"
                      value={row.is}
                      onChange={(is) => update(index, { is })}
                    />
                    <NumberField
                      dense
                      label="Foresight"
                      value={row.fs}
                      onChange={(fs) => update(index, { fs })}
                    />
                  </>
                )}
              </div>
              <dl className="mt-2 grid grid-cols-2 gap-2 border-t border-line-soft pt-2">
                <div>
                  <dt className="text-caption font-semibold text-ink-2">Instrument height</dt>
                  <dd className="font-mono text-control font-semibold tabular-nums">
                    {fmt(reduced?.hi, 3)}
                  </dd>
                </div>
                <div className="text-right">
                  <dt className="text-caption font-semibold text-ink-2">Reduced level</dt>
                  <dd className="font-mono text-input font-bold tabular-nums">
                    {fmt(reduced?.rl, 3)}
                  </dd>
                </div>
              </dl>
              {reduced?.issue && (
                <div className="mt-2">
                  <Notice tone="bad">{ISSUES[reduced.issue]}</Notice>
                </div>
              )}
            </li>
          );
        })}
      </ol>
      <Button onClick={add} icon={<Plus aria-hidden="true" className="size-5" />}>
        Add station
      </Button>

      <Rows
        title="Booking check"
        rows={[
          { label: "Sum of backsights", value: fmt(r?.sumBS, 3), unit: "m" },
          { label: "Sum of foresights", value: fmt(r?.sumFS, 3), unit: "m" },
          {
            label: "ΣBS − ΣFS",
            value: r ? fmt(r.sumBS - r.sumFS, 3) : fmt(null),
            unit: "m",
          },
          {
            label: "Last RL − first RL",
            value: r?.lastRL != null ? fmt(r.lastRL - r.firstRL, 3) : fmt(null),
            unit: "m",
          },
        ]}
      />

      <fieldset className="flex flex-col gap-3 rounded-md border-2 border-line-soft p-3">
        <legend className="px-1 text-label font-bold">Loop closure, optional</legend>
        <NumberField
          label="Known level of the closing point"
          unit="m"
          allowNegative
          value={s.closingRL}
          onChange={(value) => patch({ closingRL: value })}
          hint="For a loop back to the start, enter the benchmark level."
        />
        <FieldRow>
          <NumberField
            label="Distance leveled"
            unit="km"
            value={s.distanceKm}
            onChange={(distanceKm) => patch({ distanceKm })}
          />
          <NumberField
            label="Allowable k"
            value={s.k}
            onChange={(k) => patch({ k })}
            hint="mm per √km"
          />
        </FieldRow>
        {closure && (
          <>
            <Rows
              title="Misclosure"
              rows={[
                { label: "Computed − known", value: fmt(closure.error * 1000, 1), unit: "mm" },
                {
                  label: "Allowable ± k√K",
                  value: closure.allowable != null ? fmt(closure.allowable * 1000, 1) : fmt(null),
                  unit: "mm",
                },
              ]}
            />
            {closure.ok != null && (
              <Notice tone={closure.ok ? "ok" : "bad"}>
                {closure.ok
                  ? "Within the allowable misclosure."
                  : "Outside the allowable misclosure. Relevel the loop."}
              </Notice>
            )}
          </>
        )}
      </fieldset>

      <Basis>
        <p>
          Height of instrument method. <code>HI = RL + BS</code>. <code>RL = HI − IS</code> or{" "}
          <code>HI − FS</code>. A change point carries a foresight and then a backsight.
        </p>
        <p>
          Check: <code>ΣBS − ΣFS = last RL − first RL</code>. It proves the arithmetic, not the
          staff readings, and it does not check intermediate sights.
        </p>
        <p>
          Allowable misclosure <code>k√K</code> mm with K in km. k is about 12 for ordinary site
          leveling and 24 on rough ground; precise work needs 6 or less.
        </p>
      </Basis>
    </ToolShell>
  );
}

function StationHeader({
  index,
  name,
  onName,
  onRemove,
}: {
  index: number;
  name: string;
  onName: (name: string) => void;
  onRemove: (() => void) | null;
}) {
  const id = useId();
  return (
    <div className="flex items-end gap-2">
      <div className="min-w-0 flex-1">
        <label htmlFor={id} className="mb-1 block text-caption font-semibold">
          Station {index + 1}
          {index === 0 ? ", benchmark" : ""}
        </label>
        <input
          id={id}
          type="text"
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="characters"
          spellCheck={false}
          enterKeyHint="done"
          value={name}
          onChange={(event) => onName(event.target.value)}
          placeholder="Name"
          className="kbd h-11 w-full rounded-md border-2 border-line bg-bg px-3 text-control font-bold placeholder:font-normal placeholder:text-ink-2"
        />
      </div>
      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Remove station ${index + 1}${name ? `, ${name}` : ""}`}
          className="flex size-11 shrink-0 items-center justify-center rounded-md border-2 border-line active:bg-surface"
        >
          <Trash2 aria-hidden="true" className="size-5" />
        </button>
      )}
    </div>
  );
}

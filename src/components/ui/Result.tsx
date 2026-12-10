import { CircleAlert, CircleCheck } from "lucide-react";
import type { ReactNode } from "react";
import { DASH } from "@/lib/format";

export interface HeroValue {
  label: string;
  /** Keep the label as typed: for symbols and units that capitals would change (φMn, mm). */
  plain?: boolean;
  value: string;
  unit?: string;
}

export interface HeroStatus {
  tone: "ok" | "bad";
  text: string;
}

/**
 * One figure size for the whole panel, set by its longest value: full size when
 * everything fits, otherwise scaled so no character is clipped.
 * 0.62 is the mono advance in em; an inline unit counts as a few more characters.
 */
function figureSize(values: HeroValue[], unitsInline: boolean): string {
  const longest = Math.max(
    1,
    ...values.map((item) => {
      const unit =
        unitsInline && item.unit && item.value !== DASH ? item.unit.length * 0.55 + 0.6 : 0;
      return item.value.length + unit;
    }),
  );
  return `clamp(1rem, ${(100 / (longest * 0.62)).toFixed(2)}cqi, 2.125rem)`;
}

/**
 * The answer. Sticks to the top of the screen so it stays in view above the
 * keyboard while inputs change. The only yellow surface in the app.
 */
export function ResultHero({
  values,
  status,
  note,
}: {
  values: HeroValue[];
  status?: HeroStatus | null;
  /** Why there is no answer yet, e.g. a missing input. */
  note?: string | null;
}) {
  // Three figures leave no room beside them, so their units sit underneath.
  const unitsInline = values.length < 3;
  const fontSize = figureSize(values, unitsInline);

  return (
    <div className="sticky top-[var(--safe-top)] z-20 -mx-4 bg-bg px-4 py-2">
      <section
        aria-label="Result"
        className="rounded-md border-2 border-on-accent bg-accent px-3.5 py-3 text-on-accent"
      >
        <dl
          className="grid gap-x-3"
          style={{ gridTemplateColumns: `repeat(${values.length}, minmax(0, 1fr))` }}
        >
          {values.map((item) => (
            <div key={item.label} className="@container flex min-w-0 flex-col">
              <dt className={`text-caption font-bold ${item.plain ? "" : "uppercase tracking-[0.05em]"}`}>
                {item.label}
              </dt>
              <dd
                className={`mt-0.5 flex ${
                  unitsInline ? "items-baseline gap-x-1.5 whitespace-nowrap" : "flex-col"
                }`}
              >
                <span
                  className="font-mono font-bold leading-[1.1] tabular-nums"
                  style={{ fontSize }}
                >
                  {item.value}
                </span>
                {item.unit && item.value !== DASH && (
                  <span className="text-label font-bold">{item.unit}</span>
                )}
              </dd>
            </div>
          ))}
        </dl>
        {status && (
          <p className="mt-2 flex items-center gap-2 border-t-2 border-on-accent pt-2 text-label font-bold">
            {status.tone === "ok" ? (
              <CircleCheck aria-hidden="true" className="size-5 shrink-0" />
            ) : (
              <CircleAlert aria-hidden="true" className="size-5 shrink-0" />
            )}
            {status.text}
          </p>
        )}
        {note && !status && <p className="mt-1.5 text-label font-semibold">{note}</p>}
      </section>
    </div>
  );
}

export interface Row {
  label: string;
  value: string;
  unit?: string;
}

/** Supporting figures under the inputs. */
export function Rows({ title, rows }: { title: string; rows: Row[] }) {
  return (
    <section>
      <h2 className="mb-1 text-label font-bold uppercase tracking-[0.05em]">{title}</h2>
      <dl className="divide-y divide-line-soft border-y-2 border-line">
        {rows.map((row) => (
          <div key={row.label} className="flex items-baseline justify-between gap-4 py-2.5">
            <dt className="text-ink-2">{row.label}</dt>
            <dd className="shrink-0 text-right font-mono text-control font-semibold tabular-nums">
              {row.value}
              {row.unit && row.value !== DASH && (
                <span className="ml-1.5 font-sans text-label font-semibold text-ink-2">
                  {row.unit}
                </span>
              )}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/** Formula and assumptions, folded away until wanted. */
export function Basis({ children }: { children: ReactNode }) {
  return (
    <details className="group rounded-md border-2 border-line-soft">
      <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 px-3.5 text-control font-bold [&::-webkit-details-marker]:hidden">
        Formula and assumptions
        <span
          aria-hidden="true"
          className="font-mono text-title leading-none group-open:hidden"
        >
          +
        </span>
        <span
          aria-hidden="true"
          className="hidden font-mono text-title leading-none group-open:inline"
        >
          −
        </span>
      </summary>
      <div className="flex flex-col gap-2 border-t-2 border-line-soft px-3.5 py-3 text-ink-2 [&_b]:font-semibold [&_b]:text-ink [&_code]:font-mono [&_code]:text-ink">
        {children}
      </div>
    </details>
  );
}

/** Inline notice with an icon, so the tone never rests on colour alone. */
export function Notice({ tone, children }: { tone: "ok" | "bad"; children: ReactNode }) {
  const Icon = tone === "ok" ? CircleCheck : CircleAlert;
  return (
    <p
      className={`flex items-start gap-2 text-label font-semibold ${
        tone === "ok" ? "text-ok" : "text-danger"
      }`}
    >
      <Icon aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
      <span>{children}</span>
    </p>
  );
}

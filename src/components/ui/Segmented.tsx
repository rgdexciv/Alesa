"use client";

import { useId } from "react";

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  /** Second line, e.g. the mix ratio under a grade. */
  detail?: string;
}

interface SegmentedProps<T extends string> {
  legend: string;
  value: T;
  options: readonly SegmentedOption<T>[];
  onChange: (value: T) => void;
  /** Options per row; defaults to all in one row. */
  columns?: number;
}

/** One-of-many choice as a row of large keys. Native radios underneath. */
export function Segmented<T extends string>({
  legend,
  value,
  options,
  onChange,
  columns,
}: SegmentedProps<T>) {
  const name = useId();

  return (
    <fieldset className="min-w-0">
      <legend className="mb-1.5 text-label font-semibold">{legend}</legend>
      <div
        className="grid gap-2"
        style={{ gridTemplateColumns: `repeat(${columns ?? options.length}, minmax(0, 1fr))` }}
      >
        {options.map((option) => (
          <label key={option.value} className="control relative block cursor-pointer">
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={option.value === value}
              onChange={() => onChange(option.value)}
              className="peer sr-only"
            />
            <span className="flex min-h-14 flex-col items-center justify-center rounded-md border-2 border-line px-1 py-1 text-center transition-transform duration-100 active:scale-[0.97] peer-checked:bg-ink peer-checked:text-bg peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ink">
              <span className="text-control font-bold">{option.label}</span>
              {option.detail && (
                <span className="font-mono text-caption font-semibold opacity-85">
                  {option.detail}
                </span>
              )}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

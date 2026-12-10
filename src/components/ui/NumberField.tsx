"use client";

import { useId } from "react";
import { sanitizeNumeric } from "@/lib/format";

interface NumberFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  unit?: string;
  hint?: string;
  /** Shown under the field and announced with it. */
  error?: string | null;
  /** Adds a sign key: phone number pads often have no minus. */
  allowNegative?: boolean;
  integer?: boolean;
  /** Tighter label for fields that sit three to a row. */
  dense?: boolean;
  enterKeyHint?: "done" | "next";
  onEnter?: () => void;
}

export function NumberField({
  label,
  value,
  onChange,
  unit,
  hint,
  error,
  allowNegative = false,
  integer = false,
  dense = false,
  enterKeyHint = "done",
  onEnter,
}: NumberFieldProps) {
  const id = useId();
  const noteId = `${id}-note`;
  const note = error ?? hint;

  const flipSign = () =>
    onChange(value.startsWith("-") ? value.slice(1) : `-${value}`);

  return (
    <div className="min-w-0">
      <label
        htmlFor={id}
        className={`mb-1.5 block font-semibold ${dense ? "text-caption" : "text-label"}`}
      >
        {label}
      </label>
      <div
        className={`flex h-14 items-stretch overflow-hidden rounded-md border-2 bg-bg has-[input:focus-visible]:outline-3 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-ink ${
          error ? "border-danger" : "border-line"
        }`}
      >
        {allowNegative && (
          <button
            type="button"
            onClick={flipSign}
            aria-label={`Change sign of ${label}`}
            className="flex w-12 shrink-0 items-center justify-center border-r-2 border-line-soft font-mono text-input font-bold active:bg-surface"
          >
            ±
          </button>
        )}
        <input
          id={id}
          type="text"
          inputMode={integer ? "numeric" : "decimal"}
          enterKeyHint={enterKeyHint}
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          value={value}
          onChange={(event) =>
            onChange(sanitizeNumeric(event.target.value, allowNegative, integer))
          }
          onFocus={(event) => event.currentTarget.select()}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              if (onEnter) onEnter();
              else event.currentTarget.blur();
            }
          }}
          aria-invalid={error ? true : undefined}
          aria-describedby={note ? noteId : undefined}
          className="kbd w-full min-w-0 flex-1 bg-transparent px-3 font-mono text-input font-semibold tabular-nums outline-none"
        />
        {unit && (
          <span className="flex shrink-0 items-center border-l-2 border-line-soft px-2.5 text-label font-semibold text-ink-2">
            {unit}
          </span>
        )}
      </div>
      {note && (
        <p
          id={noteId}
          className={`mt-1.5 text-label ${error ? "font-semibold text-danger" : "text-ink-2"}`}
        >
          {note}
        </p>
      )}
    </div>
  );
}

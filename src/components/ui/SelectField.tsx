"use client";

import { ChevronDown } from "lucide-react";
import { useId } from "react";

interface SelectFieldProps {
  label: string;
  value: string;
  options: readonly { value: string; label: string }[];
  onChange: (value: string) => void;
  /** Shown as a disabled first entry when `value` matches no option. */
  placeholder?: string;
  dense?: boolean;
}

export function SelectField({
  label,
  value,
  options,
  onChange,
  placeholder,
  dense = false,
}: SelectFieldProps) {
  const id = useId();
  const known = options.some((option) => option.value === value);

  return (
    <div className="min-w-0">
      <label
        htmlFor={id}
        className={`mb-1.5 block font-semibold ${dense ? "text-caption" : "text-label"}`}
      >
        {label}
      </label>
      <div className="relative">
        <select
          id={id}
          value={known ? value : ""}
          onChange={(event) => onChange(event.target.value)}
          className="h-14 w-full appearance-none truncate rounded-md border-2 border-line bg-bg pl-3 pr-10 text-control font-semibold"
        >
          {placeholder && !known && (
            <option value="" disabled>
              {placeholder}
            </option>
          )}
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <ChevronDown
          aria-hidden="true"
          className="pointer-events-none absolute right-3 top-1/2 size-5 -translate-y-1/2"
        />
      </div>
    </div>
  );
}

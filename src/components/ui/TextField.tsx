"use client";

import { useId } from "react";

interface TextFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  /** Shown under the field and announced with it. */
  error?: string | null;
  maxLength?: number;
  autoFocus?: boolean;
}

/** One line of free text, such as a project name. Enter submits the form around it. */
export function TextField({ label, value, onChange, error, maxLength, autoFocus }: TextFieldProps) {
  const id = useId();
  const noteId = `${id}-note`;

  return (
    <div className="min-w-0">
      <label htmlFor={id} className="mb-1.5 block text-label font-semibold">
        {label}
      </label>
      <input
        id={id}
        type="text"
        enterKeyHint="done"
        autoComplete="off"
        autoCapitalize="words"
        value={value}
        maxLength={maxLength}
        autoFocus={autoFocus}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? noteId : undefined}
        className={`kbd h-14 w-full min-w-0 rounded-md border-2 bg-bg px-3 text-control font-semibold ${
          error ? "border-danger" : "border-line"
        }`}
      />
      {error && (
        <p id={noteId} className="mt-1.5 text-label font-semibold text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

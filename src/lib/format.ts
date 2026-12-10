/** Parsing of typed input and formatting of results. */

/** Number from a field's text. Empty and half-typed values give NaN. */
export function parseNum(text: string): number {
  const trimmed = text.trim();
  if (trimmed === "" || trimmed === "-" || trimmed === "." || trimmed === "-.") {
    return NaN;
  }
  const value = Number(trimmed);
  return Number.isFinite(value) ? value : NaN;
}

/** Like parseNum, but an empty or invalid field is null. */
export function parseOptional(text: string): number | null {
  const value = parseNum(text);
  return Number.isNaN(value) ? null : value;
}

const MINUS = "−";
export const DASH = "—";

/**
 * Fixed decimals with thousands separators; a dash when there is no value.
 * Pass `group = false` for lengths in mm, which drawings write unseparated.
 */
export function fmt(value: number | null | undefined, digits = 2, group = true): string {
  if (value == null || !Number.isFinite(value)) return DASH;
  const factor = 10 ** digits;
  const rounded = Math.round(value * factor) / factor;
  const text = Math.abs(rounded).toLocaleString("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
    useGrouping: group,
  });
  return rounded < 0 ? MINUS + text : text;
}

/** About three significant figures across a wide range of magnitudes. */
export function fmtAuto(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return DASH;
  const size = Math.abs(value);
  if (size >= 1000) return fmt(value, 0);
  if (size >= 100) return fmt(value, 1);
  if (size >= 10) return fmt(value, 2);
  if (size >= 1) return fmt(value, 3);
  return fmt(value, 4);
}

/** Round up to the next multiple of `step`. */
export function ceilTo(value: number, step: number): number {
  return Math.ceil(value / step - 1e-9) * step;
}

/** Keep digits, one decimal point and an optional leading minus. */
export function sanitizeNumeric(raw: string, allowNegative: boolean, integer: boolean): string {
  let text = raw.replace(/,/g, ".").replace(/[^\d.-]/g, "");
  const negative = allowNegative && text.startsWith("-");
  text = text.replace(/-/g, "");
  if (integer) {
    text = text.replace(/\./g, "");
  } else {
    const point = text.indexOf(".");
    if (point !== -1) {
      text = text.slice(0, point + 1) + text.slice(point + 1).replace(/\./g, "");
    }
  }
  return (negative ? "-" : "") + text;
}

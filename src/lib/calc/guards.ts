/** Input guards shared by the calculation modules. */

export const isNum = (...values: number[]): boolean =>
  values.every((v) => Number.isFinite(v));

export const isPos = (...values: number[]): boolean =>
  values.every((v) => Number.isFinite(v) && v > 0);

export const isNonNeg = (...values: number[]): boolean =>
  values.every((v) => Number.isFinite(v) && v >= 0);

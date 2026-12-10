/** Slope conversions between percent, ratio and degrees. */
import { isPos } from "./guards";

export interface Gradient {
  /** Rise per 100 run */
  percent: number;
  /** Horizontal run per 1 vertical (the n in 1 : n) */
  ratio: number;
  degrees: number;
}

export function fromPercent(percent: number): Gradient | null {
  if (!isPos(percent)) return null;
  return {
    percent,
    ratio: 100 / percent,
    degrees: (Math.atan(percent / 100) * 180) / Math.PI,
  };
}

export function fromRatio(ratio: number): Gradient | null {
  return isPos(ratio) ? fromPercent(100 / ratio) : null;
}

export function fromDegrees(degrees: number): Gradient | null {
  if (!isPos(degrees) || degrees >= 90) return null;
  return fromPercent(Math.tan((degrees * Math.PI) / 180) * 100);
}

export interface SlopeRun {
  /** Vertical rise over the run, m */
  rise: number;
  /** Length measured along the slope, m */
  slopeLength: number;
}

export function slopeOverRun(gradient: Gradient, run: number): SlopeRun | null {
  if (!isPos(run)) return null;
  const rise = (run * gradient.percent) / 100;
  return { rise, slopeLength: Math.hypot(run, rise) };
}

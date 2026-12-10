/**
 * Route curves: the simple circular horizontal curve and the symmetrical
 * parabolic vertical curve. Units: metres, degrees, grades in percent.
 */
import { isNum, isPos } from "./guards";

/** Radius times degree of curve on the arc basis with a 20 m arc: 20 × 180 / π. */
export const ARC_CONSTANT = 1145.916;

/** Radius in metres for a degree of curve (20 m arc). */
export function radiusFromDegree(degreeOfCurve: number): number | null {
  return isPos(degreeOfCurve) ? ARC_CONSTANT / degreeOfCurve : null;
}

export interface HorizontalCurveResult {
  /** m */
  radius: number;
  /** Degrees subtended by a 20 m arc */
  degreeOfCurve: number;
  /** Tangent distance T, PI to PC or PT, m */
  tangent: number;
  /** Curve length L along the arc, m */
  length: number;
  /** External distance E, PI to the middle of the curve, m */
  external: number;
  /** Middle ordinate M, middle of the long chord to the curve, m */
  middleOrdinate: number;
  /** Long chord C, PC to PT, m */
  longChord: number;
  /** Station of the point of curvature, m (null without a PI station) */
  pcStation: number | null;
  /** Station of the point of tangency, m */
  ptStation: number | null;
}

/** `deflection` is the intersection angle I in degrees; `piStation` is in metres. */
export function horizontalCurve(
  deflection: number,
  radius: number,
  piStation: number | null = null,
): HorizontalCurveResult | null {
  if (!isPos(deflection, radius) || deflection >= 180) return null;

  const half = (deflection * Math.PI) / 360;
  const tangent = radius * Math.tan(half);
  const length = (radius * deflection * Math.PI) / 180;
  const pcStation = piStation != null && isNum(piStation) ? piStation - tangent : null;

  return {
    radius,
    degreeOfCurve: ARC_CONSTANT / radius,
    tangent,
    length,
    external: radius * (1 / Math.cos(half) - 1),
    middleOrdinate: radius * (1 - Math.cos(half)),
    longChord: 2 * radius * Math.sin(half),
    pcStation,
    ptStation: pcStation != null ? pcStation + length : null,
  };
}

export interface VerticalCurveInput {
  /** Grade in, percent; rising is positive */
  g1: number;
  /** Grade out, percent */
  g2: number;
  /** Curve length measured horizontally, m */
  length: number;
  /** Station of the point of vertical intersection, m */
  pviStation: number;
  /** m */
  pviElevation: number;
}

export interface CurvePoint {
  /** m */
  station: number;
  /** m */
  elevation: number;
}

export interface TurningPoint extends CurvePoint {
  /** Horizontal distance from the PVC, m */
  distance: number;
}

export interface VerticalCurveResult {
  kind: "crest" | "sag";
  g1: number;
  g2: number;
  length: number;
  /** Algebraic grade change A = g2 − g1, percent */
  gradeChange: number;
  /** Curve length per percent of grade change, m */
  k: number;
  pvc: CurvePoint;
  pvt: CurvePoint;
  /** Highest point of a crest or lowest of a sag; null when the grade never passes zero */
  turning: TurningPoint | null;
}

export function verticalCurve(input: VerticalCurveInput): VerticalCurveResult | null {
  const { g1, g2, length, pviStation, pviElevation } = input;
  if (!isNum(g1, g2, pviStation, pviElevation) || !isPos(length)) return null;

  const gradeChange = g2 - g1;
  if (gradeChange === 0) return null; // one straight grade, no curve

  const pvc: CurvePoint = {
    station: pviStation - length / 2,
    elevation: pviElevation - ((g1 / 100) * length) / 2,
  };
  const pvt: CurvePoint = {
    station: pviStation + length / 2,
    elevation: pviElevation + ((g2 / 100) * length) / 2,
  };

  const curve: VerticalCurveResult = {
    kind: gradeChange < 0 ? "crest" : "sag",
    g1,
    g2,
    length,
    gradeChange,
    k: length / Math.abs(gradeChange),
    pvc,
    pvt,
    turning: null,
  };

  // The grade passes zero on the curve only when the two grades do not share a sign.
  if (g1 * g2 <= 0) {
    const distance = (Math.abs(g1) * length) / Math.abs(gradeChange);
    curve.turning = {
      distance,
      station: pvc.station + distance,
      elevation: elevationAtDistance(curve, distance),
    };
  }

  return curve;
}

/** y = PVC elevation + (g1 / 100) x + (A / (200 L)) x², with x from the PVC. */
function elevationAtDistance(curve: VerticalCurveResult, x: number): number {
  return (
    curve.pvc.elevation +
    (curve.g1 / 100) * x +
    (curve.gradeChange / (200 * curve.length)) * x * x
  );
}

const STATION_TOLERANCE = 1e-9;

/** Elevation on the curve at a station; null when the station is off the curve. */
export function elevationOnCurve(curve: VerticalCurveResult, station: number): number | null {
  if (!isNum(station)) return null;
  const x = station - curve.pvc.station;
  if (x < -STATION_TOLERANCE || x > curve.length + STATION_TOLERANCE) return null;
  return elevationAtDistance(curve, Math.min(Math.max(x, 0), curve.length));
}

/** Station in kilometres + metres: 1234.56 m reads 1+234.56. */
export function formatStation(metres: number, digits = 2): string {
  if (!Number.isFinite(metres)) return "";
  const scale = 10 ** digits;
  const total = Math.round(Math.abs(metres) * scale);
  const perKilometre = 1000 * scale;
  const kilometres = Math.floor(total / perKilometre);
  const rest = ((total - kilometres * perKilometre) / scale).toFixed(digits);
  const width = digits > 0 ? 4 + digits : 3;
  const sign = metres < 0 && total > 0 ? "−" : "";
  return `${sign}${kilometres}+${rest.padStart(width, "0")}`;
}

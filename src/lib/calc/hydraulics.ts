/** Open-channel flow (Manning) and peak runoff (Rational Method). SI units. */
import { isNonNeg, isPos } from "./guards";

const GRAVITY = 9.81;

export type Channel =
  | { shape: "rectangular"; width: number; depth: number }
  | { shape: "trapezoidal"; width: number; depth: number; sideSlope: number }
  | { shape: "triangular"; depth: number; sideSlope: number }
  | { shape: "circular"; diameter: number; depth: number };

export interface ChannelGeometry {
  /** Flow area, m² */
  area: number;
  /** Wetted perimeter, m */
  perimeter: number;
  /** Free-surface width, m (0 for a pipe running full) */
  topWidth: number;
  /** Hydraulic radius, m */
  hydraulicRadius: number;
  /** True when a circular pipe runs full */
  full: boolean;
}

/** `sideSlope` is horizontal per 1 vertical. */
export function channelGeometry(channel: Channel): ChannelGeometry | null {
  let area: number;
  let perimeter: number;
  let topWidth: number;
  let full = false;

  switch (channel.shape) {
    case "rectangular": {
      const { width: b, depth: y } = channel;
      if (!isPos(b, y)) return null;
      area = b * y;
      perimeter = b + 2 * y;
      topWidth = b;
      break;
    }
    case "trapezoidal": {
      const { width: b, depth: y, sideSlope: z } = channel;
      if (!isPos(b, y) || !isNonNeg(z)) return null;
      area = (b + z * y) * y;
      perimeter = b + 2 * y * Math.sqrt(1 + z * z);
      topWidth = b + 2 * z * y;
      break;
    }
    case "triangular": {
      const { depth: y, sideSlope: z } = channel;
      if (!isPos(y, z)) return null;
      area = z * y * y;
      perimeter = 2 * y * Math.sqrt(1 + z * z);
      topWidth = 2 * z * y;
      break;
    }
    case "circular": {
      const { diameter: D, depth: y } = channel;
      if (!isPos(D, y) || y > D) return null;
      if (y === D) {
        area = (Math.PI * D * D) / 4;
        perimeter = Math.PI * D;
        topWidth = 0;
        full = true;
      } else {
        const theta = 2 * Math.acos(1 - (2 * y) / D);
        area = ((D * D) / 8) * (theta - Math.sin(theta));
        perimeter = (D * theta) / 2;
        topWidth = D * Math.sin(theta / 2);
      }
      break;
    }
  }

  return { area, perimeter, topWidth, hydraulicRadius: area / perimeter, full };
}

export type FlowRegime = "subcritical" | "critical" | "supercritical";

export interface ManningResult extends ChannelGeometry {
  /** Mean velocity, m/s */
  velocity: number;
  /** Discharge, m³/s */
  discharge: number;
  /** Froude number (null for a pipe running full) */
  froude: number | null;
  regime: FlowRegime | null;
}

/** V = (1/n) R^(2/3) S^(1/2), Q = V A. `slope` is m/m. */
export function manning(channel: Channel, n: number, slope: number): ManningResult | null {
  if (!isPos(n, slope)) return null;
  const geometry = channelGeometry(channel);
  if (!geometry) return null;

  const velocity = (1 / n) * geometry.hydraulicRadius ** (2 / 3) * Math.sqrt(slope);

  let froude: number | null = null;
  let regime: FlowRegime | null = null;
  if (geometry.topWidth > 0) {
    froude = velocity / Math.sqrt((GRAVITY * geometry.area) / geometry.topWidth);
    regime =
      Math.abs(froude - 1) < 0.02 ? "critical" : froude < 1 ? "subcritical" : "supercritical";
  }

  return { ...geometry, velocity, discharge: velocity * geometry.area, froude, regime };
}

/**
 * Rational Formula peak runoff, m³/s: Q = C i A / 360 with intensity in mm/h and
 * area in hectares (the same as C i A / 3.6 with area in km²).
 */
export function rationalRunoff(
  coefficient: number,
  intensity: number,
  areaHectares: number,
): number | null {
  if (!isPos(coefficient, intensity, areaHectares) || coefficient > 1) return null;
  return (coefficient * intensity * areaHectares) / 360;
}

/**
 * Largest catchment for the Rational Formula in Philippine practice, hectares:
 * 20 km², per the DPWH and JICA Manual on Flood Control Planning (2003).
 */
export const RATIONAL_MAX_AREA_HA = 2000;

export type AreaUnit = "ha" | "m2" | "km2";

export function toHectares(area: number, unit: AreaUnit): number {
  if (unit === "m2") return area / 10_000;
  if (unit === "km2") return area * 100;
  return area;
}

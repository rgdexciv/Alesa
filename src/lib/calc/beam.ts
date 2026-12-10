/**
 * Simply supported beam under a full-span uniform load and any number of
 * point loads. Units: m, kN, kN·m; EI in kN·m².
 * Sagging moment and downward deflection are positive.
 */
import { isNonNeg, isNum, isPos } from "./guards";

export interface PointLoad {
  /** kN, downward positive */
  P: number;
  /** Distance from the left support, m */
  a: number;
}

export interface BeamInput {
  /** m */
  span: number;
  /** Uniform load over the full span, kN/m */
  udl: number;
  pointLoads: PointLoad[];
  /** Flexural stiffness, kN·m². Omit to skip deflection. */
  EI?: number | null;
}

export interface BeamSamples {
  x: number[];
  V: number[];
  M: number[];
}

export interface BeamResult {
  /** Left reaction, kN */
  Ra: number;
  /** Right reaction, kN */
  Rb: number;
  /** Largest absolute shear, kN */
  Vmax: number;
  /** Largest sagging moment, kN·m */
  Mmax: number;
  /** Position of Mmax from the left support, m */
  xM: number;
  /** Largest deflection, m (null without EI) */
  deflection: number | null;
  /** Position of the largest deflection, m */
  xDeflection: number | null;
  /** Span divided by deflection */
  spanRatio: number | null;
  samples: BeamSamples;
}

/** EI in kN·m² from E in GPa and I in cm⁴. */
export function flexuralStiffness(E_GPa: number, I_cm4: number): number {
  return E_GPa * 1e6 * I_cm4 * 1e-8;
}

/** Bending stress in MPa from M in kN·m and section modulus in cm³. */
export function bendingStress(M_kNm: number, W_cm3: number): number {
  return (M_kNm * 1000) / W_cm3;
}

/** Shear and moment at x, read off the diagram samples by linear interpolation. */
export function sampleAt(samples: BeamSamples, x: number): { V: number; M: number } {
  const { x: xs, V, M } = samples;
  const last = xs.length - 1;
  if (x <= xs[0]) return { V: V[0], M: M[0] };
  if (x >= xs[last]) return { V: V[last], M: M[last] };

  let i = 1;
  while (xs[i] < x) i++;
  if (xs[i] === x) {
    // At a point load the samples hold both sides of the step: report the right side.
    const right = xs[i + 1] === x ? i + 1 : i;
    return { V: V[right], M: M[right] };
  }
  const t = (x - xs[i - 1]) / (xs[i] - xs[i - 1]);
  return { V: V[i - 1] + t * (V[i] - V[i - 1]), M: M[i - 1] + t * (M[i] - M[i - 1]) };
}

const DIAGRAM_POINTS = 96;
const DEFLECTION_POINTS = 2000;

export function analyzeBeam(input: BeamInput): BeamResult | null {
  const { span: L, udl: w } = input;
  if (!isPos(L) || !isNonNeg(w)) return null;

  const loads = input.pointLoads.filter((p) => p.P !== 0);
  if (loads.some((p) => !isNum(p.P, p.a) || p.P < 0 || p.a < 0 || p.a > L)) {
    return null;
  }
  loads.sort((p, q) => p.a - q.a);

  const totalPoint = loads.reduce((sum, p) => sum + p.P, 0);
  if (w === 0 && totalPoint === 0) return null;

  const Rb = (w * L * (L / 2) + loads.reduce((sum, p) => sum + p.P * p.a, 0)) / L;
  const Ra = w * L + totalPoint - Rb;

  /** Shear just to the right of x. */
  const shearRight = (x: number) =>
    Ra - w * x - loads.reduce((sum, p) => (p.a <= x ? sum + p.P : sum), 0);
  /** Shear just to the left of x. */
  const shearLeft = (x: number) =>
    Ra - w * x - loads.reduce((sum, p) => (p.a < x ? sum + p.P : sum), 0);
  const moment = (x: number) =>
    Ra * x - (w * x * x) / 2 - loads.reduce((sum, p) => (p.a < x ? sum + p.P * (x - p.a) : sum), 0);

  // Moment peaks under a point load or where the shear crosses zero.
  const breaks = [0, ...loads.map((p) => p.a), L];
  const candidates = [...breaks];
  let Vmax = 0;
  for (let i = 0; i < breaks.length - 1; i++) {
    const x0 = breaks[i];
    const x1 = breaks[i + 1];
    const v0 = shearRight(x0);
    Vmax = Math.max(Vmax, Math.abs(v0), Math.abs(shearLeft(x1)));
    if (w > 0) {
      const xZero = x0 + v0 / w;
      if (xZero > x0 && xZero < x1) candidates.push(xZero);
    }
  }

  let Mmax = -Infinity;
  let xM = 0;
  for (const x of candidates) {
    const m = moment(x);
    if (m > Mmax) {
      Mmax = m;
      xM = x;
    }
  }

  let deflection: number | null = null;
  let xDeflection: number | null = null;
  const EI = input.EI;
  if (EI != null && isPos(EI)) {
    const deflectionAt = (x: number) => {
      let d = (w * x * (L ** 3 - 2 * L * x * x + x ** 3)) / (24 * EI);
      for (const { P, a } of loads) {
        const b = L - a;
        d +=
          x <= a
            ? (P * b * x * (L * L - b * b - x * x)) / (6 * L * EI)
            : (P * a * (L - x) * (L * L - a * a - (L - x) ** 2)) / (6 * L * EI);
      }
      return d;
    };

    let best = 0;
    let bestIndex = 0;
    for (let i = 0; i <= DEFLECTION_POINTS; i++) {
      const d = deflectionAt((L * i) / DEFLECTION_POINTS);
      if (d > best) {
        best = d;
        bestIndex = i;
      }
    }

    // Golden-section refinement around the sampled peak.
    let lo = (L * Math.max(0, bestIndex - 1)) / DEFLECTION_POINTS;
    let hi = (L * Math.min(DEFLECTION_POINTS, bestIndex + 1)) / DEFLECTION_POINTS;
    const ratio = (Math.sqrt(5) - 1) / 2;
    for (let i = 0; i < 50; i++) {
      const x1 = hi - ratio * (hi - lo);
      const x2 = lo + ratio * (hi - lo);
      if (deflectionAt(x1) < deflectionAt(x2)) lo = x1;
      else hi = x2;
    }
    xDeflection = (lo + hi) / 2;
    deflection = deflectionAt(xDeflection);
  }

  // Diagram samples; each point load contributes a left and a right shear value.
  const xs = new Set<number>();
  for (let i = 0; i <= DIAGRAM_POINTS; i++) xs.add((L * i) / DIAGRAM_POINTS);
  const loadPositions = new Set(loads.map((p) => p.a));
  for (const a of loadPositions) xs.add(a);
  for (const x of candidates) xs.add(x);

  const samples: BeamSamples = { x: [], V: [], M: [] };
  for (const x of [...xs].sort((p, q) => p - q)) {
    const m = moment(x);
    if (loadPositions.has(x) && x > 0 && x < L) {
      samples.x.push(x, x);
      samples.V.push(shearLeft(x), shearRight(x));
      samples.M.push(m, m);
    } else {
      samples.x.push(x);
      samples.V.push(x === L ? shearLeft(x) : shearRight(x));
      samples.M.push(m);
    }
  }

  return {
    Ra,
    Rb,
    Vmax,
    Mmax,
    xM,
    deflection,
    xDeflection,
    spanRatio: deflection != null && deflection > 0 ? L / deflection : null,
    samples,
  };
}

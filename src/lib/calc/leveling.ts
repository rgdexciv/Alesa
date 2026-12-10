/** Differential leveling reduced by the height-of-instrument method. */

export interface LevelRow {
  /** Backsight, m */
  bs: number | null;
  /** Intermediate sight, m */
  is: number | null;
  /** Foresight, m */
  fs: number | null;
}

export type LevelRowIssue =
  | "first-needs-backsight"
  | "needs-sight"
  | "both-sights"
  | "no-instrument";

export interface ReducedRow {
  /** Height of instrument set up at this station (rows with a backsight) */
  hi: number | null;
  /** Reduced level of the station */
  rl: number | null;
  issue: LevelRowIssue | null;
}

export interface LevelingResult {
  rows: ReducedRow[];
  sumBS: number;
  sumFS: number;
  firstRL: number;
  /** RL of the last station reached by a foresight */
  lastRL: number | null;
  /** True when the run ends on a foresight, so the arithmetic check applies */
  closed: boolean;
  /** (sum BS - sum FS) - (last RL - first RL); zero when the booking is consistent */
  checkDifference: number | null;
  checkOk: boolean;
}

const CHECK_TOLERANCE = 0.0005;

export function reduceLevels(benchmarkRL: number, rows: LevelRow[]): LevelingResult | null {
  if (!Number.isFinite(benchmarkRL) || rows.length === 0) return null;

  const reduced: ReducedRow[] = [];
  let hi: number | null = null;
  let sumBS = 0;
  let sumFS = 0;
  let lastRL: number | null = null;
  let pendingBS = 0; // backsight not yet matched by a foresight

  rows.forEach((row, index) => {
    let rl: number | null = null;
    let issue: LevelRowIssue | null = null;

    if (index === 0) {
      rl = benchmarkRL;
      if (row.bs == null) issue = "first-needs-backsight";
    } else if (row.is != null && row.fs != null) {
      issue = "both-sights";
    } else if (row.is == null && row.fs == null) {
      issue = "needs-sight";
    } else if (hi == null) {
      issue = "no-instrument";
    } else if (row.fs != null) {
      rl = hi - row.fs;
      sumFS += row.fs;
      sumBS += pendingBS;
      pendingBS = 0;
      lastRL = rl;
      hi = null; // the instrument moves after a foresight
    } else if (row.is != null) {
      rl = hi - row.is;
    }

    let rowHI: number | null = null;
    if (row.bs != null && rl != null) {
      hi = rl + row.bs;
      rowHI = hi;
      pendingBS = row.bs;
    }

    reduced.push({ hi: rowHI, rl, issue });
  });

  const last = rows[rows.length - 1];
  const closed =
    rows.length > 1 && last.fs != null && reduced.every((row) => row.issue == null);
  const checkDifference =
    closed && lastRL != null ? sumBS - sumFS - (lastRL - benchmarkRL) : null;

  return {
    rows: reduced,
    sumBS,
    sumFS,
    firstRL: benchmarkRL,
    lastRL,
    closed,
    checkDifference,
    checkOk: checkDifference != null && Math.abs(checkDifference) < CHECK_TOLERANCE,
  };
}

export interface Misclosure {
  /** Computed minus known closing level, m */
  error: number;
  /** Allowable misclosure = k x sqrt(distance in km), m */
  allowable: number | null;
  ok: boolean | null;
}

/** `k` is the allowable misclosure constant in mm per root-km. */
export function misclosure(
  computedRL: number,
  knownRL: number,
  distanceKm: number | null,
  k: number,
): Misclosure | null {
  if (!Number.isFinite(computedRL) || !Number.isFinite(knownRL)) return null;
  const error = computedRL - knownRL;
  if (distanceKm == null || !(distanceKm > 0) || !(k > 0)) {
    return { error, allowable: null, ok: null };
  }
  const allowable = (k * Math.sqrt(distanceKm)) / 1000;
  return { error, allowable, ok: Math.abs(error) <= allowable + 1e-12 };
}

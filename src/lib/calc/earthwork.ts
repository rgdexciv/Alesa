/** Earthwork volumes by the average end-area and grid (four-corner) methods. */
import { isNonNeg, isNum, isPos } from "./guards";

export interface Station {
  /** Chainage, m */
  chainage: number;
  /** Cut cross-section area, m² */
  cut: number;
  /** Fill cross-section area, m² */
  fill: number;
}

export interface EndAreaSegment {
  length: number;
  cut: number;
  fill: number;
}

export interface VolumeResult {
  /** m³ */
  cut: number;
  /** m³ */
  fill: number;
  /** Cut minus fill, m³ */
  net: number;
}

export interface EndAreaResult extends VolumeResult {
  segments: EndAreaSegment[];
}

/** V = sum of (A1 + A2) / 2 x L between consecutive stations. */
export function endAreaVolume(stations: Station[]): EndAreaResult | null {
  if (stations.length < 2) return null;
  if (stations.some((s) => !isNum(s.chainage) || !isNonNeg(s.cut, s.fill))) {
    return null;
  }

  const segments: EndAreaSegment[] = [];
  for (let i = 0; i < stations.length - 1; i++) {
    const a = stations[i];
    const b = stations[i + 1];
    const length = b.chainage - a.chainage;
    if (!(length > 0)) return null;
    segments.push({
      length,
      cut: ((a.cut + b.cut) / 2) * length,
      fill: ((a.fill + b.fill) / 2) * length,
    });
  }

  const cut = segments.reduce((sum, s) => sum + s.cut, 0);
  const fill = segments.reduce((sum, s) => sum + s.fill, 0);
  return { segments, cut, fill, net: cut - fill };
}

/**
 * Grid method. `depths` holds the cut depth at every grid corner in metres
 * (existing level minus design level): positive is cut, negative is fill.
 * A cell with only cut or only fill takes area x mean depth. A mixed cell
 * splits by V = area x (sum of depths)² / (4 x sum of all |depths|).
 */
export function gridVolume(
  depths: number[][],
  spacingX: number,
  spacingY: number,
): VolumeResult | null {
  if (!isPos(spacingX, spacingY)) return null;
  if (depths.length < 2 || depths[0].length < 2) return null;
  const columns = depths[0].length;
  if (depths.some((row) => row.length !== columns || !isNum(...row))) return null;

  const area = spacingX * spacingY;
  let cut = 0;
  let fill = 0;

  for (let r = 0; r < depths.length - 1; r++) {
    for (let c = 0; c < columns - 1; c++) {
      const corners = [depths[r][c], depths[r][c + 1], depths[r + 1][c], depths[r + 1][c + 1]];
      const sumCut = corners.reduce((sum, h) => sum + Math.max(h, 0), 0);
      const sumFill = corners.reduce((sum, h) => sum + Math.max(-h, 0), 0);
      const total = sumCut + sumFill;
      if (total === 0) continue;
      cut += (area * sumCut * sumCut) / (4 * total);
      fill += (area * sumFill * sumFill) / (4 * total);
    }
  }

  return { cut, fill, net: cut - fill };
}

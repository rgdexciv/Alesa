/**
 * Steel sections used in the Philippines, bundled for offline lookup.
 *
 *   W   AISC wide-flange shapes (ASTM A6), the shapes NSCP and the ASEP Steel Handbook use
 *   C   AISC American Standard channels
 *   H   JIS G 3192 H-beams, the usual locally stocked "wide flange"
 *   L   Equal angle bars in local stock sizes
 *   LC  Lipped C-purlins in local stock sizes
 *
 * Axis x-x is the strong axis (web vertical), y-y the weak axis.
 *
 * W and H properties are computed from the rolled dimensions and the unit mass,
 * with the root fillet sized so that the area matches the mass. That reproduces
 * handbook values to about 1%. C shapes carry handbook values. L and LC are
 * computed from nominal dimensions with square corners, so treat them as nominal.
 * `steel-sections.test.ts` checks all of it.
 */

export type SectionFamily = "W" | "C" | "H" | "L" | "LC";

export interface SteelSection {
  id: string;
  designation: string;
  /** Trade name where one is common, e.g. the inch size of an angle bar */
  alias?: string;
  family: SectionFamily;
  kind: string;
  /** Depth (leg length for an angle), mm */
  h: number;
  /** Flange width (leg length for an angle), mm */
  b: number;
  /** Web thickness (thickness for L and LC), mm */
  tw: number;
  /** Flange thickness, mm */
  tf: number;
  /** Lip of a C-purlin, mm */
  lip?: number;
  /** Cross-sectional area, cm² */
  area: number;
  /** Mass per metre, kg/m */
  mass: number;
  /** Second moment of area, strong axis, cm⁴ */
  Ix: number;
  /** Elastic section modulus, strong axis, cm³ */
  Wx: number;
  /** Second moment of area, weak axis, cm⁴ */
  Iy: number;
  /** Elastic section modulus, weak axis, cm³ */
  Wy: number;
  /** True when properties come from nominal dimensions with square corners */
  nominal: boolean;
}

const IN = 25.4;
const IN2 = 6.4516;
const IN3 = 16.387064;
const IN4 = 41.623143;
const LB_PER_FT = 1.488164;
/** Steel: kg per metre for each cm² of section. */
const KG_PER_CM2 = 0.785;

const round = (value: number, digits = 4) => Number(value.toPrecision(digits));

/**
 * Doubly symmetric I-shape from its plates plus four root fillets. The fillet
 * radius is whatever makes the area match `areaMm2`. All lengths in mm.
 */
export function iShapeProperties(h: number, b: number, tw: number, tf: number, areaMm2: number) {
  const web = h - 2 * tf;
  const plates = 2 * b * tf + web * tw;
  const radius = Math.sqrt(Math.max(areaMm2 - plates, 0) / (4 - Math.PI));
  const fillet = (1 - Math.PI / 4) * radius * radius;
  const offset = 0.2234 * radius; // fillet centroid from its two flat faces
  const own = 0.007545 * radius ** 4;
  const Ix = (b * h ** 3 - (b - tw) * web ** 3) / 12 + 4 * (own + fillet * (web / 2 - offset) ** 2);
  const Iy = (2 * tf * b ** 3 + web * tw ** 3) / 12 + 4 * (own + fillet * (tw / 2 + offset) ** 2);
  return { radius, Ix, Iy };
}

/** AISC W shapes: nominal depth (in), weight (lb/ft), d, bf, tw, tf (in). */
const W_SHAPES: [number, number, number, number, number, number][] = [
  [6, 9, 5.9, 3.94, 0.17, 0.215],
  [6, 12, 6.03, 4.0, 0.23, 0.28],
  [6, 15, 5.99, 5.99, 0.23, 0.26],
  [6, 16, 6.28, 4.03, 0.26, 0.405],
  [6, 20, 6.2, 6.02, 0.26, 0.365],
  [6, 25, 6.38, 6.08, 0.32, 0.455],
  [8, 10, 7.89, 3.94, 0.17, 0.205],
  [8, 13, 7.99, 4.0, 0.23, 0.255],
  [8, 15, 8.11, 4.015, 0.245, 0.315],
  [8, 18, 8.14, 5.25, 0.23, 0.33],
  [8, 21, 8.28, 5.27, 0.25, 0.4],
  [8, 24, 7.93, 6.495, 0.245, 0.4],
  [8, 28, 8.06, 6.535, 0.285, 0.465],
  [8, 31, 8.0, 7.995, 0.285, 0.435],
  [8, 35, 8.12, 8.02, 0.31, 0.495],
  [8, 40, 8.25, 8.07, 0.36, 0.56],
  [8, 48, 8.5, 8.11, 0.4, 0.685],
  [8, 58, 8.75, 8.22, 0.51, 0.81],
  [8, 67, 9.0, 8.28, 0.57, 0.935],
  [10, 12, 9.87, 3.96, 0.19, 0.21],
  [10, 15, 9.99, 4.0, 0.23, 0.27],
  [10, 17, 10.11, 4.01, 0.24, 0.33],
  [10, 19, 10.24, 4.02, 0.25, 0.395],
  [10, 22, 10.17, 5.75, 0.24, 0.36],
  [10, 26, 10.33, 5.77, 0.26, 0.44],
  [10, 30, 10.47, 5.81, 0.3, 0.51],
  [10, 33, 9.73, 7.96, 0.29, 0.435],
  [10, 39, 9.92, 7.985, 0.315, 0.53],
  [10, 45, 10.1, 8.02, 0.35, 0.62],
  [10, 49, 9.98, 10.0, 0.34, 0.56],
  [10, 54, 10.09, 10.03, 0.37, 0.615],
  [10, 60, 10.22, 10.08, 0.42, 0.68],
  [12, 14, 11.91, 3.97, 0.2, 0.225],
  [12, 16, 11.99, 3.99, 0.22, 0.265],
  [12, 19, 12.16, 4.005, 0.235, 0.35],
  [12, 22, 12.31, 4.03, 0.26, 0.425],
  [12, 26, 12.22, 6.49, 0.23, 0.38],
  [12, 30, 12.34, 6.52, 0.26, 0.44],
  [12, 35, 12.5, 6.56, 0.3, 0.52],
  [12, 40, 11.94, 8.005, 0.295, 0.515],
  [12, 45, 12.06, 8.045, 0.335, 0.575],
  [12, 50, 12.19, 8.08, 0.37, 0.64],
  [12, 53, 12.06, 9.995, 0.345, 0.575],
  [12, 58, 12.19, 10.01, 0.36, 0.64],
  [12, 65, 12.12, 12.0, 0.39, 0.605],
  [12, 72, 12.25, 12.04, 0.43, 0.67],
  [12, 79, 12.38, 12.08, 0.47, 0.735],
  [12, 87, 12.53, 12.125, 0.515, 0.81],
  [12, 96, 12.71, 12.16, 0.55, 0.9],
  [14, 22, 13.74, 5.0, 0.23, 0.335],
  [14, 26, 13.91, 5.025, 0.255, 0.42],
  [14, 30, 13.84, 6.73, 0.27, 0.385],
  [14, 34, 13.98, 6.745, 0.285, 0.455],
  [14, 38, 14.1, 6.77, 0.31, 0.515],
  [14, 43, 13.66, 7.995, 0.305, 0.53],
  [14, 48, 13.79, 8.03, 0.34, 0.595],
  [14, 53, 13.92, 8.06, 0.37, 0.66],
  [14, 61, 13.89, 9.995, 0.375, 0.645],
  [14, 68, 14.04, 10.035, 0.415, 0.72],
  [14, 74, 14.17, 10.07, 0.45, 0.785],
  [14, 82, 14.31, 10.13, 0.51, 0.855],
  [14, 90, 14.02, 14.52, 0.44, 0.71],
  [16, 26, 15.69, 5.5, 0.25, 0.345],
  [16, 31, 15.88, 5.525, 0.275, 0.44],
  [16, 36, 15.86, 6.985, 0.295, 0.43],
  [16, 40, 16.01, 6.995, 0.305, 0.505],
  [16, 45, 16.13, 7.035, 0.345, 0.565],
  [16, 50, 16.26, 7.07, 0.38, 0.63],
  [16, 57, 16.43, 7.12, 0.43, 0.715],
  [18, 35, 17.7, 6.0, 0.3, 0.425],
  [18, 40, 17.9, 6.015, 0.315, 0.525],
  [18, 46, 18.06, 6.06, 0.36, 0.605],
  [18, 50, 17.99, 7.495, 0.355, 0.57],
  [18, 55, 18.11, 7.53, 0.39, 0.63],
  [18, 60, 18.24, 7.555, 0.415, 0.695],
  [21, 44, 20.66, 6.5, 0.35, 0.45],
  [21, 50, 20.83, 6.53, 0.38, 0.535],
  [21, 57, 21.06, 6.555, 0.405, 0.65],
  [21, 62, 20.99, 8.24, 0.4, 0.615],
  [24, 55, 23.57, 7.005, 0.395, 0.505],
  [24, 62, 23.74, 7.04, 0.43, 0.59],
  [24, 68, 23.73, 8.965, 0.415, 0.585],
  [24, 76, 23.92, 8.99, 0.44, 0.68],
];

/** JIS H-beams: H, B, t1 (web), t2 (flange) in mm, unit mass in kg/m. */
const H_BEAMS: [number, number, number, number, number][] = [
  [100, 50, 5, 7, 9.3],
  [100, 100, 6, 8, 17.2],
  [125, 60, 6, 8, 13.2],
  [125, 125, 6.5, 9, 23.8],
  [150, 75, 5, 7, 14.0],
  [148, 100, 6, 9, 21.1],
  [150, 150, 7, 10, 31.5],
  [175, 90, 5, 8, 18.1],
  [175, 175, 7.5, 11, 40.2],
  [200, 100, 5.5, 8, 21.3],
  [194, 150, 6, 9, 30.6],
  [200, 200, 8, 12, 49.9],
  [250, 125, 6, 9, 29.6],
  [244, 175, 7, 11, 44.1],
  [250, 250, 9, 14, 72.4],
  [300, 150, 6.5, 9, 36.7],
  [294, 200, 8, 12, 56.8],
  [300, 300, 10, 15, 94.0],
  [350, 175, 7, 11, 49.6],
  [340, 250, 9, 14, 79.7],
  [350, 350, 12, 19, 137],
  [400, 200, 8, 13, 66.0],
  [390, 300, 10, 16, 107],
  [400, 400, 13, 21, 172],
  [450, 200, 9, 14, 76.0],
  [500, 200, 10, 16, 89.6],
  [600, 200, 11, 17, 106],
];

/**
 * AISC C shapes, handbook values in inch units:
 * depth, weight (lb/ft), bf, tw, tf (average), A, Ix, Sx, Iy, Sy.
 */
const C_SHAPES: [number, number, number, number, number, number, number, number, number, number][] = [
  [3, 4.1, 1.41, 0.17, 0.273, 1.2, 1.65, 1.1, 0.191, 0.196],
  [4, 5.4, 1.58, 0.184, 0.296, 1.58, 3.85, 1.92, 0.312, 0.277],
  [4, 7.25, 1.72, 0.321, 0.296, 2.13, 4.58, 2.29, 0.425, 0.337],
  [5, 6.7, 1.75, 0.19, 0.32, 1.97, 7.48, 2.99, 0.47, 0.372],
  [5, 9, 1.89, 0.325, 0.32, 2.64, 8.89, 3.56, 0.624, 0.444],
  [6, 8.2, 1.92, 0.2, 0.343, 2.39, 13.1, 4.35, 0.687, 0.488],
  [6, 10.5, 2.03, 0.314, 0.343, 3.08, 15.1, 5.04, 0.86, 0.561],
  [6, 13, 2.16, 0.437, 0.343, 3.81, 17.3, 5.78, 1.05, 0.638],
  [8, 11.5, 2.26, 0.22, 0.39, 3.37, 32.5, 8.14, 1.31, 0.775],
  [8, 13.75, 2.34, 0.303, 0.39, 4.03, 36.1, 9.02, 1.52, 0.848],
  [8, 18.75, 2.53, 0.487, 0.39, 5.51, 43.9, 11.0, 1.97, 1.01],
  [10, 15.3, 2.6, 0.24, 0.436, 4.48, 67.3, 13.5, 2.27, 1.15],
  [10, 20, 2.74, 0.379, 0.436, 5.87, 78.9, 15.8, 2.8, 1.31],
  [10, 25, 2.89, 0.526, 0.436, 7.34, 91.1, 18.2, 3.34, 1.47],
  [10, 30, 3.03, 0.673, 0.436, 8.81, 103, 20.7, 3.93, 1.65],
  [12, 20.7, 2.94, 0.282, 0.501, 6.08, 129, 21.5, 3.86, 1.72],
  [12, 25, 3.05, 0.387, 0.501, 7.34, 144, 24.0, 4.45, 1.87],
  [12, 30, 3.17, 0.51, 0.501, 8.81, 162, 27.0, 5.12, 2.05],
  [15, 33.9, 3.4, 0.4, 0.65, 9.95, 315, 42.0, 8.07, 3.09],
];

/** Equal angle bars: leg, thickness (mm), and the inch size they are sold as. */
const ANGLES: [number, number, string][] = [
  [25, 3, "1 × 1 × 1/8 in"],
  [30, 3, "1-1/4 × 1-1/4 × 1/8 in"],
  [38, 3, "1-1/2 × 1-1/2 × 1/8 in"],
  [38, 4.5, "1-1/2 × 1-1/2 × 3/16 in"],
  [38, 6, "1-1/2 × 1-1/2 × 1/4 in"],
  [50, 4.5, "2 × 2 × 3/16 in"],
  [50, 6, "2 × 2 × 1/4 in"],
  [65, 6, "2-1/2 × 2-1/2 × 1/4 in"],
  [75, 6, "3 × 3 × 1/4 in"],
  [75, 9, "3 × 3 × 3/8 in"],
  [100, 10, "4 × 4 × 3/8 in"],
  [100, 12, "4 × 4 × 1/2 in"],
];

/** C-purlins: depth, flange, lip (mm), and the inch size they are sold as. */
const PURLINS: [number, number, number, string][] = [
  [75, 50, 15, "2 × 3 in"],
  [100, 50, 15, "2 × 4 in"],
  [150, 50, 20, "2 × 6 in"],
  [200, 50, 20, "2 × 8 in"],
];
const PURLIN_THICKNESSES = [1.2, 1.5, 2.0];

function wShape([nominal, weight, d, bf, tw, tf]: (typeof W_SHAPES)[number]): SteelSection {
  const [h, b, web, flange] = [d * IN, bf * IN, tw * IN, tf * IN];
  const areaMm2 = (weight / 3.4028) * IN2 * 100;
  const { Ix, Iy } = iShapeProperties(h, b, web, flange, areaMm2);
  return {
    id: `W${nominal}X${weight}`,
    designation: `W${nominal}×${weight}`,
    family: "W",
    kind: "Wide flange",
    h: round(h, 4),
    b: round(b, 4),
    tw: round(web, 3),
    tf: round(flange, 3),
    area: round(areaMm2 / 100),
    mass: round(weight * LB_PER_FT, 3),
    Ix: round(Ix / 1e4),
    Wx: round(Ix / (h / 2) / 1e3),
    Iy: round(Iy / 1e4),
    Wy: round(Iy / (b / 2) / 1e3),
    nominal: false,
  };
}

function hBeam([h, b, tw, tf, mass]: (typeof H_BEAMS)[number]): SteelSection {
  const areaMm2 = (mass / KG_PER_CM2) * 100;
  const { Ix, Iy } = iShapeProperties(h, b, tw, tf, areaMm2);
  return {
    id: `H${h}X${b}`,
    designation: `H ${h}×${b}×${tw}×${tf}`,
    family: "H",
    kind: "H-beam, JIS",
    h,
    b,
    tw,
    tf,
    area: round(areaMm2 / 100),
    mass,
    Ix: round(Ix / 1e4),
    Wx: round(Ix / (h / 2) / 1e3),
    Iy: round(Iy / 1e4),
    Wy: round(Iy / (b / 2) / 1e3),
    nominal: false,
  };
}

function cShape([d, weight, bf, tw, tf, A, Ix, Sx, Iy, Sy]: (typeof C_SHAPES)[number]): SteelSection {
  return {
    id: `C${d}X${weight}`,
    designation: `C${d}×${weight}`,
    family: "C",
    kind: "Channel",
    h: round(d * IN, 4),
    b: round(bf * IN, 3),
    tw: round(tw * IN, 3),
    tf: round(tf * IN, 3),
    area: round(A * IN2),
    mass: round(weight * LB_PER_FT, 3),
    Ix: round(Ix * IN4),
    Wx: round(Sx * IN3),
    Iy: round(Iy * IN4),
    Wy: round(Sy * IN3),
    nominal: false,
  };
}

/** Equal angle with square corners. Axes are parallel to the legs. */
export function angleProperties(leg: number, t: number) {
  const area = t * (2 * leg - t);
  const centroid = (leg * leg + leg * t - t * t) / (2 * (2 * leg - t));
  const I = (t * (leg - centroid) ** 3 + leg * centroid ** 3 - (leg - t) * (centroid - t) ** 3) / 3;
  return { area, centroid, I, W: I / (leg - centroid) };
}

function angle([leg, t, alias]: (typeof ANGLES)[number]): SteelSection {
  const { area, I, W } = angleProperties(leg, t);
  return {
    id: `L${leg}X${leg}X${t}`,
    designation: `L ${leg}×${leg}×${t}`,
    alias,
    family: "L",
    kind: "Angle bar",
    h: leg,
    b: leg,
    tw: t,
    tf: t,
    area: round(area / 100),
    mass: round((area / 100) * KG_PER_CM2, 3),
    Ix: round(I / 1e4, 3),
    Wx: round(W / 1e3, 3),
    Iy: round(I / 1e4, 3),
    Wy: round(W / 1e3, 3),
    nominal: true,
  };
}

/** Lipped channel with square corners, built from web, flanges and lips. */
export function lippedChannelProperties(h: number, b: number, lip: number, t: number) {
  // Each part: [area, centroid x from the web back, centroid y from mid-depth, own Ix, own Iy]
  const flange = b - t;
  const lipLength = lip - t;
  const parts: [number, number, number, number, number][] = [
    [h * t, t / 2, 0, (t * h ** 3) / 12, (h * t ** 3) / 12],
    ...[1, -1].flatMap((side): [number, number, number, number, number][] => [
      [flange * t, t + flange / 2, side * (h / 2 - t / 2), (flange * t ** 3) / 12, (t * flange ** 3) / 12],
      [lipLength * t, b - t / 2, side * (h / 2 - t - lipLength / 2), (t * lipLength ** 3) / 12, (lipLength * t ** 3) / 12],
    ]),
  ];
  const area = parts.reduce((sum, p) => sum + p[0], 0);
  const xBar = parts.reduce((sum, p) => sum + p[0] * p[1], 0) / area;
  const Ix = parts.reduce((sum, p) => sum + p[3] + p[0] * p[2] ** 2, 0);
  const Iy = parts.reduce((sum, p) => sum + p[4] + p[0] * (p[1] - xBar) ** 2, 0);
  return { area, xBar, Ix, Iy, Wx: Ix / (h / 2), Wy: Iy / (b - xBar) };
}

function purlin([h, b, lip, alias]: (typeof PURLINS)[number], t: number): SteelSection {
  const { area, Ix, Iy, Wx, Wy } = lippedChannelProperties(h, b, lip, t);
  return {
    id: `LC${h}X${b}X${lip}X${t}`,
    designation: `LC ${h}×${b}×${lip}×${t}`,
    alias: `${alias}, ${t} mm`,
    family: "LC",
    kind: "C-purlin",
    h,
    b,
    tw: t,
    tf: t,
    lip,
    area: round(area / 100, 3),
    mass: round((area / 100) * KG_PER_CM2, 3),
    Ix: round(Ix / 1e4, 3),
    Wx: round(Wx / 1e3, 3),
    Iy: round(Iy / 1e4, 3),
    Wy: round(Wy / 1e3, 3),
    nominal: true,
  };
}

export const STEEL_SECTIONS: SteelSection[] = [
  ...W_SHAPES.map(wShape),
  ...C_SHAPES.map(cShape),
  ...H_BEAMS.map(hBeam),
  ...ANGLES.map(angle),
  ...PURLINS.flatMap((size) => PURLIN_THICKNESSES.map((t) => purlin(size, t))),
];

export function findSection(id: string): SteelSection | undefined {
  return STEEL_SECTIONS.find((section) => section.id === id);
}

const normalize = (text: string) =>
  text.toUpperCase().replace(/×/g, "X").replace(/[^A-Z0-9.]/g, "");

/**
 * Match on designation in any spelling: "w8x31", "W 8 x 31", "200x100", "L50x50x6".
 * An empty query returns the whole family.
 */
export function searchSections(
  query: string,
  family: SectionFamily | "all" = "all",
): SteelSection[] {
  const q = normalize(query);
  return STEEL_SECTIONS.filter((section) => {
    if (family !== "all" && section.family !== family) return false;
    if (!q) return true;
    return normalize(section.designation).includes(q) || section.id.includes(q);
  });
}

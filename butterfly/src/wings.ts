/** The two wing designs. Outline, vein and spot tables are fractions of the wing's size. */
export type Point = readonly [x: number, y: number];
type Cubic = readonly [c1x: number, c1y: number, c2x: number, c2y: number, x: number, y: number];
type Vein = readonly [from: Point, bend: Point, to: Point];
/** Position as a fraction of the wing, then half-width and half-height in scene units. */
type Spot = readonly [x: number, y: number, rx: number, ry: number];

export interface Outline {
  readonly start: Point;
  readonly curves: readonly Cubic[];
}

/** A row of spots. Each one is both a mark on the wing and the root of a long blade. */
export interface SpotRow {
  readonly spots: readonly Spot[];
  readonly brightness: number;
  readonly height: number;
}

/** Rings painted around a point, with one dim blade of its own. */
interface Eyespot {
  readonly centre: Point;
  readonly radius: number;
  readonly blade: SpotRow;
}

export interface WingPlan {
  readonly width: number;
  readonly height: number;
  /** How far the wing arches upward. */
  readonly bow: number;
  readonly outline: Outline;
  readonly field: Outline;
  /** True where the field was drawn beside the outline, so it shows as a second panel of wing. */
  readonly fieldShows: boolean;
  readonly highlight?: Outline;
  readonly veins: readonly Vein[];
  readonly crossVeins: readonly Vein[];
  readonly rows: readonly SpotRow[];
  readonly eyespot?: Eyespot;
}

const FOREWING_ROOT: Point = [0, -0.05];
const HINDWING_ROOT: Point = [0, 0.06];

export const FOREWING: WingPlan = {
  width: 2.2, height: 2.6, bow: 0.16, fieldShows: true,
  outline: {
    start: [0, -0.15],
    curves: [
      [0.18, -0.08, 0.38, 0.05, 0.55, 0.28],
      [0.68, 0.46, 0.85, 0.72, 0.92, 0.92],
      [0.96, 1.02, 1.00, 1.05, 1.00, 1.00],
      [0.98, 0.88, 0.95, 0.72, 0.88, 0.55],
      [0.78, 0.32, 0.62, 0.08, 0.45, -0.12],
      [0.28, -0.28, 0.12, -0.30, 0, -0.15],
    ],
  },
  field: {
    start: [0, -0.10],
    curves: [
      [0.14, -0.04, 0.32, 0.06, 0.46, 0.26],
      [0.58, 0.43, 0.72, 0.64, 0.78, 0.80],
      [0.80, 0.88, 0.82, 0.94, 0.80, 0.96],
      [0.75, 0.88, 0.68, 0.72, 0.60, 0.55],
      [0.52, 0.34, 0.38, 0.10, 0.24, -0.08],
      [0.14, -0.18, 0.06, -0.20, 0, -0.10],
    ],
  },
  highlight: {
    start: [0, -0.05],
    curves: [
      [0.10, 0.00, 0.24, 0.10, 0.36, 0.28],
      [0.46, 0.44, 0.58, 0.60, 0.62, 0.72],
      [0.56, 0.68, 0.46, 0.52, 0.36, 0.36],
      [0.26, 0.20, 0.14, 0.06, 0.04, -0.06],
    ],
  },
  veins: [
    [FOREWING_ROOT, [0.36, 0.52], [0.70, 0.94]],
    [FOREWING_ROOT, [0.40, 0.36], [0.78, 0.60]],
    [FOREWING_ROOT, [0.44, 0.18], [0.86, 0.26]],
    [FOREWING_ROOT, [0.42, 0.02], [0.84, -0.02]],
    [FOREWING_ROOT, [0.36, -0.12], [0.68, -0.16]],
    [FOREWING_ROOT, [0.26, -0.18], [0.46, -0.22]],
  ],
  crossVeins: [
    [[0.18, 0.14], [0.20, 0], [0.20, -0.14]],
    [[0.38, 0.44], [0.40, 0.24], [0.40, 0.04]],
    [[0.55, 0.66], [0.57, 0.44], [0.57, 0.22]],
  ],
  rows: [
    {
      brightness: 0.92, height: 0.026,
      spots: [
        [0.94, 0.76, 0.042, 0.058], [0.87, 0.52, 0.038, 0.052], [0.80, 0.28, 0.040, 0.055], [0.72, 0.05, 0.040, 0.055],
        [0.61, -0.09, 0.040, 0.048], [0.49, -0.18, 0.042, 0.046], [0.37, -0.24, 0.040, 0.044],
      ],
    },
    {
      brightness: 0.92, height: 0.028,
      spots: [[0.80, 0.67, 0.058, 0.080], [0.72, 0.42, 0.055, 0.075], [0.62, 0.18, 0.055, 0.070], [0.50, -0.04, 0.052, 0.065]],
    },
    {
      brightness: 1.0, height: 0.030,
      spots: [
        [0.72, 0.95, 0.062, 0.048], [0.82, 0.88, 0.035, 0.030], [0.60, 0.98, 0.048, 0.036],
        [0.50, 0.94, 0.038, 0.030], [0.88, 0.78, 0.028, 0.024], [0.78, 1.00, 0.030, 0.025],
      ],
    },
  ],
};

export const HINDWING: WingPlan = {
  width: 1.8, height: 1.6, bow: 0.13, fieldShows: false,
  outline: {
    start: [0, 0.10],
    curves: [
      [0.22, 0.18, 0.52, 0.28, 0.75, 0.20],
      [0.92, 0.12, 1.05, 0.00, 1.00, -0.18],
      [1.02, -0.42, 0.98, -0.72, 0.88, -0.92],
      [0.78, -1.05, 0.62, -1.12, 0.45, -1.08],
      [0.30, -1.04, 0.18, -0.92, 0.10, -0.78],
      [0.04, -0.62, 0, -0.40, 0, 0.10],
    ],
  },
  field: {
    start: [0, 0.08],
    curves: [
      [0.18, 0.16, 0.42, 0.22, 0.62, 0.14],
      [0.78, 0.08, 0.88, -0.02, 0.85, -0.18],
      [0.88, -0.40, 0.82, -0.62, 0.72, -0.80],
      [0.62, -0.94, 0.48, -0.98, 0.36, -0.92],
      [0.24, -0.86, 0.14, -0.72, 0.08, -0.56],
      [0.03, -0.42, 0, -0.24, 0, 0.08],
    ],
  },
  veins: [
    [HINDWING_ROOT, [0.32, 0.18], [0.72, 0.08]],
    [HINDWING_ROOT, [0.36, 0.06], [0.84, -0.12]],
    [HINDWING_ROOT, [0.38, -0.08], [0.82, -0.28]],
    [HINDWING_ROOT, [0.36, -0.22], [0.78, -0.48]],
    [HINDWING_ROOT, [0.32, -0.36], [0.70, -0.68]],
    [HINDWING_ROOT, [0.26, -0.50], [0.58, -0.88]],
    [HINDWING_ROOT, [0.18, -0.58], [0.38, -0.96]],
    [HINDWING_ROOT, [0.10, -0.52], [0.16, -0.80]],
  ],
  crossVeins: [
    [[0.26, 0.12], [0.28, -0.06], [0.26, -0.22]],
    [[0.46, 0.10], [0.48, -0.14], [0.46, -0.40]],
    [[0.64, 0.02], [0.66, -0.22], [0.64, -0.55]],
  ],
  rows: [
    {
      brightness: 0.92, height: 0.026,
      spots: [
        [0.78, -0.08, 0.052, 0.068], [0.82, -0.28, 0.050, 0.065], [0.80, -0.50, 0.050, 0.064], [0.74, -0.68, 0.048, 0.062],
        [0.62, -0.85, 0.046, 0.060], [0.48, -0.94, 0.046, 0.058], [0.34, -0.90, 0.044, 0.056], [0.22, -0.82, 0.040, 0.052],
      ],
    },
    {
      brightness: 0.92, height: 0.029,
      spots: [
        [0.88, -0.08, 0.032, 0.042], [0.92, -0.28, 0.030, 0.040], [0.90, -0.50, 0.030, 0.040],
        [0.84, -0.68, 0.030, 0.038], [0.74, -0.84, 0.028, 0.036], [0.60, -0.96, 0.028, 0.034],
        [0.44, -1.01, 0.028, 0.034], [0.30, -0.97, 0.026, 0.032], [0.17, -0.88, 0.026, 0.030],
      ],
    },
  ],
  eyespot: {
    centre: [0.20, -0.38], radius: 0.090,
    blade: { brightness: 0.36, height: 0.033, spots: [[0.20, -0.38, 0.062, 0.062]] },
  },
};

import type { Vec3 } from './vector';

/** Three columns, for a mat3 in a shader. */
export type Turn = readonly [Vec3, Vec3, Vec3];

/** One level of folding: mirror, shift by `offset`, then turn and enlarge. */
export interface Fold {
  readonly turn: Turn;
  readonly offset: number;
  readonly octahedron: number;
  readonly ring: number;
  /** How much larger than life everything is after this fold. */
  readonly scale: number;
}

/** A small body in orbit. */
export interface Moon {
  readonly turn: Turn;
  readonly place: Vec3;
  readonly size: number;
}

/** The parts of the shape that change with time alone, worked out once a frame instead of at every step of every ray. */
export interface Pose {
  readonly folds: readonly Fold[];
  readonly moons: readonly Moon[];
  /** Where each moon has been, newest first, one moon after another. */
  readonly trails: readonly Vec3[];
}

const FOLDS = 6; // these three must match shaders/common.glsl
const MOONS = 3;
const TRAIL_POINTS = 16;
const TRAIL_SECONDS = 9;
const MOON_ORBIT = 3.55;
const SHRINK = [1, 1, 0.95, 0.85, 0.72, 0.62] as const; // slims the smallest jewels, so the large ones show between them
const MOON_AXIS: Vec3 = [0.2822, 0.9407, 0.1881];

export function poseAt(seconds: number, wakefulness: number): Pose {
  const count = (length: number): number[] => Array.from({ length }, (_, i) => i);
  return {
    folds: foldsAt(seconds, wakefulness),
    moons: count(MOONS).map(i => ({
      turn: turnAbout(MOON_AXIS, seconds * 0.3 + i),
      place: moonPlace(i, seconds),
      size: (0.32 + 0.12 * wakefulness) * (0.7 + 0.3 * Math.sin(seconds * 0.6 + i * 2)),
    })),
    trails: count(MOONS).flatMap(i =>
      count(TRAIL_POINTS).map(k => moonPlace(i, seconds - (k / (TRAIL_POINTS - 1)) * TRAIL_SECONDS))),
  };
}

function foldsAt(t: number, wakefulness: number): Fold[] {
  const folds: Fold[] = [];
  let scale = 1;
  for (let i = 0; i < FOLDS; i++) {
    const growth = 1.55 + 0.25 * Math.sin(i * 1.3 + t * 0.04);
    scale *= growth;
    folds.push({
      turn: foldTurn(0.35 + 0.12 * Math.sin(t * 0.11 + i * 1.7) + 0.25 * wakefulness, 0.21 * Math.cos(t * 0.05 + i * 2.3), growth),
      offset: 0.85 + 0.15 * Math.sin(t * 0.07 + i),
      octahedron: (0.92 + 0.18 * Math.sin(t * 0.2 + i)) * SHRINK[i],
      ring: (0.18 + 0.06 * Math.sin(t * 0.3 + i)) * SHRINK[i],
      scale,
    });
  }
  return folds;
}

/** A turn in the xy plane by `a`, then in the yz plane by `b`, then an enlargement. */
function foldTurn(a: number, b: number, growth: number): Turn {
  const ca = Math.cos(a) * growth, sa = Math.sin(a) * growth, cb = Math.cos(b), sb = Math.sin(b);
  return [[ca, sa * cb, sa * sb], [-sa, ca * cb, ca * sb], [0, -sb * growth, cb * growth]];
}

function moonPlace(i: number, t: number): Vec3 {
  const angle = t * 0.18 + (i * 2 * Math.PI) / MOONS;
  return [
    Math.cos(angle) * MOON_ORBIT,
    Math.sin(angle * 1.3) * 1.6 + Math.sin(t * 0.1 + i) * 0.6,
    Math.sin(angle) * MOON_ORBIT,
  ];
}

function turnAbout([x, y, z]: Vec3, angle: number): Turn {
  const s = Math.sin(angle), c = Math.cos(angle), o = 1 - c;
  return [
    [o * x * x + c, o * x * y - z * s, o * z * x + y * s],
    [o * x * y + z * s, o * y * y + c, o * y * z - x * s],
    [o * z * x - y * s, o * y * z + x * s, o * z * z + c],
  ];
}

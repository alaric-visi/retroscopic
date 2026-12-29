import { add, cross, normalize, scale, type Vec3 } from './vector';

/** How far along each of its slow cycles the knot is. */
export interface Knot {
  /** The curve slides along itself. */
  readonly slide: number;
  readonly lift: number;
  readonly swell: number;
  /** The three strands turn about each other. */
  readonly spin: number;
}

/** A flower in orbit. */
export interface Flower {
  /** Its sideways directions, with the way it faces in the middle. */
  readonly axes: readonly [Vec3, Vec3, Vec3];
  readonly place: Vec3;
  readonly size: number;
  /** 0 is a bud, 1 is full bloom. */
  readonly open: number;
}

/** The parts of the shape that change with time alone, worked out once a frame instead of at every step of every ray. */
export interface Pose {
  readonly knot: Knot;
  readonly flowers: readonly Flower[];
  /** The whole piece swells and shrinks by this much. */
  readonly breath: number;
}

const FLOWERS = 3; // must match shaders/common.glsl
const TURN = 2 * Math.PI;

export function poseAt(seconds: number, wakefulness: number): Pose {
  return {
    knot: {
      slide: seconds * 0.18 + wakefulness * 0.6,
      lift: seconds * 0.3,
      swell: seconds * 0.4,
      spin: seconds * 0.12,
    },
    flowers: Array.from({ length: FLOWERS }, (_, i) => flowerAt(i, seconds, wakefulness)),
    breath: 1 + 0.045 * Math.sin(seconds * 0.12) + 0.025 * Math.sin(seconds * 0.07 + 1.7),
  };
}

function flowerAt(i: number, t: number, wakefulness: number): Flower {
  const angle = t * 0.22 + (i * TURN) / FLOWERS;
  const orbit = 2.6 + 0.5 * Math.sin(t * 0.15 + i * 1.3);
  const outward: Vec3 = [Math.cos(angle), 0, Math.sin(angle)];
  return {
    axes: facing(add(outward, [0.35 * Math.sin(t * 0.17 + i * 2.1), 0.75, 0.35 * Math.cos(t * 0.13 + i)]), t * 0.25 + i),
    place: add(scale(outward, orbit), [0, Math.sin(angle * 1.4 + i) * 1.4, 0]),
    size: (0.62 + 0.24 * wakefulness) * (0.85 + 0.15 * Math.sin(t * 0.5 + i * 1.7)),
    open: Math.min(0.45 + 0.4 * wakefulness + 0.15 * Math.sin(t * 0.31 + i * 2.4), 1),
  };
}

/** Three directions at right angles, the middle one along `way`, turned about it by `angle`. */
function facing(way: Vec3, angle: number): Flower['axes'] {
  const front = normalize(way);
  const side = normalize(cross(front, [0, 0, 1]));
  const other = cross(side, front);
  const c = Math.cos(angle), s = Math.sin(angle);
  return [add(scale(side, c), scale(other, s)), front, add(scale(other, c), scale(side, -s))];
}

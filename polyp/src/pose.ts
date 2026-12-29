import { subtract, type Vec3 } from './vector';

/** A glassy bubble inside the body. */
export interface Bubble {
  readonly place: Vec3;
  readonly size: number;
}

/** One tentacle: part of a circle, with waves running along it. */
export interface Arm {
  readonly length: number;
  /** Tilt of its root away from upright, in radians. */
  readonly lean: number;
  /** Radians turned per unit of length. Never quite 0, since the shaders divide by it. */
  readonly bend: number;
  /** Sets its waves apart from its neighbours'. */
  readonly phase: number;
}

/** Everything about the polyp that changes with time alone, worked out once a frame. */
export interface Pose {
  /** How far the polyp's own clock has run. It drives every movement, and speeds up and slows down with its mood. */
  readonly ooze: number;
  /** How deep the slow lumps in the body are. */
  readonly lumps: number;
  /** How tightly light gathers along the edges. */
  readonly rim: number;
  /** How well light passes through the body. */
  readonly clear: number;
  readonly bubbles: readonly Bubble[];
  /** Ring by ring, starting from the outside. */
  readonly arms: readonly Arm[];
}

const BUBBLES = 18; // must match shaders/common.glsl
/** The rings of tentacles, from the outside in. The counts must match shaders/shape.glsl. */
const RINGS = [
  { count: 22, length: 1.60, lean: 0.95 },
  { count: 16, length: 1.45, lean: 0.55 },
  { count: 10, length: 1.10, lean: 0.20 },
] as const;
const STRAIGHTEST = 0.06;
const TURN = 2 * Math.PI;

/** The polyp's moods drift by themselves, each on its own slow curve. */
export class Creature {
  private ooze = 0;

  /** `seconds` is the time now, `step` the time since the last call, and `finger` the place being pressed. */
  advance(seconds: number, step: number, finger: Vec3): Pose {
    // Adding up small steps keeps the pace steady. Multiplying the time by a changing pace would make old pages race.
    this.ooze += step * wave(seconds * 0.17, 0.25, 0.55);
    const shown = wave(seconds * 0.05 + 4.1, 0.35, 1.1) * BUBBLES;
    return {
      ooze: this.ooze,
      lumps: wave(seconds * 0.09 + 1.3, 0.10, 0.26),
      rim: wave(seconds * 0.06 + 2.6, 2.0, 4.4),
      clear: wave(seconds * 0.11 + 0.4, 0.6, 1.4),
      bubbles: Array.from({ length: BUBBLES }, (_, i) => bubbleAt(i, this.ooze, clamp01(shown - i))),
      arms: RINGS.flatMap((ring, r) =>
        Array.from({ length: ring.count }, (_, i) => armAt(ring, r * 100 + i, (i / ring.count) * TURN, this.ooze, finger))),
    };
  }
}

/** Tentacles sway, each in its own time, and those near a finger shrink back and curl up. */
function armAt(ring: typeof RINGS[number], seed: number, angle: number, ooze: number, finger: Vec3): Arm {
  const phase = scatter(seed, 5) * TURN;
  const away = Math.hypot(...subtract([Math.cos(angle) * 1.2, 1.1, Math.sin(angle) * 1.2], finger));
  const shy = clamp01(1.3 - away) ** 1.5;
  const bend = 0.45 + 0.6 * Math.sin(ooze * 1.3 + phase * 1.7) - 1.5 * shy;
  return {
    length: ring.length * (0.78 + 0.34 * scatter(seed, 6)) * (1 - 0.25 * shy),
    lean: ring.lean + 0.28 * (scatter(seed, 7) - 0.5) + 0.12 * Math.sin(ooze * 1.9 + phase),
    bend: Math.abs(bend) < STRAIGHTEST ? STRAIGHTEST * (bend < 0 ? -1 : 1) : bend,
    phase,
  };
}

/** Bubbles circle the middle while they rise and sink. `grown` runs from 0 to 1, so that none pops into view. */
function bubbleAt(i: number, ooze: number, grown: number): Bubble {
  const age = ooze * 0.6 + scatter(i, 1) * 40;
  const height = Math.abs(((scatter(i, 3) + age * 0.07) % 1) * 2 - 1);
  const angle = scatter(i, 1) * TURN + age * 0.5;
  const reach = (0.42 + 0.42 * scatter(i, 2)) * (1 - 0.35 * height);
  return {
    place: [Math.cos(angle) * reach, -0.85 + height * 1.35, Math.sin(angle) * reach],
    size: (0.05 + 0.10 * scatter(i, 4) ** 2) * grown,
  };
}

function clamp01(x: number): number {
  return Math.min(Math.max(x, 0), 1);
}

/** A slow swing between two values. */
function wave(angle: number, low: number, high: number): number {
  return low + (high - low) * (0.5 + 0.5 * Math.sin(angle));
}

/** A fixed random number from 0 to 1. */
function scatter(i: number, kind: number): number {
  const n = Math.sin((i + 1) * 12.9898 + kind * 78.233) * 43758.5453;
  return n - Math.floor(n);
}

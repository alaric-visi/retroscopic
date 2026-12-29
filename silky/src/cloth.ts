import type { Point } from './hand';
import { COUNTS, MEASURES } from './shared';
import type { Vec3 } from './vector';

const N = COUNTS.NODES;
const POINTS = N * N;
const { HALF_SPREAD, REST, PULSE_SECONDS_TO_CORNER } = MEASURES;

const STEP = 1 / 120; // seconds; fixed, so the silk behaves the same on any screen
const MOST_STEPS = 6; // after a long frame, let time slip and not the frame rate
const SWEEPS = 4; // passes over the threads in each step

// Shares of the gap closed per frame at 60 fps, from the original: the middle leads and the edges trail.
const FOLLOW_MIDDLE = 0.04;
const FOLLOW_EDGE = 0.012;

const HOLD_MIDDLE = 95; // pull towards the hand, per second squared
const HOLD_EDGE = 5;
const LIFT = 95; // how far the middle is held towards the viewer
const DRAG = 2.1; // per second
const GRAVITY = 70;
const BREEZE = 210;
const PULSE_KICK = 5200;

/** Pairs of points held near a set distance from each other, each given as the place of its x in the list. */
interface Threads {
  readonly a: Uint16Array;
  readonly b: Uint16Array;
  readonly rest: number;
  readonly stiffness: number;
}

/** One point's place in the cloth. All of it is fixed, so it is worked out once. */
interface Site {
  readonly x: number;
  readonly y: number;
  readonly d: number; // 0 in the middle, 1 at the corners
  readonly follow: number; // share of the gap closed per step
  readonly hold: number;
  readonly lift: number;
}

const smoothstep = (from: number, to: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

const sites: readonly Site[] = Array.from({ length: POINTS }, (_, i) => {
  const x = ((i % N) / (N - 1)) * 2 - 1;
  const y = (Math.floor(i / N) / (N - 1)) * 2 - 1;
  const d = Math.hypot(x, y) / Math.SQRT2;
  return {
    x: x * HALF_SPREAD,
    y: y * HALF_SPREAD,
    d,
    follow: 1 - (1 - (FOLLOW_MIDDLE + (FOLLOW_EDGE - FOLLOW_MIDDLE) * d)) ** (60 * STEP),
    hold: HOLD_EDGE + (HOLD_MIDDLE - HOLD_EDGE) * Math.exp(-((d / 0.24) ** 2)),
    lift: LIFT * Math.exp(-((d / 0.34) ** 2)),
  };
});

/** Joins every point to the one `across` columns and `up` rows away. */
function threads(across: number, up: number, stiffness: number): Threads {
  const a: number[] = [];
  const b: number[] = [];
  for (let row = 0; row + up < N; row++) {
    for (let column = Math.max(0, -across); column + Math.max(0, across) < N; column++) {
      a.push((row * N + column) * 3);
      b.push(((row + up) * N + column + across) * 3);
    }
  }
  return { a: Uint16Array.from(a), b: Uint16Array.from(b), rest: REST * Math.hypot(across, up), stiffness };
}

const WEAVE: readonly Threads[] = [
  threads(4, 0, 0.05), threads(0, 4, 0.05), // these two pairs resist bending
  threads(2, 0, 0.12), threads(0, 2, 0.12),
  threads(1, 1, 0.25), threads(-1, 1, 0.25),
  threads(1, 0, 0.9), threads(0, 1, 0.9),
];

export class Cloth {
  /** Position, then velocity, of every point: four numbers each, ready to upload as a picture. */
  readonly picture = new Float32Array(POINTS * 2 * 4);

  private readonly now = new Float64Array(POINTS * 3);
  private readonly before = new Float64Array(POINTS * 3);
  private readonly lead = new Float64Array(POINTS * 2); // how far each point has followed the hand
  private seconds = 0;
  private owed = 0;

  constructor() {
    sites.forEach(({ x, y, lift }, i) => {
      const ripple = 14 * Math.sin(x * 0.021 + y * 0.013) + 10 * Math.sin(y * 0.027 - x * 0.008);
      this.now.set([x, y, lift + ripple], i * 3);
    });
    this.before.set(this.now);
    this.writePicture();
  }

  get middle(): Vec3 {
    const i = ((POINTS - 1) / 2) * 3;
    return [this.now[i], this.now[i + 1], this.now[i + 2]];
  }

  advance(step: number, hand: Point, pulses: readonly number[]): void {
    this.owed = Math.min(this.owed + step, MOST_STEPS * STEP);
    for (; this.owed >= STEP; this.owed -= STEP) {
      this.seconds += STEP;
      this.move(hand, pulses);
      for (let sweep = 0; sweep < SWEEPS; sweep++) WEAVE.forEach(thread => this.tighten(thread));
    }
    this.writePicture();
  }

  private move(hand: Point, pulses: readonly number[]): void {
    const { now, before, lead, seconds } = this;
    const keep = Math.exp(-DRAG * STEP);
    const dt2 = STEP * STEP;
    for (let i = 0; i < POINTS; i++) {
      const site = sites[i];
      const l = i * 2;
      lead[l] += (hand.x - lead[l]) * site.follow;
      lead[l + 1] += (hand.y - lead[l + 1]) * site.follow;

      const p = i * 3;
      const x = now[p];
      const y = now[p + 1];
      const z = now[p + 2];
      const forceX = (site.x + lead[l] - x) * site.hold;
      const forceY = (site.y + lead[l + 1] - y) * site.hold - GRAVITY * site.d;
      const forceZ = (site.lift - z) * site.hold * 0.6 + breeze(x, y, seconds) + kick(site.d, pulses);

      now[p] = x + (x - before[p]) * keep + forceX * dt2;
      now[p + 1] = y + (y - before[p + 1]) * keep + forceY * dt2;
      now[p + 2] = z + (z - before[p + 2]) * keep + forceZ * dt2;
      before[p] = x;
      before[p + 1] = y;
      before[p + 2] = z;
    }
  }

  private tighten({ a, b, rest, stiffness }: Threads): void {
    const { now } = this;
    for (let i = 0; i < a.length; i++) {
      const p = a[i];
      const q = b[i];
      const x = now[q] - now[p];
      const y = now[q + 1] - now[p + 1];
      const z = now[q + 2] - now[p + 2];
      const length = Math.sqrt(x * x + y * y + z * z) || 1;
      const share = ((length - rest) / length) * 0.5 * stiffness;
      now[p] += x * share;
      now[p + 1] += y * share;
      now[p + 2] += z * share;
      now[q] -= x * share;
      now[q + 1] -= y * share;
      now[q + 2] -= z * share;
    }
  }

  private writePicture(): void {
    const { now, before, picture } = this;
    for (let i = 0; i < POINTS; i++) {
      for (let axis = 0; axis < 3; axis++) {
        const place = now[i * 3 + axis];
        picture[i * 4 + axis] = place;
        picture[(POINTS + i) * 4 + axis] = (place - before[i * 3 + axis]) / STEP;
      }
    }
  }
}

/** Slow swells of air, pushing towards the viewer or away. */
function breeze(x: number, y: number, seconds: number): number {
  return BREEZE * (
    Math.sin(x * 0.011 + seconds * 1.1) * Math.cos(y * 0.009 - seconds * 0.7)
    + 0.6 * Math.sin(x * 0.019 - y * 0.023 + seconds * 1.9)
  );
}

/** Push from the front of each pulse as it goes by. */
function kick(d: number, pulses: readonly number[]): number {
  let sum = 0;
  for (const age of pulses) {
    const late = (age - d * PULSE_SECONDS_TO_CORNER) / 0.07;
    if (late > -3 && late < 3) sum += Math.exp(-late * late) * smoothstep(0.02, 0.3, d);
  }
  return sum * PULSE_KICK;
}

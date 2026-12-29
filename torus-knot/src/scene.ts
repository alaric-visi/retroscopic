import { buildKnot, buildKnotCore, KNOT_CORE, knotSpine } from './knot';
import type { Model } from './mesh';
import { buildBalls, buildCable, buildRace } from './rings';
import { COUNTS } from './shared';
import { buildGem, buildShell, buildShellCore, dodecahedronCut, octahedronCut, type Cut } from './solids';
import { TAU, add, along, normalized, scaled, turned, type Axes, type Vec3 } from './vector';

/** Where something is and which way it faces. */
interface Placement {
  readonly axes: Axes;
  readonly at: Vec3;
}

/** How something is drawn. `shell` is the ball of light inside a sphere, and `core` the tube of it inside the knot. */
export type Finish = 'solid' | 'core' | 'shell' | 'gem';

export interface Piece {
  readonly model: Model;
  readonly finish: Finish;
  readonly size?: number; // of the light inside, or of a sphere whose plates lift
  readonly cut?: Cut;
  readonly place: (seconds: number) => Placement;
}

const SPIN_RATE = 60; // the original turned everything by a fixed amount each frame, sixty times a second
const BALL_PACE = 0.1; // radians a second that the balls run round their race
const ORBIT = 5.42; // from the middle to the small solids: clear of both rings, however those turn

/** Spins are in radians for each of the original's frames. */
const spinner = (spin: Vec3, at: Vec3 = [0, 0, 0], start: Vec3 = [0, 0, 0]) => (seconds: number): Placement =>
  ({ axes: turned(add(start, scaled(spin, seconds * SPIN_RATE))), at });

/** Where the original had them, but all at one distance, so that nothing passes through anything else. */
const orbiting = (x: number, y: number, z: number): Vec3 => scaled(normalized([x, y, z]), ORBIT);

const knotPlace = spinner([0.003, 0.007, 0.001]);
const racePlace = spinner([0.001, 0.004, 0.0015], [0, 0, 0], [Math.PI * 0.35, 0, 0]);

function ballsPlace(seconds: number): Placement {
  const { axes, at } = racePlace(seconds);
  const [cos, sin] = [Math.cos(seconds * BALL_PACE), Math.sin(seconds * BALL_PACE)];
  return { at, axes: [along(axes, [cos, sin, 0]), along(axes, [-sin, cos, 0]), axes[2]] };
}

function sphere(radius: number, place: Piece['place']): Piece[] {
  const light = radius * 0.8;
  return [
    { model: buildShell(radius), finish: 'solid', size: radius, place },
    { model: buildShellCore(light), finish: 'shell', size: light, place },
  ];
}

const gem = (cut: Cut, place: Piece['place']): Piece => ({ model: buildGem(cut), finish: 'gem', cut, place });

export const buildPieces = (): Piece[] => [
  { model: buildKnot(), finish: 'solid', place: knotPlace },
  { model: buildRace(), finish: 'solid', place: racePlace },
  { model: buildBalls(), finish: 'solid', place: ballsPlace },
  {
    model: buildCable(), finish: 'solid',
    place: spinner([-0.0008, 0.002, 0.001], [0, 0, 0], [Math.PI * 0.55, 0, Math.PI * 0.2]),
  },
  ...sphere(0.8, spinner([0.005, 0.003, 0.006], orbiting(-5.5, 1.5, -2))),
  ...sphere(0.66, spinner([-0.004, 0.006, 0.002], orbiting(5.5, -1.2, -1))),
  gem(octahedronCut(0.84), spinner([0.007, -0.003, 0.005], orbiting(2.5, 3.2, 1))),
  gem(dodecahedronCut(0.74), spinner([-0.005, 0.004, -0.003], orbiting(-2.8, -3, 0.5))),
  { model: buildKnotCore(), finish: 'core', size: KNOT_CORE, place: knotPlace },
];

// ---- the light in the knot ------------------------------------------------------------

interface Lamp {
  readonly at: Vec3;
  readonly glow: number;
}

const spots = Array.from({ length: COUNTS.KNOT_LIGHTS }, (_, i) => knotSpine.at(i / COUNTS.KNOT_LIGHTS));

/** Points along the knot. Two pulses of light chase each other round it, one faster than the other. */
export function knotLamps(seconds: number): Lamp[] {
  const { axes } = knotPlace(seconds);
  const pulse = (part: number, pace: number, width: number): number =>
    Math.exp((Math.cos((part - seconds * pace) * TAU) - 1) / width);
  return spots.map((spot, i) => {
    const part = i / spots.length;
    return { at: along(axes, spot), glow: 0.5 + 1.5 * pulse(part, 0.055, 0.05) + 0.8 * pulse(part, -0.034, 0.03) };
  });
}

/** The original's slow changes to the fractal, kept away from settings that leave it nearly empty. */
const swinging = (low: number, high: number, rate: number, phase: number) => (seconds: number): number =>
  low + (high - low) * (Math.sin(seconds * 0.025 * rate * TAU + phase) + 1) / 2;

const DRIFT = {
  foldX: swinging(0.4, 1.8, 0.5, 0), foldY: swinging(0.8, 2.4, 0.4, 2.09), offset: swinging(2.5, 3.9, 0.5, 3.14),
  hue: swinging(0, 1, 0.45, 4.19), hueScale: swinging(0.3, 1.8, 0.15, 5.24), strength: swinging(12, 22, 0.35, 1.57),
  dimness: swinging(200, 600, 0.2, 0.8),
};

/** Two vec4s, in the order of uFold and uTint in shaders/common.glsl. */
export function foldNumbers(seconds: number): number[] {
  const { foldX, foldY, offset, hue, hueScale, strength, dimness } = DRIFT;
  return [foldX(seconds), foldY(seconds), 2, offset(seconds), strength(seconds), hue(seconds), hueScale(seconds), 440 / dimness(seconds)];
}

import { block } from './convex';
import { Builder, roundOutline, type Model, type OutlinePoint, type Station } from './mesh';
import { COUNTS, LENGTHS, PARTS } from './shared';
import { Spine, woundAxes } from './spine';
import { TAU, add, dot, minus, scaled, type Vec3 } from './vector';

const { CLASPS } = COUNTS;
const RADIUS = 2.2; // of the knot as a whole, as in the original
const SLEEVE = 0.5; // of the woven tube
export const KNOT_CORE = 0.36; // of the light inside it

const RIBBONS = 8; // each way
const TURNS = 11; // each ribbon makes round the tube on its way round the knot
const STEPS_PER_CROSSING = 6;
const RIBBON_THICKNESS = 0.05;
const WEAVE = 0.034; // how far ribbons rise and dip to pass each other
const NARROWEST = 0.6; // ribbons thin out between clasps, to show the light

const STUDS = 10;

/** The original's knot: twice round the middle, three times through it. */
export const knotSpine = new Spine(part => {
  const u = part * 2 * TAU;
  const out = RADIUS * (2 + Math.cos(1.5 * u)) / 2;
  return [out * Math.cos(u), out * Math.sin(u), RADIUS * Math.sin(1.5 * u) / 2];
});

/** A flat strip with rounded shoulders. Points are doubled where the edge is sharp. */
const RIBBON: readonly OutlinePoint[] = ([
  [-0.9, -0.5, 0, -1], [-1, -0.4, -1, 0], [-1, 0.1, -1, 0], [-0.93, 0.38, -0.7, 0.71], [-0.8, 0.5, -0.1, 0.99], [0, 0.56, 0, 1],
  [0.8, 0.5, 0.1, 0.99], [0.93, 0.38, 0.7, 0.71], [1, 0.1, 1, 0], [1, -0.4, 1, 0], [0.9, -0.5, 0, -1], [-0.9, -0.5, 0, -1],
] as const).map(([across, up, x, y]) => [across * LENGTHS.RIBBON_HALF_WIDTH, up * RIBBON_THICKNESS, x, y]);

export function buildKnot(): Model {
  const builder = new Builder();
  for (let i = 0; i < RIBBONS; i++) {
    builder.sweep(ribbon(i, 1), RIBBON, PARTS.STRAND);
    builder.sweep(ribbon(i, -1), RIBBON, PARTS.STRAND);
  }
  for (let i = 0; i < CLASPS; i++) addClasp(builder, i / CLASPS);
  return builder.build();
}

/** Ribbons going one way rise at every other ring of crossings, just where those going the other way dip. */
function ribbon(index: number, way: 1 | -1): Station[] {
  const crossings = 2 * RIBBONS * TURNS;
  const steps = crossings * STEPS_PER_CROSSING;
  const lifts = Array.from({ length: steps + 1 }, (_, i) => way * Math.cos(Math.PI * crossings * i / steps));
  const places = lifts.map((lift, i) =>
    knotSpine.around(i / steps, index / RIBBONS + way * TURNS * i / steps, SLEEVE + WEAVE * lift));
  const axes = woundAxes(places);
  return places.map(({ at }, i) => {
    const bays = i / steps * CLASPS;
    return {
      at, axes: axes[i], length: bays,
      widen: 1 - (1 - NARROWEST) * Math.sin(bays * Math.PI) ** 2,
      open: opennessAt(at, axes[i][1]) * (0.62 + 0.38 * lifts[i]),
    };
  });
}

/** How much of what is around a point is not hidden by other turns of the knot. */
function opennessAt(point: Vec3, normal: Vec3): number {
  const hidden = blockers.reduce((sum, blocker) => {
    const to = minus(blocker, point);
    const distance = Math.hypot(...to);
    return distance < 0.95 ? sum : sum + Math.max(0, dot(to, normal) / distance) * (SLEEVE / distance) ** 2;
  }, 0);
  return Math.max(0.15, 1 - 0.55 * hidden);
}
const blockers = Array.from({ length: 80 }, (_, i) => knotSpine.at(i / 80));

const CLASP: readonly OutlinePoint[] = [
  [-0.2, 0.44, -1, 0], [-0.2, 0.575, -1, 0], [-0.19, 0.59, -0.5, 0.87], [-0.15, 0.6, 0, 1], [-0.15, 0.6, 0.7, 0.7], [-0.13, 0.575, 0.7, 0.7],
  [-0.13, 0.575, -0.7, 0.7], [-0.1, 0.62, -0.7, 0.7], [-0.1, 0.62, 0, 1], [0.1, 0.62, 0, 1], [0.1, 0.62, 0.7, 0.7], [0.13, 0.575, 0.7, 0.7],
  [0.13, 0.575, -0.7, 0.7], [0.15, 0.6, -0.7, 0.7], [0.15, 0.6, 0, 1], [0.19, 0.59, 0.5, 0.87], [0.2, 0.575, 1, 0], [0.2, 0.44, 1, 0],
];
const HALO: readonly OutlinePoint[] = [[-0.215, 0.545, -1, 0], [-0.215, 0.555, 0, 1], [0.215, 0.555, 0, 1], [0.215, 0.545, 1, 0]];

/** A turned collar with a ring of lamps, lugs between them, and a line of light at each lip. */
function addClasp(builder: Builder, part: number): void {
  const hoop = knotSpine.hoop(part, 72);
  builder.sweep(hoop, CLASP, PARTS.STEEL).sweep(hoop, HALO, PARTS.LAMP);
  for (let i = 0; i < STUDS; i++) {
    const seat = knotSpine.onHoop(part, i / STUDS, 0.62);
    builder.solid(block([0.062, 0.03, 0.062], 0.03), seat, PARTS.STEEL);
    builder.ball({ ...seat, at: add(seat.at, scaled(seat.axes[1], 0.024)) }, 0.036, PARTS.LAMP, 6);
    builder.solid(block([0.085, 0.022, 0.026], 0.02), knotSpine.onHoop(part, (i + 0.5) / STUDS, 0.62), PARTS.STEEL);
  }
}

export function buildKnotCore(): Model {
  const steps = 420;
  const stations = Array.from({ length: steps + 1 }, (_, i): Station =>
    ({ at: knotSpine.at(i / steps), axes: knotSpine.axesAt(i / steps), length: i / steps * CLASPS }));
  return new Builder().sweep(stations, roundOutline(KNOT_CORE, 20), PARTS.CORE).build();
}

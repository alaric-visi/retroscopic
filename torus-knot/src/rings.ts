import { block } from './convex';
import { Builder, roundOutline, type Model, type OutlinePoint, type Station } from './mesh';
import { LENGTHS, PARTS } from './shared';
import { Spine, woundAxes } from './spine';
import { TAU, add, along } from './vector';

const circle = (radius: number): Spine =>
  new Spine(part => [radius * Math.cos(part * TAU), radius * Math.sin(part * TAU), 0]);

/** Stations along a ring: across it, out from its middle, and along it. */
const stationsOn = (spine: Spine, count: number): Station[] =>
  Array.from({ length: count + 1 }, (_, i) => stationOn(spine, i / count, 0));

const stationOn = (spine: Spine, part: number, up: number): Station => {
  const axes = spine.axesAt(part);
  return { at: add(spine.at(part), along(axes, [0, up, 0])), axes, length: part };
};

// ---- the inner ring: a ball race ------------------------------------------------

const race = circle(LENGTHS.RACE_RADIUS);
const BALLS = 84;
const BALL_RADIUS = 0.088;
const TEETH = 216;

/** One rail, seen end on. The other is its mirror image. */
const RAIL: readonly OutlinePoint[] = [
  [0.1, -0.15, -1, 0], [0.1, -0.06, -1, 0], [0.085, 0.0, -1, 0], [0.1, 0.06, -1, 0], [0.1, 0.1, -1, 0],
  [0.1, 0.1, -0.7, 0.7], [0.115, 0.115, -0.7, 0.7], [0.115, 0.115, 0, 1], [0.185, 0.115, 0, 1],
  [0.185, 0.115, 0.7, 0.7], [0.2, 0.1, 0.7, 0.7], [0.2, 0.1, 1, 0], [0.2, 0.03, 1, 0], [0.2, 0.03, 0, 1], [0.185, 0.03, 0, 1],
  [0.185, 0.03, 1, 0], [0.185, -0.05, 1, 0], [0.185, -0.05, 0, -1], [0.2, -0.05, 0, -1], [0.2, -0.05, 1, 0], [0.2, -0.15, 1, 0],
  [0.2, -0.15, 0, -1], [0.1, -0.15, 0, -1],
];
const mirrored = (outline: readonly OutlinePoint[]): OutlinePoint[] => outline.map(([across, up, x, y]) => [-across, up, -x, y]);
const TRACK: readonly OutlinePoint[] = [[0.11, -0.14, 0, -1], [-0.11, -0.14, 0, -1], [-0.11, -0.115, 0, 1], [0.11, -0.115, 0, 1]];
const GLOW: readonly OutlinePoint[] = [[-0.03, -0.112, -1, 0], [-0.03, -0.105, 0, 1], [0.03, -0.105, 0, 1], [0.03, -0.112, 1, 0]];

export function buildRace(): Model {
  const stations = stationsOn(race, 360);
  const builder = new Builder()
    .sweep(stations, RAIL, PARTS.RAIL).sweep(stations, mirrored(RAIL), PARTS.RAIL)
    .sweep(stations, TRACK, PARTS.STEEL).sweep(stations, GLOW, PARTS.LAMP);
  const tooth = block([0.032, 0.03, 0.028], 0.018);
  const rivet = block([0.008, 0.012, 0.02], 0.004);
  for (let i = 0; i < TEETH; i++) {
    const { at, axes, length } = stationOn(race, i / TEETH, 0);
    for (const side of [-1, 1]) {
      builder.solid(tooth, { at: add(at, along(axes, [side * 0.15, 0.14, 0])), axes, length }, PARTS.STEEL);
      if (i % 3 === 0) builder.solid(rivet, { at: add(at, along(axes, [side * 0.19, -0.01, 0])), axes, length }, PARTS.LAMP);
    }
  }
  return builder.build();
}

/** The balls are a model of their own, so that they can run round the race. */
export function buildBalls(): Model {
  const builder = new Builder();
  for (let i = 0; i < BALLS; i++) builder.ball(stationOn(race, i / BALLS, 0), BALL_RADIUS, PARTS.BALL, 12);
  return builder.build();
}

// ---- the outer ring: a cable ------------------------------------------------------

const cable = circle(6.45);
const WIRES = 4;
const TWISTS = 72;
const WIRE_RADIUS = 0.043;
const LAY = 0.055; // how far each wire is from the middle of the cable
const FERRULES = 36;

const FERRULE: readonly OutlinePoint[] = [
  [-0.17, 0.09, -1, 0], [-0.17, 0.108, -0.7, 0.7], [-0.15, 0.115, 0, 1], [-0.1, 0.115, 0, 1], [-0.1, 0.115, -1, 0], [-0.1, 0.135, -1, 0],
  [-0.1, 0.135, 0, 1], [-0.04, 0.135, 0, 1], [-0.04, 0.135, 1, 0], [-0.04, 0.118, 1, 0], [-0.04, 0.118, 0, 1], [0.04, 0.118, 0, 1],
  [0.04, 0.118, -1, 0], [0.04, 0.135, -1, 0], [0.04, 0.135, 0, 1], [0.1, 0.135, 0, 1], [0.1, 0.135, 1, 0], [0.1, 0.115, 1, 0],
  [0.1, 0.115, 0, 1], [0.15, 0.115, 0, 1], [0.17, 0.108, 0.7, 0.7], [0.17, 0.09, 1, 0],
];
const FERRULE_LAMP: readonly OutlinePoint[] = [[-0.028, 0.115, -1, 0], [-0.02, 0.127, 0, 1], [0.02, 0.127, 0, 1], [0.028, 0.115, 1, 0]];

export function buildCable(): Model {
  const builder = new Builder();
  const outline = roundOutline(WIRE_RADIUS, 8);
  for (let i = 0; i < WIRES; i++) builder.sweep(wire(i / WIRES), outline, PARTS.CABLE);
  for (let i = 0; i < FERRULES; i++) {
    const hoop = cable.hoop(i / FERRULES, 28);
    builder.sweep(hoop, FERRULE, PARTS.STEEL).sweep(hoop, FERRULE_LAMP, PARTS.LAMP);
  }
  return builder.build();
}

function wire(start: number): Station[] {
  const steps = TWISTS * 14;
  const places = Array.from({ length: steps + 1 }, (_, i) => cable.around(i / steps, start + TWISTS * i / steps, LAY));
  const axes = woundAxes(places);
  return places.map(({ at }, i) => ({ at, axes: axes[i], length: i / steps }));
}

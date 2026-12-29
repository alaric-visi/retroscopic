import type { Point } from './hand';
import { LAMP } from './shared';
import type { Stage } from './stage';
import { add, cross, dot, scale, unit, type Vec3 } from './vector';

const EYE_DISTANCE = 1500;
const NEAR = 400;
const FAR = 5000;

export interface Camera {
  readonly eye: Vec3;
  readonly forward: Vec3;
  readonly right: Vec3;
  readonly up: Vec3;
  readonly viewProjection: readonly number[]; // column-major
}

/** Looks at the silk from a little above, and drifts a few degrees so that its folds show. */
export function driftingCamera(seconds: number, { halfWidth, halfHeight }: Stage): Camera {
  const lift = 0.13 + Math.sin(seconds * 0.23) * 0.04;
  const turn = Math.sin(seconds * 0.17) * 0.16;
  const eye = scale([Math.sin(turn) * Math.cos(lift), Math.sin(lift), Math.cos(turn) * Math.cos(lift)], EYE_DISTANCE);
  const forward = unit(scale(eye, -1));
  const right = unit(cross(forward, [0, 1, 0]));
  const up = cross(right, forward);

  const zoomX = EYE_DISTANCE / halfWidth;
  const zoomY = EYE_DISTANCE / halfHeight;
  const depth = (FAR + NEAR) / (FAR - NEAR);
  const away = -dot(forward, eye);
  const column = (axis: 0 | 1 | 2): number[] =>
    [right[axis] * zoomX, up[axis] * zoomY, forward[axis] * depth, forward[axis]];
  return {
    eye, forward, right, up,
    viewProjection: [
      ...column(0), ...column(1), ...column(2),
      -dot(right, eye) * zoomX, -dot(up, eye) * zoomY, away * depth - (2 * FAR * NEAR) / (FAR - NEAR), away,
    ],
  };
}

/** Where a line of sight meets the plane the silk hangs in. `x` and `y` run from -1 to 1 across the window. */
export function pointInView({ eye, forward, right, up }: Camera, stage: Stage, x: number, y: number): Point {
  const sight = add(
    scale(forward, EYE_DISTANCE), add(scale(right, x * stage.halfWidth), scale(up, y * stage.halfHeight)),
  );
  const place = add(eye, scale(sight, -eye[2] / sight[2]));
  return { x: place[0], y: place[1] };
}

/** Scene pixels covered by one unit of length at a distance of one. */
export const pixelsPerUnit = ({ halfHeight }: Stage, pixelsHigh: number): number =>
  (EYE_DISTANCE / halfHeight) * (pixelsHigh / 2);

const LAMP_REACH = 620; // half the width of the lit square that casts shadows
const LAMP_DEPTH = 900;

/** Turns a place into the lamp's picture of depths around `middle`, with every axis from 0 to 1. Column-major. */
export function lampView(middle: Vec3): number[] {
  const right = unit(cross([0, 1, 0], LAMP));
  const up = cross(LAMP, right);
  const column = (axis: 0 | 1 | 2): number[] =>
    [right[axis] / (2 * LAMP_REACH), up[axis] / (2 * LAMP_REACH), -LAMP[axis] / (2 * LAMP_DEPTH), 0];
  return [
    ...column(0), ...column(1), ...column(2),
    0.5 - dot(right, middle) / (2 * LAMP_REACH), 0.5 - dot(up, middle) / (2 * LAMP_REACH),
    0.5 + dot(LAMP, middle) / (2 * LAMP_DEPTH), 1,
  ];
}

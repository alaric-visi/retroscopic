import type { Stage } from './stage';
import { add, cross, dot, scale, unit, type Vec3 } from './vector';

export const EYE_DISTANCE = 1500;
const NEAR = 500;
const FAR = 3600;

export interface Camera {
  readonly eye: Vec3;
  readonly forward: Vec3;
  readonly right: Vec3;
  readonly up: Vec3;
  readonly viewProjection: readonly number[]; // column-major
}

/** Frames the stage exactly when `tilt` is zero, and drifts a few degrees so that its depth shows. */
export function driftingCamera(seconds: number, tilt: number, { halfWidth, halfHeight }: Stage): Camera {
  const lift = -tilt + Math.sin(seconds * 0.23) * 0.05;
  const turn = Math.sin(seconds * 0.17) * 0.13;
  const eye = scale([Math.sin(turn) * Math.cos(lift), Math.sin(lift), Math.cos(turn) * Math.cos(lift)], EYE_DISTANCE);
  const forward = unit(scale(eye, -1));
  const right = unit(cross(forward, [0, 1, 0]));
  const up = cross(right, forward);

  const zoomX = EYE_DISTANCE / halfWidth;
  const zoomY = EYE_DISTANCE / halfHeight;
  const depth = (FAR + NEAR) / (FAR - NEAR);
  const column = (axis: 0 | 1 | 2): number[] =>
    [right[axis] * zoomX, up[axis] * zoomY, forward[axis] * depth, forward[axis]];
  const away = -dot(forward, eye);
  return {
    eye,
    forward,
    right,
    up,
    viewProjection: [
      ...column(0), ...column(1), ...column(2),
      -dot(right, eye) * zoomX, -dot(up, eye) * zoomY, away * depth - (2 * FAR * NEAR) / (FAR - NEAR), away,
    ],
  };
}

/** Where a line of sight meets the middle of the stage. `x` and `y` run from -1 to 1 across the window. */
export function pointInView({ eye, forward, right, up }: Camera, { halfWidth, halfHeight }: Stage, x: number, y: number): Vec3 {
  const sight = add(scale(forward, EYE_DISTANCE), add(scale(right, x * halfWidth), scale(up, y * halfHeight)));
  return add(eye, scale(sight, -eye[2] / sight[2]));
}

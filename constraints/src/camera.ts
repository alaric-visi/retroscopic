import { VIEW_HEIGHT } from './composition';

const DISTANCE = 6.5;
const NEAR = 2;
const FAR = 12;

type Vec3 = readonly [number, number, number];

const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 =>
  [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: Vec3): Vec3 => {
  const length = Math.hypot(...a);
  return [a[0] / length, a[1] / length, a[2] / length];
};

export interface Camera {
  readonly eye: Vec3;
  readonly viewProjection: readonly number[]; // column-major
  readonly pixelsPerUnit: number; // for something one unit away
}

/** Looks straight down on the drawing, drifting a few degrees so its depth shows. */
export function driftingCamera(seconds: number, width: number, height: number): Camera {
  const eye: Vec3 = [Math.sin(seconds * 0.13) * 0.9, Math.sin(seconds * 0.17 + 1) * 0.7, DISTANCE];
  const forward = unit([-eye[0], -eye[1], -eye[2]]);
  const right = unit(cross(forward, [0, 1, 0]));
  const up = cross(right, forward);

  const zoom = (2 * DISTANCE) / VIEW_HEIGHT; // the shorter side always shows VIEW_HEIGHT
  const shorter = Math.min(width, height);
  const zoomX = (zoom * shorter) / width;
  const zoomY = (-zoom * shorter) / height; // the drawing's y axis points down, as on a 2D canvas
  const depth = (FAR + NEAR) / (FAR - NEAR);
  const column = (axis: 0 | 1 | 2): number[] =>
    [right[axis] * zoomX, up[axis] * zoomY, forward[axis] * depth, forward[axis]];
  const away = -dot(forward, eye);
  return {
    eye,
    viewProjection: [
      ...column(0), ...column(1), ...column(2),
      -dot(right, eye) * zoomX, -dot(up, eye) * zoomY, away * depth - (2 * FAR * NEAR) / (FAR - NEAR), away,
    ],
    pixelsPerUnit: (zoom * shorter) / 2,
  };
}

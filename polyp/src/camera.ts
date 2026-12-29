import { add, cross, dot, normalize, scale, subtract, type Vec3 } from './vector';
import type { Point } from './visitor';

export interface View {
  readonly eye: Vec3;
  /** Which way the right, the top and the middle of the picture face. */
  readonly axes: readonly [Vec3, Vec3, Vec3];
  /** Half the height of the picture, at a distance of one. */
  readonly field: number;
}

const FIELD = 0.41;
const NARROWEST = 1.25; // pictures slimmer than this see further up and down, so the sides are not cut off
const DISTANCE = 5.6;
const TARGET: Vec3 = [0, 0.40, 0];
const BODY_RADIUS = 1.25;

/** The camera circles the polyp. `yaw` goes round it and `pitch` goes over it. */
export function viewFrom(yaw: number, pitch: number, aspect: number): View {
  const outward: Vec3 = [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)];
  const forward = scale(outward, -1);
  const right = normalize(cross(forward, [0, 1, 0]));
  return {
    eye: add(TARGET, scale(outward, DISTANCE)),
    axes: [right, cross(right, forward), forward],
    field: FIELD * Math.max(1, NARROWEST / aspect),
  };
}

/** The place on the body under a point on the screen, or the nearest to it when the point is off to the side. */
export function placeUnder({ eye, axes: [right, up, forward], field }: View, [x, y]: Readonly<Point>, aspect: number): Vec3 {
  const ray = normalize(add(forward, add(scale(right, x * aspect * field), scale(up, y * field))));
  const toMiddle = -dot(eye, ray);
  const inside = BODY_RADIUS ** 2 - (dot(eye, eye) - toMiddle ** 2);
  const place = add(eye, scale(ray, toMiddle - Math.sqrt(Math.max(inside, 0))));
  return inside > 0 ? place : scale(normalize(place), BODY_RADIUS);
}

/** The main light hangs above the polyp and follows the pointer, whichever side the camera is on. */
export function lightOver({ eye, axes: [right] }: View, [x, y]: Readonly<Point>): Vec3 {
  const nearer = normalize(subtract(eye, [0, eye[1], 0]));
  return add([0, 3.6 + y * 1.4, 0], add(scale(right, x * 4), scale(nearer, 1.3)));
}

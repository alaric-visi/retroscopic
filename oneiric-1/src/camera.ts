import { add, cross, dot, normalize, scale, subtract, type Vec3 } from './vector';

export interface View {
  readonly eye: Vec3;
  /** Which way the right, the top and the middle of the picture face. */
  readonly axes: readonly [Vec3, Vec3, Vec3];
  /** Half the height of the picture, at a distance of one. */
  readonly field: number;
}

const FIELD = 0.8;
const NARROWEST = 1.25; // pictures slimmer than this see further up and down, so the sides are not cut off
const REACH = 2.5; // radius of the ball around the sculpture that the pointer touches

/** The camera drifts around the sculpture and leans with the pointer, which runs from -1 to 1 both ways. */
export function viewAt(seconds: number, pointer: readonly [number, number], aspect: number): View {
  const angle = seconds * 0.07 + pointer[0] * 0.5;
  const radius = 6.6 + Math.sin(seconds * 0.035) * 0.8;
  const height = 1 + Math.sin(seconds * 0.05) * 0.6 + pointer[1] * 0.8;
  const eye: Vec3 = [Math.cos(angle) * radius, height, Math.sin(angle) * radius];
  const target: Vec3 = [
    Math.sin(seconds * 0.025) * 0.6,
    Math.sin(seconds * 0.06) * 0.2,
    Math.cos(seconds * 0.02) * 0.4,
  ];
  const forward = normalize(subtract(target, eye));
  const right = normalize(cross(forward, [0, 1, 0]));
  return { eye, axes: [right, cross(right, forward), forward], field: FIELD * Math.max(1, NARROWEST / aspect) };
}

/** The place in the world under a point on the screen: on the near side of the sculpture, or level with its middle. */
export function placeUnder({ eye, axes: [right, up, forward], field }: View, [x, y]: readonly [number, number], aspect: number): Vec3 {
  const ray = normalize(add(forward, add(scale(right, x * aspect * field), scale(up, y * field))));
  const toMiddle = -dot(eye, ray);
  const missedBy = dot(eye, eye) - toMiddle * toMiddle;
  return add(eye, scale(ray, toMiddle - Math.sqrt(Math.max(REACH * REACH - missedBy, 0))));
}

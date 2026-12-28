type Vec3 = readonly [number, number, number];

const FOCAL = 1.22;
const NEAR = 0.05;
const FAR = 90;

const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 =>
  [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const scale = (a: Vec3, s: number): Vec3 => [a[0] * s, a[1] * s, a[2] * s];
const normalize = (a: Vec3): Vec3 => scale(a, 1 / Math.hypot(...a));

export interface Camera {
  readonly eye: Vec3;
  /** Column-major. */
  readonly viewProjection: readonly number[];
  /** Ray through a pixel = rayZ + ndc.x * rayX + ndc.y * rayY. */
  readonly rayX: Vec3;
  readonly rayY: Vec3;
  readonly rayZ: Vec3;
  /** Screen pixels covered by one unit at distance 1. */
  readonly pixelsPerUnit: number;
}

/** A slow orbit just inside the structure, nudged by the pointer. */
export function orbitCamera(t: number, pointer: readonly number[], width: number, height: number): Camera {
  const aspect = width / height;
  const angle = t * 0.065 + pointer[0] * 0.45;
  const distance = 6 + Math.sin(t * 0.03) * 0.6;
  const eye: Vec3 = [
    Math.cos(angle) * distance,
    Math.sin(t * 0.045) * 0.55 + pointer[1] * 0.7 + 0.8,
    Math.sin(angle) * distance,
  ];
  const target: Vec3 = [Math.sin(t * 0.02) * 0.5, 0.15 * Math.sin(t * 0.05), Math.cos(t * 0.018) * 0.35];
  const forward = normalize([target[0] - eye[0], target[1] - eye[1], target[2] - eye[2]]);
  const right = normalize(cross(forward, [0, 1, 0]));
  const up = cross(right, forward);

  const rows = [
    [...scale(right, FOCAL / aspect), 0],
    [...scale(up, FOCAL), 0],
    [...scale(forward, (FAR + NEAR) / (FAR - NEAR)), (-2 * FAR * NEAR) / (FAR - NEAR)],
    [...forward, 0],
  ].map(([x, y, z, w]) => [x, y, z, w - dot([x, y, z], eye)]);

  return {
    eye,
    viewProjection: [0, 1, 2, 3].flatMap(col => rows.map(row => row[col])),
    rayX: scale(right, aspect),
    rayY: up,
    rayZ: scale(forward, FOCAL),
    pixelsPerUnit: height * 0.5 * FOCAL,
  };
}

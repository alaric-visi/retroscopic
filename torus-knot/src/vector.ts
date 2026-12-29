export type Vec3 = readonly [number, number, number];

export const TAU = Math.PI * 2;

export const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const minus = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const scaled = (v: Vec3, by: number): Vec3 => [v[0] * by, v[1] * by, v[2] * by];
export const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: Vec3, b: Vec3): Vec3 =>
  [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const between = (a: Vec3, b: Vec3, part: number): Vec3 => add(scaled(a, 1 - part), scaled(b, part));
export const normalized = (v: Vec3): Vec3 => scaled(v, 1 / (Math.hypot(...v) || 1));

/** Three directions at right angles. */
export type Axes = readonly [Vec3, Vec3, Vec3];

/** How much of each axis, added up. */
export const along = ([a, b, c]: Axes, [x, y, z]: Vec3): Vec3 => add(add(scaled(a, x), scaled(b, y)), scaled(c, z));

/** Turned about z, then y, then x: the order the original's library used. */
export function turned([x, y, z]: Vec3): Axes {
  const [cx, cy, cz] = [Math.cos(x), Math.cos(y), Math.cos(z)];
  const [sx, sy, sz] = [Math.sin(x), Math.sin(y), Math.sin(z)];
  return [
    [cy * cz, cx * sz + sx * sy * cz, sx * sz - cx * sy * cz],
    [-cy * sz, cx * cz - sx * sy * sz, sx * cz + cx * sy * sz],
    [sy, -sx * cy, cx * cy],
  ];
}

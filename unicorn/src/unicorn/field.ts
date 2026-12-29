import { clamp, mix, type Vec3 } from '../shared';

/**
 * Solid shapes described by distance: negative inside, zero on the surface, positive outside.
 * Blending the distances of many shapes gives one smooth body.
 */
export interface Shape {
  readonly bone: number;
  /** Which way the fur lies. */
  readonly flow: Vec3;
  /** How far, in metres, the shape melts into its neighbours. */
  readonly blend: number;
  readonly distance: (x: number, y: number, z: number) => number;
}

type Distance = Shape['distance'];

/** A rod whose radius changes from one end to the other. */
export function rod(a: Vec3, b: Vec3, radiusA: number, radiusB: number): Distance {
  const [ax, ay, az] = a, dx = b[0] - ax, dy = b[1] - ay, dz = b[2] - az;
  const inverse = 1 / (dx * dx + dy * dy + dz * dz);
  return (x, y, z) => {
    const px = x - ax, py = y - ay, pz = z - az;
    const t = clamp((px * dx + py * dy + pz * dz) * inverse, 0, 1);
    const qx = px - dx * t, qy = py - dy * t, qz = pz - dz * t;
    return Math.sqrt(qx * qx + qy * qy + qz * qz) - radiusA - (radiusB - radiusA) * t;
  };
}

/** Distance to an ellipsoid, given the offset already divided by its radii. */
function ellipsoidDistance(x: number, y: number, z: number, rx: number, ry: number, rz: number): number {
  const a = x / rx, b = y / ry, c = z / rz;
  const scaled = Math.sqrt(a * a + b * b + c * c);
  const p = a / rx, q = b / ry, r = c / rz;
  const gradient = Math.sqrt(p * p + q * q + r * r);
  return gradient < 1e-6 ? -Math.min(rx, ry, rz) : (scaled * (scaled - 1)) / gradient;
}

/** An egg, tipped nose-down by `pitch` radians. */
export function egg(centre: Vec3, radii: Vec3, pitch = 0): Distance {
  const [cx, cy, cz] = centre, [rx, ry, rz] = radii, c = Math.cos(pitch), s = Math.sin(pitch);
  return (x, y, z) => {
    const py = y - cy, pz = z - cz;
    return ellipsoidDistance(x - cx, py * c + pz * s, pz * c - py * s, rx, ry, rz);
  };
}

/** One slice of a trunk, neck or head: where its centre is, and how far it reaches each way. */
export interface Slice {
  readonly y: number;
  readonly z: number;
  readonly halfWidth: number;
  readonly up: number;
  readonly down: number;
}

const SMOOTHING = 4; // points added between slices

function catmull(a: number, b: number, c: number, d: number, t: number): number {
  return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
}

function smoothSlices(slices: readonly Slice[]): Slice[] {
  const at = (i: number): Slice => slices[clamp(i, 0, slices.length - 1)];
  const out: Slice[] = [];
  for (let i = 0; i < slices.length - 1; i++) {
    for (let j = 0; j < SMOOTHING; j++) {
      const along = (key: keyof Slice): number => catmull(at(i - 1)[key], at(i)[key], at(i + 1)[key], at(i + 2)[key], j / SMOOTHING);
      out.push({ y: along('y'), z: along('z'), halfWidth: along('halfWidth'), up: along('up'), down: along('down') });
    }
  }
  return [...out, at(slices.length - 1)];
}

/** A body swept through slices whose centres lie on the animal's midline. */
export function sweep(rough: readonly Slice[]): Distance {
  const slices = smoothSlices(rough), ys = Float64Array.from(slices, s => s.y), zs = Float64Array.from(slices, s => s.z);
  return (x, y, z) => {
    let nearest = Infinity, index = 0, along = 0;
    for (let i = 0; i < ys.length - 1; i++) {
      const dy = ys[i + 1] - ys[i], dz = zs[i + 1] - zs[i], py = y - ys[i], pz = z - zs[i];
      const t = Math.min(1, Math.max(0, (py * dy + pz * dz) / (dy * dy + dz * dz)));
      const qy = py - dy * t, qz = pz - dz * t, d = qy * qy + qz * qz;
      if (d < nearest) { nearest = d; index = i; along = t; }
    }
    const a = slices[index], b = slices[index + 1];
    const dy = b.y - a.y, dz = b.z - a.z, length = Math.hypot(dy, dz), ty = dy / length, tz = dz / length;
    const qy = y - mix(a.y, b.y, along), qz = z - mix(a.z, b.z, along);
    const upward = qy * tz - qz * ty, forward = qy * ty + qz * tz;
    const halfWidth = mix(a.halfWidth, b.halfWidth, along);
    const reach = upward > 0 ? mix(a.up, b.up, along) : mix(a.down, b.down, along);
    return ellipsoidDistance(x, upward, forward, halfWidth, reach, Math.min(halfWidth, reach));
  };
}

function blendMin(a: number, b: number, k: number): number {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}

/** Shapes melted together, with others cut away. Described for x > 0 and mirrored. */
export class Body {
  constructor(readonly solids: readonly Shape[], readonly cuts: readonly Shape[]) {}

  distance(x: number, y: number, z: number): number {
    const across = Math.abs(x);
    let d = 1e3;
    for (const shape of this.solids) d = blendMin(d, shape.distance(across, y, z), shape.blend);
    for (const cut of this.cuts) d = -blendMin(-d, cut.distance(across, y, z), cut.blend);
    return d;
  }

  /** Only the shapes that can matter within `reach` of a point, which makes sampling many times faster. */
  near(x: number, y: number, z: number, reach: number): Body {
    const surface = Math.max(this.distance(x, y, z), 0);
    const matters = (shape: Shape): boolean => shape.distance(Math.abs(x), y, z) < surface + 2.6 * reach + shape.blend;
    return new Body(this.solids.filter(matters), this.cuts.filter(matters));
  }
}

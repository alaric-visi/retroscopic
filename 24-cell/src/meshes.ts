/**
 * Builds the detailed parts. Every part is a tube-like surface wrapped around a
 * link (a → b), so one vertex layout and one shader can draw them all.
 *
 * A point sits at `t` along the link plus `axial` past it. Distances other than
 * `t` are in strut radii, so collars keep their size when a strut stretches in 4D.
 */
export const MATERIAL = { core: 0, strand: 1, slit: 2, collar: 3, filament: 4 } as const;
type Material = (typeof MATERIAL)[keyof typeof MATERIAL];

export interface Mesh {
  readonly vertices: Float32Array;
  readonly indices: Uint16Array;
}

/** Floats per vertex attribute: (t, axial, x, y), (normal axial, x, y), (material, angle). */
export const PART_LAYOUT = [4, 3, 2] as const;
/** Faces only need their two barycentric corners. */
export const FACE_LAYOUT = [2] as const;
const FLOATS_PER_VERTEX = 9;

interface Ring {
  readonly t: number;
  readonly axial: number;
  readonly radius: number;
  readonly normalAxial: number;
  readonly normalRadial: number;
  /** Centre of the ring relative to the link's axis. */
  readonly cx?: number;
  readonly cy?: number;
}

/** A strip of rings, skinned with quads. */
interface Tube {
  readonly rings: readonly Ring[];
  readonly sides: number;
  readonly material: Material;
}

const TAU = Math.PI * 2;
const range = (n: number): number[] => Array.from({ length: n }, (_, i) => i);

function buildMesh(tubes: readonly Tube[]): Mesh {
  const vertices: number[] = [];
  const indices: number[] = [];
  for (const { rings, sides, material } of tubes) {
    const base = vertices.length / FLOATS_PER_VERTEX;
    for (const { t, axial, radius, normalAxial, normalRadial, cx = 0, cy = 0 } of rings) {
      for (let s = 0; s <= sides; s++) {
        const cos = Math.cos((s / sides) * TAU), sin = Math.sin((s / sides) * TAU);
        vertices.push(t, axial, cx + radius * cos, cy + radius * sin);
        vertices.push(normalAxial, normalRadial * cos, normalRadial * sin);
        vertices.push(material, s / sides);
      }
    }
    for (let r = 0; r < rings.length - 1; r++) {
      for (let s = 0; s < sides; s++) {
        const i = base + r * (sides + 1) + s, next = i + sides + 1;
        indices.push(i, i + 1, next, next, i + 1, next + 1);
      }
    }
  }
  if (vertices.length / FLOATS_PER_VERTEX > 0xffff) throw new Error('Mesh too large for 16-bit indices');
  return { vertices: new Float32Array(vertices), indices: new Uint16Array(indices) };
}

type ProfilePoint = readonly [axial: number, radius: number, material?: Material];

/** Turned (lathe-cut) part with crisp edges. A point's material applies to the segment that follows it. */
function turned(t: number, profile: readonly ProfilePoint[], sides: number): Tube[] {
  return profile.slice(0, -1).map(([axial, radius, material = MATERIAL.collar], i) => {
    const [nextAxial, nextRadius] = profile[i + 1];
    const length = Math.hypot(nextAxial - axial, nextRadius - radius);
    const normal = {
      normalAxial: (radius - nextRadius) / length,
      normalRadial: (nextAxial - axial) / length,
    };
    return { rings: [{ t, axial, radius, ...normal }, { t, axial: nextAxial, radius: nextRadius, ...normal }], sides, material };
  });
}

/** Mirrors a profile so the same collar can be fitted to the far end of a strut. */
const mirrored = (profile: readonly ProfilePoint[]): ProfilePoint[] =>
  profile.map(([axial, radius], i): ProfilePoint => [-axial, radius, profile[i - 1]?.[2]]).reverse();

function torus(radius: number, thickness: number, segments: number, sides: number, material: Material): Tube {
  const rings = range(segments + 1).map(i => {
    const angle = -(i / segments) * TAU;
    return {
      t: 0, axial: -Math.sin(angle) * thickness, radius: radius + Math.cos(angle) * thickness,
      normalAxial: -Math.sin(angle), normalRadial: Math.cos(angle),
    };
  });
  return { rings, sides, material };
}

function sphere(radius: number, segments: number, sides: number, material: Material): Tube {
  const rings = range(segments + 1).map(i => {
    const angle = (i / segments - 0.5) * Math.PI;
    return {
      t: 0, axial: Math.sin(angle) * radius, radius: Math.cos(angle) * radius,
      normalAxial: Math.sin(angle), normalRadial: Math.cos(angle),
    };
  });
  return { rings, sides, material };
}

/** Straight or helical tube running the length of a link, inset at both ends. */
function runner(opts: {
  radius: number; inset: number; segments: number; sides: number; material: Material;
  helix?: { radius: number; turns: number; phase: number };
}): Tube {
  const { radius, inset, segments, sides, material, helix } = opts;
  const rings = range(segments + 1).map(i => {
    const t = i / segments;
    const angle = helix ? (helix.phase + helix.turns * t) * TAU : 0;
    return {
      t, axial: inset * (1 - 2 * t), radius, normalAxial: 0, normalRadial: 1,
      cx: helix ? Math.cos(angle) * helix.radius : 0,
      cy: helix ? Math.sin(angle) * helix.radius : 0,
    };
  });
  return { rings, sides, material };
}

const END_COLLAR: readonly ProfilePoint[] = [
  [1.2, 1.2], [2.7, 1.2], [2.7, 1.5], [3.4, 1.5], [3.4, 1.05, MATERIAL.slit], [3.7, 1.05],
  [3.7, 1.5], [4.3, 1.5], [4.6, 1.2], [6.2, 1.05], [7.4, 0.55],
];
const COUPLING: readonly ProfilePoint[] = [
  [-2.6, 0.55], [-1.9, 1.1], [-0.4, 1.1], [-0.4, 0.92, MATERIAL.slit], [0.4, 0.92], [0.4, 1.1], [1.9, 1.1], [2.6, 0.55],
];
const CLAMP: readonly ProfilePoint[] = [[-0.55, 0.5], [-0.55, 1.0], [0.55, 1.0], [0.55, 0.5]];

export const strutMesh = (): Mesh => buildMesh([
  runner({ radius: 0.55, inset: 1, segments: 24, sides: 14, material: MATERIAL.core }),
  ...range(3).map(i => runner({
    radius: 0.17, inset: 6.4, segments: 72, sides: 5, material: MATERIAL.strand,
    helix: { radius: 0.7, turns: 7, phase: i / 3 },
  })),
  ...turned(0, END_COLLAR, 20),
  ...turned(1, mirrored(END_COLLAR), 20),
  ...turned(0.5, COUPLING, 20),
  ...[0.27, 0.73].flatMap(t => turned(t, CLAMP, 18)),
]);

export const hubMesh = (): Mesh => buildMesh([
  sphere(2.0, 14, 24, MATERIAL.collar),
  ...turned(0, [[-0.35, 1.9], [-0.35, 2.3], [-0.12, 2.3], [-0.12, 2.12, MATERIAL.slit], [0.12, 2.12], [0.12, 2.3], [0.35, 2.3], [0.35, 1.9]], 32),
  torus(3.3, 0.13, 8, 56, MATERIAL.collar),
  torus(3.62, 0.05, 6, 56, MATERIAL.slit),
]);

export const filamentMesh = (): Mesh => buildMesh([
  runner({ radius: 0.075, inset: 0, segments: 32, sides: 6, material: MATERIAL.filament }),
]);

export const nodeMesh = (): Mesh => buildMesh([
  sphere(0.30, 8, 12, MATERIAL.slit),
  torus(0.75, 0.045, 6, 32, MATERIAL.filament),
]);

const FACE_SUBDIVISIONS = 12;

/** A unit triangle cut into small ones, so faces can bend with the struts around them. */
export function faceMesh(): Mesh {
  const n = FACE_SUBDIVISIONS;
  const corners: number[] = [];
  const indices: number[] = [];
  let index = 0;
  for (let row = 0; row <= n; row++) {
    const columns = n - row; // quads in this row; the next row is one vertex shorter
    for (let col = 0; col <= columns; col++, index++) {
      corners.push(col / n, row / n);
      const above = index + columns + 1;
      if (col < columns) indices.push(index, index + 1, above);
      if (col < columns - 1) indices.push(index + 1, above + 1, above);
    }
  }
  return { vertices: new Float32Array(corners), indices: new Uint16Array(indices) };
}

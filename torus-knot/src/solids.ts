import { carve, type Plane } from './convex';
import { Builder, MIDDLE, type Model } from './mesh';
import { COUNTS, PARTS } from './shared';
import { add, cross, dot, minus, normalized, scaled, type Axes, type Vec3 } from './vector';

const GOLDEN = (1 + Math.sqrt(5)) / 2;

/** The 12 corners of an icosahedron, one unit out. */
const ICOSAHEDRON = [-1, 1].flatMap(a => [-GOLDEN, GOLDEN].flatMap((b): Vec3[] => [[0, a, b], [a, b, 0], [b, 0, a]])).map(normalized);

// ---- spheres: shells of plates ------------------------------------------------------

const CUTS = 5; // along each edge of the icosahedron, as in the original
const PLATE_GAP = 0.012;
const PLATE_DEPTH = 0.1;
const PLATE_BEVEL = 0.03;

/** The corners of an icosahedron with its faces cut finely and blown out to a ball. */
function geodesicPoints(): Vec3[] {
  const edge = Math.hypot(...minus(ICOSAHEDRON[0], nearest(ICOSAHEDRON, ICOSAHEDRON[0])[0]));
  const touching = (a: Vec3, b: Vec3): boolean => Math.abs(Math.hypot(...minus(a, b)) - edge) < 0.01;
  const found = new Map<string, Vec3>();
  ICOSAHEDRON.forEach((a, i) => ICOSAHEDRON.slice(i + 1).forEach((b, j) => ICOSAHEDRON.slice(i + j + 2).forEach(c => {
    if (!touching(a, b) || !touching(b, c) || !touching(a, c)) return;
    for (let m = 0; m <= CUTS; m++) {
      for (let n = 0; n <= CUTS - m; n++) {
        const point = normalized(add(add(scaled(a, m), scaled(b, n)), scaled(c, CUTS - m - n)));
        found.set(point.map(x => Math.round(x * 1000) + 0).join(), point);
      }
    }
  })));
  return [...found.values()];
}

/** The other points, nearest first. */
const nearest = (points: readonly Vec3[], from: Vec3): Vec3[] =>
  points.filter(point => point !== from).sort((a, b) => Math.hypot(...minus(a, from)) - Math.hypot(...minus(b, from)));

export function buildShell(radius: number): Model {
  const builder = new Builder();
  const points = geodesicPoints();
  for (const middle of points) {
    // Twelve plates have five sides, and the rest six.
    const close = nearest(points, middle).slice(0, 6);
    const reach = Math.hypot(...minus(close[4], middle));
    const sides = close.filter(point => Math.hypot(...minus(point, middle)) < reach * 1.35);
    const axes = axesAbout(middle);
    const planes: Plane[] = [{ normal: [0, 0, 1], reach: 0 }, { normal: [0, 0, -1], reach: PLATE_DEPTH }];
    for (const side of sides) {
      const toward = minus(side, middle);
      const flat = normalized([dot(toward, axes[0]), dot(toward, axes[1]), 0]);
      const half = Math.hypot(...toward) / 2 - PLATE_GAP;
      planes.push({ normal: flat, reach: half });
      const slant = normalized(add(flat, [0, 0, 1.2]));
      planes.push({ normal: slant, reach: slant[0] * flat[0] * (half - PLATE_BEVEL) + slant[1] * flat[1] * (half - PLATE_BEVEL) });
    }
    const faces = carve(planes).map(({ normal, corners }) => ({ normal, corners: corners.map(corner => scaled(corner, radius)) }));
    builder.solid(faces, { at: scaled(middle, radius), axes, length: 0 }, PARTS.PLATE);
    builder.ball({ at: scaled(middle, radius), axes, length: 0 }, 0.02 * radius, PARTS.STEEL, 6);
  }
  return builder.build();
}

/** Axes whose last points the given way. */
function axesAbout(way: Vec3): Axes {
  const side = normalized(cross(Math.abs(way[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], way));
  return [side, cross(way, side), way];
}

export function buildShellCore(radius: number): Model {
  return new Builder().ball(MIDDLE, radius, PARTS.CORE, 24).build();
}

// ---- gems -------------------------------------------------------------------------------

/** Pairs of opposite faces, each as a direction and how far out it is. */
export type Cut = readonly (readonly [...Vec3, number])[];

/** One of each pair of opposite directions. */
const halved = (directions: readonly Vec3[]): Vec3[] =>
  directions.filter(([x, y, z]) => (Math.abs(x) > 1e-6 ? x : Math.abs(y) > 1e-6 ? y : z) > 0);

const signs = [-1, 1];
const cubeCorners = signs.flatMap(x => signs.flatMap(y => signs.map(z => normalized([x, y, z]))));
const cubeFaces: Vec3[] = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
const cubeEdges = signs.flatMap((a): Vec3[] => [[1, a, 0], [0, 1, a], [1, 0, a]]).map(normalized);
/** The 20 corners of a dodecahedron. */
const dodecahedron: Vec3[] = [
  ...cubeCorners,
  ...signs.flatMap(a => signs.flatMap((b): Vec3[] =>
    [[0, a / GOLDEN, b * GOLDEN], [a / GOLDEN, b * GOLDEN, 0], [b * GOLDEN, 0, a / GOLDEN]])).map(normalized),
];

const cut = (faces: readonly Vec3[], reach: number): Cut => halved(faces).map(normal => [...normal, reach] as const);

/** An octahedron with its corners cut off and its edges bevelled. */
export const octahedronCut = (radius: number): Cut =>
  [...cut(cubeCorners, radius * 0.6), ...cut(cubeFaces, radius * 0.86), ...cut(cubeEdges, radius * 0.69)];
/** A dodecahedron with its corners cut off. */
export const dodecahedronCut = (radius: number): Cut =>
  [...cut(ICOSAHEDRON, radius * 0.83), ...cut(dodecahedron, radius * 0.94)];

export function buildGem(slabs: Cut): Model {
  if (slabs.length > COUNTS.SLABS) throw new Error('Too many faces for gem.frag.glsl');
  const planes = slabs.flatMap(([x, y, z, reach]): Plane[] => [{ normal: [x, y, z], reach }, { normal: [-x, -y, -z], reach }]);
  return new Builder().solid(carve(planes), MIDDLE, PARTS.GEM).build();
}

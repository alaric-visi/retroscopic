import { BufferGeometry, Float32BufferAttribute, Vector2, Vector3 } from 'three';
import { CORNERS, FACES } from './solid';

const SHARDS_PER_UNIT_AREA = 17;
const EDGE_MARGIN = 0.014;    // room for the girders
const HALF_CRACK = 0.0045;
const BEVEL_WIDTH = 0.011;
const BEVEL_DROP = 0.008;
const THICKNESS = 0.055;
const MEMBRANE_DEPTH = 0.05;
const PLATING_REPEAT = 0.5;   // plating tiles per unit: one tile covers two units

export type Random = () => number;

/** A face laid flat. `u` and `v` are also the directions of the plating texture. */
interface Plane {
  readonly origin: Vector3;
  readonly u: Vector3;
  readonly v: Vector3;
  readonly normal: Vector3;
  readonly uvOffset: Vector2;
  readonly triangle: readonly Vector2[];
}

type Polygon = readonly Vector2[];

function layFlat(corners: readonly Vector3[], random: Random): Plane {
  const [a, b, c] = corners;
  const ab = b.clone().sub(a).normalize();
  const normal = ab.clone().cross(c.clone().sub(a)).normalize();
  const u = ab.applyAxisAngle(normal, random() * Math.PI * 2);
  const v = normal.clone().cross(u);
  const flatten = (p: Vector3): Vector2 => {
    const d = p.clone().sub(a);
    return new Vector2(d.dot(u), d.dot(v));
  };
  return { origin: a, u, v, normal, uvOffset: new Vector2(random(), random()), triangle: corners.map(flatten) };
}

/** Keeps the part of a convex polygon where p · direction <= limit. */
function clip(polygon: Polygon, direction: Vector2, limit: number): Vector2[] {
  return polygon.flatMap((p, i) => {
    const q = polygon[(i + 1) % polygon.length];
    const dp = p.dot(direction) - limit, dq = q.dot(direction) - limit;
    const kept = dp <= 0 ? [p] : [];
    return dp * dq < 0 ? [...kept, p.clone().lerp(q, dp / (dp - dq))] : kept;
  });
}

/** Unit normal pointing out of side `i` of an anticlockwise polygon. */
function outward(polygon: Polygon, i: number): Vector2 {
  const side = polygon[(i + 1) % polygon.length].clone().sub(polygon[i]).normalize();
  return new Vector2(side.y, -side.x);
}

function inset(polygon: Polygon, distance: number): Vector2[] {
  return polygon.reduce<Vector2[]>((result, corner, i) => {
    const direction = outward(polygon, i);
    return clip(result, direction, corner.dot(direction) - distance);
  }, [...polygon]);
}

const area = (polygon: Polygon): number =>
  polygon.reduce((sum, p, i) => sum + p.cross(polygon[(i + 1) % polygon.length]), 0) / 2;

const centroid = (polygon: Polygon): Vector2 =>
  polygon.reduce((sum, p) => sum.add(p), new Vector2()).divideScalar(polygon.length);

/** Shatters a triangle around a point of impact: small splinters near it, large plates far away. */
function shatter(triangle: Polygon, random: Random): Vector2[][] {
  const [a, b, c] = triangle;
  const [wa, wb, wc] = [0, 0, 0].map(() => 0.2 + random());
  const impact = a.clone().multiplyScalar(wa).addScaledVector(b, wb).addScaledVector(c, wc).divideScalar(wa + wb + wc);
  const reach = Math.max(...triangle.map(p => p.distanceTo(impact)));
  const inside = (p: Vector2): boolean => triangle.every((corner, i) => p.clone().sub(corner).dot(outward(triangle, i)) < 0);

  const seeds: Vector2[] = [];
  const wanted = Math.max(8, Math.round(area(triangle) * SHARDS_PER_UNIT_AREA));
  while (seeds.length < wanted) {
    const angle = random() * Math.PI * 2, distance = reach * random() ** 0.8;
    const seed = new Vector2(Math.cos(angle), Math.sin(angle)).multiplyScalar(distance).add(impact);
    if (inside(seed)) seeds.push(seed);
  }

  const bounds = inset(triangle, EDGE_MARGIN);
  return seeds
    .map(seed => seeds.reduce<Vector2[]>((cell, other) => {
      if (other === seed || cell.length === 0) return cell;
      const direction = other.clone().sub(seed).normalize();
      return clip(cell, direction, other.clone().add(seed).multiplyScalar(0.5).dot(direction) - HALF_CRACK);
    }, bounds))
    .filter(cell => cell.length >= 3 && area(cell) > 4e-4);
}

/** Back into space: a point on the plane, sunk by `depth`. */
const raise = ({ origin, u, v, normal }: Plane, p: Vector2, depth: number): Vector3 =>
  origin.clone().addScaledVector(u, p.x).addScaledVector(v, p.y).addScaledVector(normal, -depth);

/** Collects the vertices of every shard. See shaders/shard.vert.glsl for what each attribute means. */
class ShardMesh {
  private readonly position: number[] = [];
  private readonly normal: number[] = [];
  private readonly faceNormal: number[] = [];
  private readonly tangent: number[] = [];
  private readonly shard: number[] = [];
  private readonly surface: number[] = [];

  /** Adds one shard: a flat top, a bevelled rim and broken sides. There is no underside. */
  add(plane: Plane, outline: Polygon, seed: number): void {
    const middle = centroid(outline);
    const inradius = Math.min(...outline.map((p, i) => p.clone().sub(middle).dot(outward(outline, i))));
    const shrink = Math.min(0.5, BEVEL_WIDTH / inradius);
    const top = outline.map(p => p.clone().lerp(middle, shrink));
    const shard = [...raise(plane, middle, 0).toArray(), seed];

    const vertex = (p: Vector2, depth: number, normal: Vector3, fromCrack = 0): void => {
      this.position.push(...raise(plane, p, depth).toArray());
      this.normal.push(...normal.toArray());
      this.faceNormal.push(...plane.normal.toArray());
      this.tangent.push(...plane.u.toArray());
      this.shard.push(...shard);
      this.surface.push(p.x * PLATING_REPEAT + plane.uvOffset.x, p.y * PLATING_REPEAT + plane.uvOffset.y, depth / THICKNESS, fromCrack);
    };
    /** A strip between two parallel sides, the lower one first. */
    const strip = (low: Polygon, lowDepth: number, high: Polygon, highDepth: number, i: number, normal: Vector3): void => {
      const j = (i + 1) % outline.length;
      vertex(low[i], lowDepth, normal); vertex(low[j], lowDepth, normal); vertex(high[j], highDepth, normal);
      vertex(low[i], lowDepth, normal); vertex(high[j], highDepth, normal); vertex(high[i], highDepth, normal);
    };

    outline.forEach((_, i) => {
      const flat = outward(outline, i);
      const side = plane.u.clone().multiplyScalar(flat.x).addScaledVector(plane.v, flat.y);
      const slope = side.clone().multiplyScalar(BEVEL_DROP).addScaledVector(plane.normal, BEVEL_WIDTH).normalize();
      vertex(top[i], 0, plane.normal); vertex(top[(i + 1) % top.length], 0, plane.normal); vertex(middle, 0, plane.normal, inradius);
      strip(outline, BEVEL_DROP, top, 0, i, slope);
      strip(outline, THICKNESS, outline, BEVEL_DROP, i, side);
    });
  }

  build(): BufferGeometry {
    return new BufferGeometry()
      .setAttribute('position', new Float32BufferAttribute(this.position, 3))
      .setAttribute('normal', new Float32BufferAttribute(this.normal, 3))
      .setAttribute('aFaceNormal', new Float32BufferAttribute(this.faceNormal, 3))
      .setAttribute('aTangent', new Float32BufferAttribute(this.tangent, 3))
      .setAttribute('aShard', new Float32BufferAttribute(this.shard, 4))
      .setAttribute('aSurface', new Float32BufferAttribute(this.surface, 4));
  }
}

/** All the plates as one mesh, so the whole break is a single draw call. */
export function shardGeometry(random: Random): BufferGeometry {
  const mesh = new ShardMesh();
  for (const face of FACES) {
    const plane = layFlat(face.map(i => CORNERS[i]), random);
    for (const outline of shatter(plane.triangle, random)) mesh.add(plane, outline, random());
  }
  return mesh.build();
}

/** One plain triangle under each plate: the hot layer seen through the cracks. */
export function membraneGeometry(random: Random): BufferGeometry {
  const position: number[] = [], normal: number[] = [], uv: number[] = [], fromSides: number[] = [];
  for (const face of FACES) {
    const plane = layFlat(face.map(i => CORNERS[i]), random), { triangle } = plane;
    triangle.forEach((p, i) => {
      position.push(...raise(plane, p, MEMBRANE_DEPTH).toArray());
      normal.push(...plane.normal.toArray());
      uv.push(p.x, p.y);
      // Distance to each side. Zero on two of them at a corner, so it interpolates exactly.
      const height = (2 * area(triangle)) / triangle[(i + 1) % 3].distanceTo(triangle[(i + 2) % 3]);
      fromSides.push(...[0, 1, 2].map(side => (side === i ? height : 0)));
    });
  }
  return new BufferGeometry()
    .setAttribute('position', new Float32BufferAttribute(position, 3))
    .setAttribute('normal', new Float32BufferAttribute(normal, 3))
    .setAttribute('uv', new Float32BufferAttribute(uv, 2))
    .setAttribute('aFromSides', new Float32BufferAttribute(fromSides, 3));
}

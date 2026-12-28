import { BufferGeometry, Float32BufferAttribute, IcosahedronGeometry, MathUtils, Vector3 } from 'three';
import { anyDirection } from './random';

/** Sizes are fractions of the cell's reach. */
const BODY_RADIUS = 0.17;
const STEMS = 7;
const SPLITS = 2;              // each stem forks this many times
const LENGTHS = [0.36, 0.33, 0.30] as const;
const SPINES_PER_BRANCH = 7;
const PATH_POINTS = 7;

interface Detail {
  readonly bodyDetail: number;
  readonly steps: number;      // lengths of tube per branch
  readonly sides: number;
  readonly forks: number;
  readonly spines: boolean;
}

const DETAILS: readonly Detail[] = [
  { bodyDetail: 9, steps: 6, sides: 6, forks: 2, spines: true },
  { bodyDetail: 4, steps: 3, sides: 3, forks: 2, spines: false },
  { bodyDetail: 2, steps: 2, sides: 3, forks: 1, spines: false },
];

/** A point on the centre line of a tube. `along` is how far a signal has run from the body, 0 to 1. */
interface Station { readonly at: Vector3; readonly radius: number; readonly along: number }
interface Branch { readonly path: readonly Station[]; readonly fork: number }
interface Skeleton { readonly stems: readonly Vector3[]; readonly branches: readonly Branch[]; readonly spines: readonly Station[][] }

/** One randomly grown cell as [near, middle, far]. All three share a skeleton, so swapping them is hard to spot. */
export function growNeuron(): BufferGeometry[] {
  const skeleton = growSkeleton();
  return DETAILS.map(detail => {
    const mesh = new TubeMesh();
    mesh.addBody(skeleton.stems, detail.bodyDetail);
    for (const { path, fork } of skeleton.branches) if (fork <= detail.forks) mesh.addTube(resample(path, detail.steps), detail.sides);
    if (detail.spines) for (const spine of skeleton.spines) mesh.addKnob(spine, 4);
    return mesh.build();
  });
}

function growSkeleton(): Skeleton {
  const stems = Array.from({ length: STEMS }, (_, i) =>
    new Vector3().setFromSphericalCoords(1, Math.acos(1 - (i + 0.5) / STEMS * 2), i * 2.4).add(anyDirection().multiplyScalar(0.3)).normalize());
  const branches = stems.flatMap(stem => growBranch(stem.clone().multiplyScalar(BODY_RADIUS * 0.6), stem, 0, 0));
  return { stems, branches, spines: branches.flatMap(growSpines) };
}

function growBranch(from: Vector3, heading: Vector3, startAlong: number, fork: number): Branch[] {
  const length = LENGTHS[fork] * MathUtils.randFloat(0.75, 1.15), endAlong = startAlong + 1 / (SPLITS + 1);
  const at = from.clone(), direction = heading.clone();
  const path = Array.from({ length: PATH_POINTS }, (_, i): Station => {
    if (i > 0) {
      direction.add(anyDirection().multiplyScalar(0.28)).normalize();
      at.addScaledVector(direction, length / (PATH_POINTS - 1));
    }
    const along = MathUtils.lerp(startAlong, endAlong, i / (PATH_POINTS - 1));
    return { at: at.clone(), radius: branchRadius(along), along };
  });
  const branch: Branch = { path, fork };
  if (fork === SPLITS) return [branch];
  const apart = new Vector3().crossVectors(direction, anyDirection()).normalize().multiplyScalar(MathUtils.randFloat(0.45, 0.75));
  const children = [1, -1].flatMap(side => growBranch(at, direction.clone().addScaledVector(apart, side).normalize(), endAlong, fork + 1));
  return [branch, ...children];
}

/** Thick where it leaves the body, a thread at the tip. */
const branchRadius = (along: number): number =>
  0.004 + 0.020 * (1 - along) ** 1.4 + 0.045 * Math.exp(-along * 11);

/** Little stalks with a knob on the end, where other cells would attach. */
function growSpines({ path, fork }: Branch): Station[][] {
  if (fork === 0) return [];
  return Array.from({ length: SPINES_PER_BRANCH }, () => {
    const i = MathUtils.randInt(0, path.length - 2), root = path[i], next = path[i + 1], mix = Math.random();
    const at = root.at.clone().lerp(next.at, mix), along = MathUtils.lerp(root.along, next.along, mix);
    const out = new Vector3().crossVectors(next.at.clone().sub(root.at), anyDirection()).normalize();
    const length = MathUtils.randFloat(0.018, 0.034);
    return [[0, 0.0045], [0.55, 0.0022], [0.82, 0.0068], [1, 0.0010]].map(([height, radius]) =>
      ({ at: at.clone().addScaledVector(out, height * length), radius, along }));
  });
}

function resample(path: readonly Station[], steps: number): Station[] {
  return Array.from({ length: steps + 1 }, (_, i) => path[Math.round(i / steps * (path.length - 1))]);
}

/**
 * Tubes keep their centre line and radius apart, so the shader can swell them, or stop
 * them from getting thinner than a pixel. `aPart` is radius, along, and 1 on the body.
 */
class TubeMesh {
  private readonly centres: number[] = [];
  private readonly normals: number[] = [];
  private readonly parts: number[] = [];
  private readonly indices: number[] = [];

  addTube(path: readonly Station[], sides: number): void {
    this.addRings(path, sides, ({ at, radius, along }, out) => this.addVertex(at, out, radius, along, 0));
  }

  /** A small solid tube whose surface leans with its shape. It may get thinner than a pixel: it is only drawn close up. */
  addKnob(path: readonly Station[], sides: number): void {
    this.addRings(path, sides, ({ at, radius, along }, out, heading, slope) =>
      this.addVertex(at.clone().addScaledVector(out, radius), out.clone().addScaledVector(heading, -slope).normalize(), 0, along, 0));
  }

  private addRings(path: readonly Station[], sides: number, place: (station: Station, out: Vector3, heading: Vector3, slope: number) => void): void {
    const first = this.vertexCount;
    const heading = new Vector3(), across = anyDirection(), up = new Vector3(), normal = new Vector3();
    path.forEach((station, ring) => {
      const before = path[Math.max(ring - 1, 0)], after = path[Math.min(ring + 1, path.length - 1)];
      heading.subVectors(after.at, before.at);
      const slope = (after.radius - before.radius) / heading.length();
      heading.normalize();
      across.addScaledVector(heading, -across.dot(heading)).normalize(); // carried from ring to ring, so the tube does not twist
      up.crossVectors(heading, across);
      for (let side = 0; side < sides; side++) {
        const angle = side / sides * Math.PI * 2;
        normal.copy(across).multiplyScalar(Math.cos(angle)).addScaledVector(up, Math.sin(angle));
        place(station, normal, heading, slope);
      }
    });
    for (let ring = 0; ring < path.length - 1; ring++) {
      for (let side = 0; side < sides; side++) {
        const a = first + ring * sides + side, b = first + ring * sides + (side + 1) % sides;
        this.indices.push(a, b, a + sides, b, b + sides, a + sides);
      }
    }
  }

  /** A lumpy ball drawn out towards each stem. */
  addBody(stems: readonly Vector3[], detail: number): void {
    const surface = (direction: Vector3): Vector3 => {
      const pull = stems.reduce((sum, stem) => sum + Math.max(direction.dot(stem), 0) ** 14, 0);
      const lumps = Math.sin(direction.x * 5 + 1) * Math.sin(direction.y * 6 + 2) * Math.sin(direction.z * 5 + 3);
      return direction.clone().multiplyScalar(BODY_RADIUS * (0.86 + 0.42 * pull + 0.10 * lumps));
    };
    const ball = new IcosahedronGeometry(1, detail).attributes.position;
    const across = new Vector3(), up = new Vector3();
    for (let i = 0; i < ball.count; i++) {
      const direction = new Vector3().fromBufferAttribute(ball, i).normalize(), at = surface(direction);
      across.set(-direction.z, 0.01, direction.x).normalize();
      up.crossVectors(direction, across).normalize();
      const slope = (way: Vector3): Vector3 => surface(direction.clone().addScaledVector(way, 0.02).normalize()).sub(at);
      const normal = slope(across).cross(slope(up)).normalize();
      if (normal.dot(direction) < 0) normal.negate();
      this.indices.push(this.vertexCount);
      this.addVertex(at, normal, 0, 0, 1);
    }
  }

  build(): BufferGeometry {
    return new BufferGeometry()
      .setAttribute('position', new Float32BufferAttribute(this.centres, 3))
      .setAttribute('normal', new Float32BufferAttribute(this.normals, 3))
      .setAttribute('aPart', new Float32BufferAttribute(this.parts, 3))
      .setIndex(this.indices);
  }

  private get vertexCount(): number {
    return this.centres.length / 3;
  }

  private addVertex(centre: Vector3, normal: Vector3, radius: number, along: number, body: number): void {
    this.centres.push(centre.x, centre.y, centre.z);
    this.normals.push(normal.x, normal.y, normal.z);
    this.parts.push(radius, along, body);
  }
}

import { DataTexture, DataTexture3D, FloatType, LinearFilter, MathUtils, NearestFilter, RGBAFormat, RedFormat, Vector3 } from 'three';

export type Random = () => number;
type Corners = readonly [Vector3, Vector3, Vector3];

export interface Shard {
  readonly corners: Corners;
  readonly centre: Vector3;     // of the largest circle that fits inside
  readonly inradius: number;    // and that circle's radius: the unit all its parts are sized in
  readonly reach: number;       // from the centre to the tip of the furthest lamp
  readonly seed: number;
}

export interface Link {
  readonly from: Vector3;
  readonly to: Vector3;
}

export const SHARD_COUNT = 5000;
export const CUBE = 800;
const SPREAD = 12;             // how far a triangle's corners stray from its middle
const SMALLEST_INRADIUS = 1;   // slivers have no room for a frame
const LARGE_SHARE = 1 / 14;
const LARGEST = 6.5;           // times the usual size; most large ones are nearer to double
const NEIGHBOURS = 2;
const TEXELS = 5;              // must match shard.glsl
const SHARDS_PER_ROW = 200;    // must match shard.vert.glsl
const ROWS = Math.ceil(SHARD_COUNT / SHARDS_PER_ROW);
const HAZE_CELLS = 32;

/** Size of a texture with one pixel per shard. */
export const SHARD_GRID = [SHARDS_PER_ROW, ROWS] as const;

export function scatterShards(random: Random): Shard[] {
  return Array.from({ length: SHARD_COUNT }, () => {
    const middle = randomPoint(random, CUBE);
    for (;;) {
      const corners: Corners = [randomPoint(random, SPREAD), randomPoint(random, SPREAD), randomPoint(random, SPREAD)];
      if (inscribedCircle(corners).inradius < SMALLEST_INRADIUS) continue;
      const size = random() < LARGE_SHARE ? MathUtils.lerp(2, LARGEST, random() ** 4) : 1;
      for (const corner of corners) corner.multiplyScalar(size).add(middle);
      const { centre, inradius } = inscribedCircle(corners);
      const reach = Math.max(...corners.map(corner => corner.distanceTo(centre))) + inradius;
      return { corners, centre, inradius, reach, seed: random() };
    }
  });
}

const randomPoint = (random: Random, width: number): Vector3 =>
  new Vector3(random() - 0.5, random() - 0.5, random() - 0.5).multiplyScalar(width);

function inscribedCircle([a, b, c]: Corners): { centre: Vector3; inradius: number } {
  const oppositeA = b.distanceTo(c), oppositeB = c.distanceTo(a), oppositeC = a.distanceTo(b);
  const perimeter = oppositeA + oppositeB + oppositeC;
  const centre = new Vector3().addScaledVector(a, oppositeA).addScaledVector(b, oppositeB).addScaledVector(c, oppositeC).divideScalar(perimeter);
  const doubleArea = b.clone().sub(a).cross(c.clone().sub(a)).length();
  return { centre, inradius: doubleArea / perimeter };
}

/** For each shard, the indices of the shards nearest to it, closest first. */
export function findNeighbours(shards: readonly Shard[]): number[][] {
  return shards.map(({ centre }, self) => {
    const nearest: { index: number; distance: number }[] = [];
    shards.forEach((other, index) => {
      const distance = centre.distanceToSquared(other.centre);
      if (index === self || (nearest.length === NEIGHBOURS && distance >= nearest[NEIGHBOURS - 1].distance)) return;
      nearest.push({ index, distance });
      nearest.sort((p, q) => p.distance - q.distance);
      nearest.length = Math.min(nearest.length, NEIGHBOURS);
    });
    return nearest.map(({ index }) => index);
  });
}

/** One link per neighbouring pair, between the two corners that face each other. */
export function linkNeighbours(shards: readonly Shard[], neighbours: readonly number[][]): Link[] {
  return neighbours.flatMap((nearby, self) => nearby
    .filter(other => self < other || !neighbours[other].includes(self))
    .map(other => shortestLink(shards[self].corners, shards[other].corners)));
}

function shortestLink(a: Corners, b: Corners): Link {
  const links = a.flatMap(from => b.map(to => ({ from, to })));
  const length = ({ from, to }: Link): number => from.distanceToSquared(to);
  return links.reduce((best, link) => (length(link) < length(best) ? link : best));
}

/** Everything the shaders need to know about each shard, laid out as `shardAt` in shard.glsl expects. */
export function packShards(shards: readonly Shard[], neighbours: readonly number[][]): DataTexture {
  const width = SHARDS_PER_ROW * TEXELS;
  const data = new Float32Array(width * ROWS * 4);
  shards.forEach(({ corners: [a, b, c], centre, inradius, seed }, i) => {
    const neighbour = shards[neighbours[i][0]].centre;
    data.set([...a.toArray(), seed, ...b.toArray(), inradius, ...c.toArray(), 0, ...centre.toArray(), 0, ...neighbour.toArray(), 0], i * TEXELS * 4);
  });
  const texture = new DataTexture(data, width, ROWS, RGBAFormat, FloatType);
  texture.minFilter = texture.magFilter = NearestFilter;
  texture.needsUpdate = true;
  return texture;
}

/** How crowded each part of the cube is, softened. The haze gathers there. */
export function hazeVolume(shards: readonly Shard[]): DataTexture3D {
  const n = HAZE_CELLS, crowd = new Float32Array(n ** 3);
  const cell = (v: number): number => MathUtils.clamp((v / CUBE + 0.5) * n, 1, n - 2);
  for (const { centre, inradius } of shards) {
    const x = cell(centre.x), y = cell(centre.y), z = cell(centre.z);
    for (let k = -1; k <= 1; k++) for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const cx = Math.floor(x) + i, cy = Math.floor(y) + j, cz = Math.floor(z) + k;
      const away = Math.hypot(cx + 0.5 - x, cy + 0.5 - y, cz + 0.5 - z);
      crowd[cx + n * (cy + n * cz)] += inradius * Math.max(0, 1 - away / 1.5);
    }
  }
  const most = crowd.reduce((a, b) => Math.max(a, b), 0);
  const texture = new DataTexture3D(Uint8Array.from(crowd, v => 255 * Math.sqrt(v / most)), n, n, n);
  texture.format = RedFormat;
  texture.minFilter = texture.magFilter = LinearFilter;
  texture.unpackAlignment = 1;
  texture.needsUpdate = true;
  return texture;
}

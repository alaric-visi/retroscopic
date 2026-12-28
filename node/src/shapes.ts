import { BufferGeometry, Float32BufferAttribute, InstancedBufferAttribute, InstancedBufferGeometry, Vector3 } from 'three';
import { anyDirection } from './random';

const GLOBE_POINTS = 1100;
const MOTE_COUNT = 12_000;

export function instanced(shape: BufferGeometry): InstancedBufferGeometry {
  const geometry = new InstancedBufferGeometry();
  geometry.setIndex(shape.index);
  for (const [name, attribute] of Object.entries(shape.attributes)) geometry.setAttribute(name, attribute);
  return geometry;
}

const shapeOf = (points: readonly number[], index: readonly number[]): BufferGeometry =>
  new BufferGeometry().setAttribute('position', new Float32BufferAttribute(points, 3)).setIndex([...index]);

const perInstance = (values: readonly number[], size: number): InstancedBufferAttribute =>
  new InstancedBufferAttribute(Float32Array.from(values), size);

/** A grid of `columns` by `rows` squares, as triangles. */
function gridIndex(columns: number, rows: number): number[] {
  const stride = rows + 1;
  return Array.from({ length: columns * rows }, (_, i) => {
    const a = Math.floor(i / rows) * stride + i % rows;
    return [a, a + 1, a + stride, a + 1, a + stride + 1, a + stride];
  }).flat();
}

function gridPoints(columns: number, rows: number, place: (x: number, y: number) => number[]): number[] {
  return Array.from({ length: (columns + 1) * (rows + 1) }, (_, i) =>
    place(Math.floor(i / (rows + 1)) / columns, i % (rows + 1) / rows)).flat();
}

export const axonShape = (steps: number, sides: number): BufferGeometry =>
  shapeOf(gridPoints(steps, sides, (along, round) => [along, round, 1 / steps]), gridIndex(steps, sides));

export const halos = (count: number): InstancedBufferGeometry =>
  instanced(shapeOf([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], [0, 1, 2, 0, 2, 3]))
    .setAttribute('aItem', perInstance(Array.from({ length: count }, (_, i) => i), 1)) as InstancedBufferGeometry;

export function motes(radius: number): BufferGeometry {
  const values = Array.from({ length: MOTE_COUNT }, () => {
    const place = anyDirection().multiplyScalar(radius * Math.cbrt(Math.random()));
    return [place.x, place.y, place.z, Math.random()];
  }).flat();
  return new BufferGeometry()
    .setAttribute('position', new Float32BufferAttribute(new Float32Array(MOTE_COUNT * 3), 3)) // three counts these
    .setAttribute('aMote', new Float32BufferAttribute(values, 4));
}

/** Points spread over the globe, each joined to its three nearest. */
export function globeFibres(radius: number): InstancedBufferGeometry {
  const golden = Math.PI * (3 - Math.sqrt(5));
  const points = Array.from({ length: GLOBE_POINTS }, (_, i) =>
    new Vector3().setFromSphericalCoords(1, Math.acos(1 - (i + 0.5) / GLOBE_POINTS * 2), golden * i)
      .add(anyDirection().multiplyScalar(0.03)).setLength(radius));
  const pairs = new Map<string, readonly [Vector3, Vector3]>();
  points.forEach((point, i) => {
    points.map((other, j) => ({ j, distance: other.distanceToSquared(point) }))
      .sort((a, b) => a.distance - b.distance)
      .slice(1, 4)
      .forEach(({ j }) => pairs.set(`${Math.min(i, j)}-${Math.max(i, j)}`, [point, points[j]]));
  });
  const ends = [...pairs.values()];
  return instanced(shapeOf(gridPoints(5, 1, (along, side) => [along, side * 2 - 1, 0]), gridIndex(5, 1)))
    .setAttribute('aFrom', perInstance(ends.flatMap(([from]) => from.toArray()), 3))
    .setAttribute('aTo', perInstance(ends.flatMap(([, to]) => to.toArray()), 3)) as InstancedBufferGeometry;
}

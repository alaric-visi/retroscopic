import { BufferGeometry, Float32BufferAttribute, Mesh, Vector3, type Scene } from 'three';
import { litMaterial } from './materials';
import oceanFrag from './shaders/ocean.frag.glsl?raw';
import oceanVert from './shaders/ocean.vert.glsl?raw';
import sandFrag from './shaders/sand.frag.glsl?raw';
import sandVert from './shaders/sand.vert.glsl?raw';
import { SHORE } from './shoreline';

const FAR = 420; // metres to the edge of everything

/** Sand, dunes and sea. They do not move: their shaders scroll the beach through them. */
export function addBeach(scene: Scene): void {
  const add = (geometry: BufferGeometry, material: ReturnType<typeof litMaterial>, order: number): void => {
    const mesh = new Mesh(geometry, material);
    mesh.frustumCulled = false;
    mesh.renderOrder = order;
    scene.add(mesh);
  };
  const both = (steps: number[]): number[] => [...steps.slice(1).map(z => -z).reverse(), ...steps];
  add(grid([-16, 14], [-FAR, FAR]), litMaterial(sandVert, sandFrag), 2);
  add(grid(spaced(13, 100, 0.55, 48).map(x => -x).reverse(), both(spaced(0, FAR, 0.9, 110))), litMaterial(sandVert, sandFrag, {}, { defines: { DUNES: '' } }), 2);
  add(
    grid(spaced(SHORE - 1.9, FAR, 0.085, 230), both(spaced(0, FAR, 0.16, 120))),
    litMaterial(oceanVert, oceanFrag, {}, { transparent: true }), 20,
  );
}

/** Numbers from `start` to `end`, `first` apart to begin with and spreading steadily. */
function spaced(start: number, end: number, first: number, count: number): number[] {
  let growth = 1, step = 0.5;
  const reach = (rate: number): number => (rate === 1 ? first * count : (first * (rate ** count - 1)) / (rate - 1));
  for (; step > 1e-6; step /= 2) while (reach(growth + step) < end - start) growth += step;
  return Array.from({ length: count + 1 }, (_, i) => start + (growth === 1 ? first * i : (first * (growth ** i - 1)) / (growth - 1)));
}

/** A flat sheet of squares. Points are joined so that triangles face up. */
function grid(xs: readonly number[], zs: readonly number[]): BufferGeometry {
  const position: number[] = [], index: number[] = [], at = new Vector3();
  for (const x of xs) for (const z of zs) position.push(...at.set(x, 0, z).toArray());
  for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < zs.length - 1; j++) {
    const a = i * zs.length + j, b = a + zs.length;
    index.push(a, a + 1, b, b, a + 1, b + 1);
  }
  const geometry = new BufferGeometry().setAttribute('position', new Float32BufferAttribute(position, 3));
  geometry.setIndex(index);
  return geometry;
}

import { DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, type BufferGeometry, type Scene } from 'three';
import { litMaterial } from './materials';
import { driftwood, grassTuft, gull, palm, shell, starfish, stone } from './meshes';
import { TAU, rand } from './shared';
import gullVert from './shaders/gull.vert.glsl?raw';
import propFrag from './shaders/prop.frag.glsl?raw';
import propVert from './shaders/prop.vert.glsl?raw';

/** Where one copy of something is: four numbers for its place, four for its looks. See `prop.vert.glsl`. */
type Copy = readonly [x: number, along: number, size: number, turn: number, sink: number, flatten: number, tone: number, seed: number];

/** Everything on the shore repeats after this many metres. Must divide WORLD_LENGTH. */
const SPAN = 256;

/** Things lying or growing on the shore, and the gulls. The graphics chip scrolls them past, so they cost no script time. */
export function addProps(scene: Scene): void {
  const add = (shape: BufferGeometry, copies: readonly Copy[], vertex = propVert): void => {
    const mesh = new Mesh(copied(shape, copies), litMaterial(vertex, propFrag, {}, { side: DoubleSide, defines: { SPAN: SPAN.toFixed(1) } }));
    mesh.frustumCulled = false;
    mesh.renderOrder = 1;
    scene.add(mesh);
  };
  const strew = (count: number, make: (i: number) => { x: number; size: number; sink?: number; flatten?: number; tone?: number }): Copy[] =>
    Array.from({ length: count }, (_, i) => {
      const { x, size, sink = 0, flatten = 1, tone = 1 } = make(i);
      return [x, ((i + Math.random()) / count) * SPAN, size, rand(0, TAU), sink, flatten, tone, Math.random()];
    });

  for (let kind = 0; kind < 3; kind++) add(palm(), strew(9, () => ({ x: rand(-31, -15.5), size: rand(0.85, 1.3), sink: 0.1 })));
  add(grassTuft(), strew(3400, () => ({ x: -13.5 - 21 * Math.random() ** 1.3, size: rand(0.8, 1.7), sink: 0.03, tone: rand(0.8, 1.25) })));
  for (let kind = 0; kind < 2; kind++) {
    add(stone(9, 0.42), strew(26, () => {
      const size = 0.10 + 0.5 * Math.random() ** 2.4, place = Math.random();
      return { x: place < 0.45 ? rand(-5.2, -2.7) : place < 0.7 ? rand(4.2, 9.5) : rand(-15, -8), size, sink: size * 0.3, flatten: rand(0.5, 0.9), tone: rand(0.8, 1.2) };
    }));
  }
  add(stone(1, 0.2), strew(900, () => ({ x: -1.6 - 2.6 * Math.random() ** 1.8, size: 0.008 + 0.034 * Math.random() ** 3, flatten: 0.6, tone: rand(0.6, 2.2) })));
  add(shell(), strew(230, () => ({ x: rand(-3, -1.3), size: rand(0.022, 0.055), sink: 0.004, tone: rand(0.8, 1.5) })));
  add(starfish(), strew(22, () => ({ x: rand(-2.7, -1.5), size: rand(0.06, 0.11), sink: 0.004 })));
  add(driftwood(), strew(9, () => ({ x: rand(-6.2, -3.4), size: rand(0.7, 1.4), sink: -0.03 })));
  // For gulls: middle of the circle (x, z), size, start; then height, radius, brightness, speed.
  add(gull(), Array.from({ length: 9 }, () => [rand(4, 40), rand(-60, 30), rand(0.9, 1.3), rand(0, TAU), rand(5, 15), rand(7, 20), 1, rand(0.12, 0.22)]), gullVert);
}

function copied(shape: BufferGeometry, copies: readonly Copy[]): InstancedBufferGeometry {
  const geometry = new InstancedBufferGeometry();
  geometry.index = shape.index;
  Object.assign(geometry.attributes, shape.attributes);
  geometry.setAttribute('aPlace', new InstancedBufferAttribute(Float32Array.from(copies.flatMap(copy => copy.slice(0, 4))), 4));
  geometry.setAttribute('aLook', new InstancedBufferAttribute(Float32Array.from(copies.flatMap(copy => copy.slice(4))), 4));
  geometry.instanceCount = copies.length;
  return geometry;
}

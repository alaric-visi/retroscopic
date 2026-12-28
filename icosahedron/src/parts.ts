import { BoxGeometry, BufferGeometry, CylinderGeometry, Float32BufferAttribute, Vector3 } from 'three';
import { BufferGeometryUtils } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** Must match the constants in shaders/part.frag.glsl. */
export const FINISH = { metal: 0, dark: 1, lamp: 2, wire: 3, turned: 4 } as const;
type Finish = (typeof FINISH)[keyof typeof FINISH];
const { metal, dark, lamp, wire, turned: brushed } = FINISH;

const TAU = Math.PI * 2;
const range = (n: number): number[] => Array.from({ length: n }, (_, i) => i);

// ---- truss ------------------------------------------------------------------

const LENGTH = 1.65;          // the truss is drawn at this length, then stretched to fit each edge
const HUB_CLEARANCE = 0.13;
const BAYS = 10;
const RAIL_OFFSET = 0.046;

/**
 * A truss of unit length along +z, with y pointing out of the sphere: two I-beams, laced
 * together above and below a glowing wire. Heavy ones carry lamp strips on their flanks.
 */
export function trussGeometry(heavy: boolean): BufferGeometry {
  const from = HUB_CLEARANCE, span = LENGTH - 2 * HUB_CLEARANCE, middle = LENGTH / 2;
  const bayAt = (bay: number): number => from + (bay / BAYS) * span;
  const beam = (side: number): BufferGeometry[] => [
    box(0.008, 0.034, span, metal, side * RAIL_OFFSET, 0, middle),
    ...[-1, 1].map(face => box(0.022, 0.006, span, metal, side * RAIL_OFFSET, face * 0.018, middle)),
  ];
  const lacing = range(BAYS).flatMap(bay => [-1, 1].map(face => {
    const side = (bay % 2 ? 1 : -1) * face * RAIL_OFFSET;
    return rod(new Vector3(-side, face * 0.015, bayAt(bay)), new Vector3(side, face * 0.015, bayAt(bay + 1)), 0.0038, 5, metal);
  }));
  const clamps = range(BAYS / 2).flatMap(i => [
    rod(new Vector3(0, 0, bayAt(2 * i + 1) - 0.016), new Vector3(0, 0, bayAt(2 * i + 1) + 0.016), 0.015, 10, dark),
    box(2 * RAIL_OFFSET, 0.007, 0.010, dark, 0, 0, bayAt(2 * i + 1)),
  ]);
  const bolts = range(BAYS + 1).flatMap(bay => [-1, 1].map(side =>
    rod(new Vector3(side * RAIL_OFFSET, -0.024, bayAt(bay)), new Vector3(side * RAIL_OFFSET, 0.024, bayAt(bay)), 0.0055, 6, metal)));
  const ends = [from, LENGTH - from].flatMap(z => [
    box(0.125, 0.046, 0.050, metal, 0, 0, z),
    box(0.070, 0.050, 0.010, lamp, 0, 0, z),
  ]);
  const flanks = heavy ? [-1, 1].flatMap(side => [
    box(0.010, 0.020, span * 0.86, dark, side * 0.066, 0, middle),
    ...range(BAYS).map(bay => box(0.013, 0.009, span * 0.050, lamp, side * 0.067, 0, middle + (bay - (BAYS - 1) / 2) * span * 0.084)),
  ]) : [];
  const core = rod(new Vector3(), new Vector3(0, 0, LENGTH), heavy ? 0.0095 : 0.007, 8, wire);
  return merge([core, ...beam(-1), ...beam(1), ...lacing, ...clamps, ...bolts, ...ends, ...flanks]).scale(1, 1, 1 / LENGTH);
}

// ---- hub --------------------------------------------------------------------

type Turn = readonly [radius: number, height: number, finish: Finish];

/** Half the hub's outline from rim to axis. Each finish covers the step that ends there. */
const HUB_OUTLINE: readonly Turn[] = [
  [0.155, 0.000, dark], [0.155, 0.010, dark], [0.160, 0.012, brushed], [0.160, 0.026, brushed], [0.153, 0.032, brushed],
  [0.120, 0.036, brushed], [0.117, 0.022, dark], [0.104, 0.022, lamp], [0.101, 0.042, dark], [0.096, 0.046, brushed],
  [0.074, 0.050, brushed], [0.070, 0.062, brushed], [0.054, 0.066, brushed], [0.050, 0.052, dark], [0.043, 0.052, dark],
  [0.040, 0.066, lamp], [0.028, 0.076, lamp], [0.014, 0.081, lamp], [0.000, 0.082, lamp],
];
const HUB_BOLTS = 12;

/** A turned disc with a lamp on its axis (z), the same on both sides. */
export function hubGeometry(): BufferGeometry {
  const bolts = range(HUB_BOLTS).map(i => {
    const angle = (i / HUB_BOLTS) * TAU, x = Math.cos(angle) * 0.137, y = Math.sin(angle) * 0.137;
    return rod(new Vector3(x, y, -0.042), new Vector3(x, y, 0.042), 0.0075, 6, metal);
  });
  return merge([...turned(HUB_OUTLINE, 32), ...bolts]);
}

/** Spins an outline around z, then adds its mirror image below. Edges between steps stay sharp. */
function turned(outline: readonly Turn[], sides: number): BufferGeometry[] {
  return outline.slice(1).flatMap(([r1, h1, finish], i) => {
    const [r0, h0] = outline[i];
    const slope = Math.hypot(r1 - r0, h1 - h0);
    const position: number[] = [], normal: number[] = [];
    for (const side of range(sides)) {
      const quad = [[0, r0, h0], [1, r0, h0], [1, r1, h1], [0, r0, h0], [1, r1, h1], [0, r1, h1]];
      for (const [step, radius, height] of quad) {
        const angle = ((side + step) / sides) * TAU, x = Math.cos(angle), y = Math.sin(angle);
        position.push(x * radius, y * radius, height);
        normal.push(x * (h1 - h0) / slope, y * (h1 - h0) / slope, (r0 - r1) / slope);
      }
    }
    const top = new BufferGeometry()
      .setAttribute('position', new Float32BufferAttribute(position, 3))
      .setAttribute('normal', new Float32BufferAttribute(normal, 3));
    return [finished(top.clone().rotateX(Math.PI), finish), finished(top, finish)];
  });
}

// ---- building blocks --------------------------------------------------------

function box(x: number, y: number, z: number, finish: Finish, ...centre: [number, number, number]): BufferGeometry {
  return finished(new BoxGeometry(x, y, z).translate(...centre), finish);
}

function rod(from: Vector3, to: Vector3, radius: number, sides: number, finish: Finish): BufferGeometry {
  const geometry = new CylinderGeometry(radius, radius, from.distanceTo(to), sides);
  geometry.rotateX(Math.PI / 2).lookAt(to.clone().sub(from));
  const middle = from.clone().lerp(to, 0.5);
  return finished(geometry.translate(middle.x, middle.y, middle.z), finish);
}

function finished(geometry: BufferGeometry, finish: Finish): BufferGeometry {
  const plain = geometry.index ? geometry.toNonIndexed() : geometry;
  plain.deleteAttribute('uv');
  const { count } = plain.getAttribute('position');
  return plain.setAttribute('aFinish', new Float32BufferAttribute(new Array<number>(count).fill(finish), 1));
}

/** Joined and re-indexed, so shared corners are stored and transformed once. */
const merge = (parts: BufferGeometry[]): BufferGeometry =>
  BufferGeometryUtils.mergeVertices(BufferGeometryUtils.mergeBufferGeometries(parts));

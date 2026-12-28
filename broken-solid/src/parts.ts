import { BufferGeometry, CylinderGeometry, Float32BufferAttribute, SphereGeometry, TorusGeometry, Vector3 } from 'three';
import { BufferGeometryUtils } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** Must match the constants in shaders/part.frag.glsl. */
export const FINISH = { metal: 0, dark: 1, lamp: 2, filament: 3, ghost: 4 } as const;
type Finish = (typeof FINISH)[keyof typeof FINISH];

const BAY_LENGTH = 0.075;     // spacing of the cross-bracing
const CLAMP_SPACING = 0.62;
const RAIL_OFFSET = 0.021;    // how far each rail sits from the girder's axis
const HUB_CLEARANCE = 0.06;

const TAU = Math.PI * 2;
const range = (n: number): number[] => Array.from({ length: n }, (_, i) => i);

function finished(geometry: BufferGeometry, finish: Finish): BufferGeometry {
  const { count } = geometry.getAttribute('position');
  return geometry.setAttribute('aFinish', new Float32BufferAttribute(new Array<number>(count).fill(finish), 1));
}

const merge = (parts: BufferGeometry[]): BufferGeometry => {
  const merged = BufferGeometryUtils.mergeBufferGeometries(parts);
  for (const part of parts) part.dispose();
  return merged;
};

function rod(from: Vector3, to: Vector3, radius: number, sides: number, finish: Finish): BufferGeometry {
  const geometry = new CylinderGeometry(radius, radius, from.distanceTo(to), sides, 1, true);
  geometry.rotateX(Math.PI / 2).lookAt(to.clone().sub(from));
  const middle = from.clone().lerp(to, 0.5);
  return finished(geometry.translate(middle.x, middle.y, middle.z), finish);
}

type Step = readonly [length: number, startRadius: number, endRadius: number, finish: Finish];

/** A stack of cylinders and cones along the z axis, like something turned on a lathe. */
function turned(start: number, steps: readonly Step[], sides: number): BufferGeometry[] {
  let z = start;
  return steps.map(([length, startRadius, endRadius, finish]) => {
    const geometry = new CylinderGeometry(endRadius, startRadius, length, sides).rotateX(Math.PI / 2).translate(0, 0, z + length / 2);
    z += length;
    return finished(geometry, finish);
  });
}

const { metal, dark, lamp, filament, ghost } = FINISH;
const COLLAR: readonly Step[] = [
  [0.030, 0.034, 0.034, metal], [0.006, 0.027, 0.027, lamp], [0.014, 0.036, 0.036, metal],
  [0.006, 0.030, 0.030, dark], [0.012, 0.034, 0.034, metal], [0.022, 0.030, 0.016, metal],
];
const CLAMP: readonly Step[] = [
  [0.010, 0.022, 0.029, metal], [0.010, 0.029, 0.029, metal], [0.005, 0.025, 0.025, lamp],
  [0.010, 0.029, 0.029, metal], [0.010, 0.029, 0.022, metal],
];
const reversed = (steps: readonly Step[]): Step[] => steps.map(([l, r0, r1, f]): Step => [l, r1, r0, f]).reverse();
const lengthOf = (steps: readonly Step[]): number => steps.reduce((sum, [length]) => sum + length, 0);

/** A three-rail truss along +z with a lit core, collars at both ends and clamps between. */
export function girderGeometry(length: number): BufferGeometry {
  const bays = Math.round((length - 2 * HUB_CLEARANCE) / BAY_LENGTH);
  const railPoint = (rail: number, bay: number): Vector3 => {
    const angle = (rail / 3) * TAU;
    return new Vector3(Math.cos(angle) * RAIL_OFFSET, Math.sin(angle) * RAIL_OFFSET, HUB_CLEARANCE + (bay / bays) * (length - 2 * HUB_CLEARANCE));
  };
  const clamps = Math.max(1, Math.round(length / CLAMP_SPACING) - 1);
  return merge([
    rod(new Vector3(), new Vector3(0, 0, length), 0.0055, 8, filament),
    ...range(3).map(rail => rod(railPoint(rail, 0), railPoint(rail, bays), 0.0042, 7, metal)),
    ...range(bays).flatMap(bay => range(3).flatMap(rail => [
      rod(railPoint(rail, bay), railPoint(rail + 1, bay + 1), 0.0024, 4, metal),
      rod(railPoint(rail, bay), railPoint(rail + 1, bay), 0.0024, 4, dark),
    ])),
    ...turned(HUB_CLEARANCE, COLLAR, 18),
    ...turned(length - HUB_CLEARANCE - lengthOf(COLLAR), reversed(COLLAR), 18),
    ...range(clamps).flatMap(i => turned((length * (i + 1)) / (clamps + 1) - lengthOf(CLAMP) / 2, CLAMP, 16)),
  ]);
}

/** A ringed ball joint whose axis is z. */
export function hubGeometry(): BufferGeometry {
  const bolts = 12;
  return merge([
    finished(new SphereGeometry(0.058, 32, 20), metal),
    ...turned(-0.016, [[0.012, 0.060, 0.066, metal], [0.008, 0.061, 0.061, lamp], [0.012, 0.066, 0.060, metal]], 40),
    ...turned(0.046, [[0.012, 0.036, 0.036, metal], [0.005, 0.029, 0.029, lamp], [0.008, 0.033, 0.024, metal]], 24),
    finished(new TorusGeometry(0.088, 0.0050, 10, 64), metal),
    finished(new TorusGeometry(0.099, 0.0022, 6, 64), filament),
    ...range(bolts).map(i => {
      const direction = new Vector3(Math.cos((i / bolts) * TAU), Math.sin((i / bolts) * TAU), 0);
      return rod(direction.clone().multiplyScalar(0.062), direction.clone().multiplyScalar(0.094), 0.0035, 6, metal);
    }),
  ]);
}

/** Thin glowing line of unit length along +z. */
export const filamentGeometry = (): BufferGeometry => rod(new Vector3(), new Vector3(0, 0, 1), 0.0070, 8, ghost);

export const nodeGeometry = (): BufferGeometry => finished(new SphereGeometry(0.022, 16, 12), ghost);

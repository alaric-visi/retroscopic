import { PARTS } from './shared';
import { add, between, cross, normalized, scaled, type Vec3 } from './vector';

/** Corners of a model, and the triangles that join them. The solid triangles come first, then the wings. */
export interface Model {
  readonly corners: Float32Array;
  readonly triangles: Uint16Array;
  readonly solidCount: number;
}

/** Numbers per corner: place, which way it faces, uv, part. */
export const CORNER_FLOATS = 9;

type Surface = (u: number, v: number) => Vec3;

/** How finely each surface is cut, across and along. Parts left out are too small to see at that size. */
interface Cut {
  readonly body: readonly [number, number];
  readonly shield?: readonly [number, number];
  readonly cases?: readonly [number, number];
  readonly eyes?: readonly [number, number];
  readonly limbs?: readonly [number, number];
  readonly wings: readonly [number, number];
}

/** From the closest to the furthest. */
const CUTS: readonly Cut[] = [
  { body: [12, 20], shield: [12, 6], cases: [6, 8], eyes: [8, 5], limbs: [3, 9], wings: [4, 7] },
  { body: [5, 7], shield: [5, 2], cases: [1, 2], wings: [1, 2] },
  { body: [3, 2], wings: [1, 1] },
];

const mirrored = (surface: Surface): Surface => (u, v) => {
  const [x, y, z] = surface(u, v);
  return [-x, y, z];
};
const bothSides = (surface: Surface): readonly Surface[] => [surface, mirrored(surface)];
const bump = (x: number, width: number): number => Math.exp(-((x / width) ** 2));

// ---- the shapes. The nose points towards +z, and the back towards +y. ----

const body: Surface = (u, v) => {
  const angle = u * 2 * Math.PI;
  const waist = 1 - 0.30 * bump(v - 0.34, 0.05);
  const rings = v > 0.36 ? 1 - 0.05 * Math.abs(Math.cos(v * Math.PI * 9)) : 1;
  const radius = 0.25 * Math.sin(Math.PI * Math.min(0.03 + v * 0.95, 1)) ** 0.55 * waist * rings;
  return [Math.cos(angle) * radius, Math.sin(angle) * radius * 0.82 - 0.09 * v * v, 0.92 - 1.92 * v];
};

const shield: Surface = (u, v) => {
  const angle = u * 2 * Math.PI;
  const radius = Math.sin(Math.PI * v) ** 0.7;
  return [Math.cos(angle) * radius * 0.33, 0.10 + Math.sin(angle) * radius * 0.13, 0.96 - 0.56 * v];
};

const eye: Surface = (u, v) => {
  const [angle, tip] = [u * 2 * Math.PI, v * Math.PI];
  return [0.145 + 0.085 * Math.cos(tip), -0.03 + 0.10 * Math.sin(tip) * Math.cos(angle), 0.86 + 0.10 * Math.sin(tip) * Math.sin(angle)];
};

/** A wing case, lifted out of the way of the wing beneath it. */
const wingCase: Surface = (u, v) => {
  const along = normalized([0.62, 0.50, -0.60]);
  const across = normalized([0.62, -0.05, 0.60]);
  const out = normalized(cross(across, along));
  const width = 0.40 * Math.sin(Math.PI * (0.10 + 0.86 * v)) ** 0.5;
  const side = u - 0.5;
  const dome = 0.11 * (1 - 4 * side * side) * Math.sin(Math.PI * (0.08 + 0.9 * v));
  return add([0.08, 0.17, 0.36], add(scaled(along, v * 1.12), add(scaled(across, side * width), scaled(out, -dome))));
};

/** The outline is cut from this by the picture in wing.ts. */
const wing: Surface = (u, v) => [0.10 + v * 1.55, 0.13, 0.42 - u * 0.82 - 0.26 * v * v];

/** A tapering tube through some points. The last number of each is how thick it is there. */
function tube(joints: readonly (readonly [Vec3, number])[]): Surface {
  return (u, v) => {
    const at = v * (joints.length - 1);
    const i = Math.min(Math.floor(at), joints.length - 2);
    const [[from, thick], [to, thin]] = [joints[i], joints[i + 1]];
    const along = normalized(add(to, scaled(from, -1)));
    const side = normalized(cross(along, [0.3, 0.2, 0.93]));
    const angle = u * 2 * Math.PI;
    const radius = (thick + (thin - thick) * (at - i)) * (1 + 0.25 * bump(at - i - 0.02, 0.1));
    const spoke = add(scaled(side, Math.cos(angle)), scaled(cross(along, side), Math.sin(angle)));
    return add(between(from, to, at - i), scaled(spoke, radius));
  };
}

const leg = (hip: number, knee: number, foot: number): Surface => tube([
  [[0.14, -0.13, hip], 0.034], [[0.44, -0.10, knee], 0.030], [[0.58, -0.44, foot], 0.017], [[0.68, -0.60, foot - 0.08], 0.008],
]);
const feeler = tube([
  [[0.07, 0.03, 0.92], 0.024], [[0.20, 0.15, 1.12], 0.020], [[0.38, 0.22, 1.34], 0.017], [[0.60, 0.20, 1.50], 0.010],
]);
const limbs = [leg(0.52, 0.74, 0.78), leg(0.36, 0.30, 0.20), leg(0.20, -0.08, -0.36), feeler];

// ---- cutting them up ----

class Builder {
  private readonly corners: number[] = [];
  private readonly triangles: number[] = [];

  add(part: number, surfaces: readonly Surface[], cut: readonly [number, number] | undefined): this {
    if (cut) for (const surface of surfaces) this.sheet(part, surface, cut);
    return this;
  }

  get count(): number { return this.triangles.length; }

  finish(solidCount: number): Model {
    return { corners: new Float32Array(this.corners), triangles: new Uint16Array(this.triangles), solidCount };
  }

  private sheet(part: number, surface: Surface, [across, along]: readonly [number, number]): void {
    const first = this.corners.length / CORNER_FLOATS;
    for (let j = 0; j <= along; j++) {
      for (let i = 0; i <= across; i++) {
        const [u, v] = [i / across, j / along];
        this.corners.push(...surface(u, v), ...facing(surface, u, v), u, v, part);
      }
    }
    for (let j = 0; j < along; j++) {
      for (let i = 0; i < across; i++) {
        const a = first + j * (across + 1) + i;
        const b = a + across + 1;
        this.triangles.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
  }
}

/** Inwards or outwards does not matter: the shader turns it towards the eye. */
function facing(surface: Surface, u: number, v: number): Vec3 {
  const step = 0.004;
  const inside = Math.max(0.02, Math.min(0.98, v)); // a tube closes to a point at its ends
  const slope = (a: Vec3, b: Vec3): Vec3 => add(a, scaled(b, -1));
  return normalized(cross(
    slope(surface(u + step, inside), surface(u - step, inside)),
    slope(surface(u, inside + step), surface(u, inside - step)),
  ));
}

function build(cut: Cut): Model {
  const builder = new Builder()
    .add(PARTS.BODY, [body], cut.body)
    .add(PARTS.SHIELD, [shield], cut.shield)
    .add(PARTS.CASE, bothSides(wingCase), cut.cases)
    .add(PARTS.EYE, bothSides(eye), cut.eyes)
    .add(PARTS.LIMB, limbs.flatMap(bothSides), cut.limbs);
  const solidCount = builder.count;
  return builder.add(PARTS.WING, bothSides(wing), cut.wings).finish(solidCount);
}

/** The same firefly three times, from the closest to the furthest. */
export const buildModels = (): readonly Model[] => CUTS.map(build);

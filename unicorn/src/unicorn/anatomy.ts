import { clamp, mix, type Vec3 } from '../shared';
import { Bone, FORELEG, HEAD_PITCH, HINDLEG, LegBone, legBone, onHead, type LegRest } from './bones';
import { Body, egg, rod, sweep, type Shape, type Slice } from './field';

/*
 * The animal as muscles, bones and tendons, standing still. Only one side is described: the other mirrors it.
 * Leg shapes are written for the left legs (0 and 2); `skin.ts` swaps the bones over for the right.
 */

const BACKWARD: Vec3 = [0, -0.18, -1], DOWN: Vec3 = [0, -1, -0.12];
const DOWN_NECK: Vec3 = [0, -0.72, -0.7], DOWN_FACE: Vec3 = [0, -0.73, 0.68];

type Distance = Shape['distance'];
const shape = (bone: number, flow: Vec3, blend: number, distance: Distance): Shape => ({ bone, flow, blend, distance });

/** The trunk is swept along a straight line: along a curved one the nearest point would jump, and dent the back. */
const trunkSlice = (z: number, halfWidth: number, top: number, bottom: number): Slice => {
  const y = mix(1.66, 1.47, (z + 1.08) / 2.12);
  return { y, z, halfWidth, up: top - y, down: y - bottom };
};

const TRUNK = [
  trunkSlice(-1.08, 0.07, 1.88, 1.62),
  trunkSlice(-0.96, 0.2, 1.98, 1.44),
  trunkSlice(-0.72, 0.275, 2.05, 1.32),
  trunkSlice(-0.42, 0.29, 2.02, 1.23),
  trunkSlice(-0.08, 0.325, 1.945, 1.12),
  trunkSlice(0.24, 0.33, 1.96, 1.07),
  trunkSlice(0.52, 0.275, 2.06, 1.08),
  trunkSlice(0.76, 0.2, 2.03, 1.16),
  trunkSlice(0.95, 0.15, 1.88, 1.27),
  trunkSlice(1.04, 0.07, 1.7, 1.42),
];

const NECK: Slice[] = [
  { y: 1.62, z: 0.72, halfWidth: 0.19, up: 0.34, down: 0.38 },
  { y: 1.9, z: 0.98, halfWidth: 0.145, up: 0.27, down: 0.31 },
  { y: 2.18, z: 1.21, halfWidth: 0.11, up: 0.21, down: 0.225 },
  { y: 2.43, z: 1.42, halfWidth: 0.092, up: 0.165, down: 0.165 },
  { y: 2.58, z: 1.57, halfWidth: 0.082, up: 0.125, down: 0.13 },
];

/** A point on the neck's midline: `share` of the way from withers to poll, `up` from its centre (0) to its crest (1). */
export function neckPoint(share: number, up: number): { at: Vec3; halfWidth: number } {
  const place = clamp(share, 0, 1) * (NECK.length - 1), i = Math.min(Math.floor(place), NECK.length - 2), t = place - i;
  const a = NECK[i], b = NECK[i + 1], along = Math.hypot(b.y - a.y, b.z - a.z);
  const lift = mix(a.up, b.up, t) * up;
  return {
    at: [0, mix(a.y, b.y, t) + ((b.z - a.z) / along) * lift, mix(a.z, b.z, t) - ((b.y - a.y) / along) * lift],
    halfWidth: mix(a.halfWidth, b.halfWidth, t),
  };
}

const headSlice = (along: number, halfWidth: number, up: number, down: number, lift = 0): Slice => {
  const [, y, z] = onHead(0, along, lift);
  return { y, z, halfWidth, up, down };
};

const HEAD = [
  headSlice(-0.02, 0.05, 0.05, 0.08),
  headSlice(0.08, 0.098, 0.088, 0.14),
  headSlice(0.22, 0.106, 0.1, 0.165),
  headSlice(0.36, 0.084, 0.092, 0.135),
  headSlice(0.5, 0.064, 0.078, 0.1),
  headSlice(0.64, 0.057, 0.072, 0.08),
  headSlice(0.76, 0.063, 0.07, 0.078, -0.004),
  headSlice(0.835, 0.038, 0.04, 0.052, -0.012),
];

/** Knees down: cannon bone, the tendons behind it, fetlock and pastern. The same for all four legs. */
function lowerLeg(leg: number, rest: LegRest): Shape[] {
  const { x, middle, fetlock, coronet } = rest;
  const cannon = legBone(leg, LegBone.cannon), pastern = legBone(leg, LegBone.pastern);
  const at = ([y, z]: readonly [number, number], dy = 0, dz = 0): Vec3 => [x, y + dy, z + dz];
  return [
    shape(cannon, DOWN, 0.03, rod(at(middle, -0.03), at(fetlock, 0.02), 0.037, 0.034)),
    shape(cannon, DOWN, 0.022, rod(at(middle, -0.05, -0.04), at(fetlock, 0.03, -0.036), 0.021, 0.023)),
    shape(pastern, DOWN, 0.03, egg(at(fetlock, 0, -0.004), [0.047, 0.052, 0.052])),
    shape(pastern, DOWN, 0.02, rod(at(fetlock, -0.005, -0.036), at(fetlock, -0.035, -0.04), 0.028, 0.016)),
    shape(pastern, DOWN, 0.035, rod(at(fetlock, -0.02, 0.01), at(coronet, 0.01), 0.036, 0.046)),
  ];
}

function foreleg(): Shape[] {
  const top = legBone(0, LegBone.top), upper = legBone(0, LegBone.upper), cannon = legBone(0, LegBone.cannon);
  const { x, root, middle } = FORELEG;
  return [
    shape(top, DOWN, 0.13, rod([0.16, 1.88, 0.52], [0.215, 1.48, 0.86], 0.07, 0.105)),               // shoulder blade
    shape(top, DOWN, 0.15, egg([0.185, 1.45, 0.86], [0.095, 0.15, 0.12])),                              // point of the shoulder
    shape(top, DOWN, 0.1, egg([0.22, 1.4, 0.62], [0.095, 0.2, 0.17], -0.45)),                    // triceps
    shape(top, DOWN, 0.08, egg([0.215, 1.24, 0.68], [0.085, 0.13, 0.12])),
    shape(top, DOWN, 0.03, egg([0.215, 1.17, 0.555], [0.05, 0.06, 0.05])),                         // elbow
    shape(upper, DOWN, 0.06, rod([x + 0.01, root[0], root[1]], [x, middle[0] + 0.04, middle[1]], 0.092, 0.047)),
    shape(upper, DOWN, 0.03, egg([x + 0.015, 0.99, 0.705], [0.066, 0.16, 0.062], 0.05)),           // front of the forearm
    shape(upper, DOWN, 0.03, egg([x + 0.022, 1.0, 0.615], [0.06, 0.17, 0.056], -0.08)),            // back of the forearm
    shape(upper, DOWN, 0.012, egg([x - 0.045, 0.82, 0.64], [0.012, 0.035, 0.016])),                // chestnut
    shape(cannon, DOWN, 0.03, egg([x, middle[0], middle[1] + 0.006], [0.054, 0.066, 0.056])),      // knee
    shape(cannon, DOWN, 0.02, rod([x, middle[0] + 0.03, middle[1] - 0.052], [x, middle[0] - 0.03, middle[1] - 0.044], 0.024, 0.02)),
    ...lowerLeg(0, FORELEG),
  ];
}

function hindleg(): Shape[] {
  const top = legBone(2, LegBone.top), upper = legBone(2, LegBone.upper), cannon = legBone(2, LegBone.cannon);
  const { x, root, middle } = HINDLEG;
  return [
    shape(top, DOWN, 0.09, egg([0.165, 1.74, -0.72], [0.15, 0.24, 0.32], -0.25)),                   // rump
    shape(top, DOWN, 0.07, egg([0.19, 1.4, -0.66], [0.125, 0.34, 0.23], -0.3)),                      // thigh
    shape(top, DOWN, 0.13, rod([0.12, 1.74, -0.98], [0.19, 1.1, -0.79], 0.11, 0.07)),           // hamstring
    shape(top, DOWN, 0.05, rod([0.18, 1.74, -0.94], [0.235, 1.16, -0.7], 0.06, 0.055)),          // and the line in front of it
    shape(top, DOWN, 0.08, egg([0.21, root[0] + 0.04, root[1] + 0.01], [0.075, 0.12, 0.08])),    // stifle
    shape(upper, DOWN, 0.06, rod([0.21, root[0], root[1] - 0.07], [x, middle[0] + 0.05, middle[1] + 0.02], 0.115, 0.046)),
    shape(upper, DOWN, 0.03, egg([0.222, 0.98, -0.62], [0.066, 0.19, 0.066], 0.6)),                   // front of the gaskin
    shape(upper, DOWN, 0.03, egg([0.21, 1.0, -0.73], [0.07, 0.19, 0.075], 0.5)),               // back of the gaskin
    shape(upper, DOWN, 0.012, rod([x + 0.005, 0.96, -0.8], [x, 0.74, -0.93], 0.03, 0.02)),      // hamstring tendon
    shape(cannon, DOWN, 0.03, egg([x, middle[0], middle[1] + 0.004], [0.046, 0.08, 0.06])),        // hock
    shape(cannon, DOWN, 0.022, rod([x, middle[0] + 0.075, middle[1] - 0.068], [x, middle[0] - 0.05, middle[1] - 0.038], 0.024, 0.026)),
    ...lowerLeg(2, HINDLEG),
  ];
}

function trunk(): Shape[] {
  const barrel = sweep(TRUNK);
  const ribs: Distance = (x, y, z) => {
    const inside = Math.max(0, 1 - ((z - 0.05) / 0.36) ** 2) * Math.max(0, 1 - ((y - 1.48) / 0.3) ** 2);
    return barrel(x, y, z) + 0.00015 * inside * Math.sin((z - (y - 1.5) * 0.35) * 92);
  };
  return [
    shape(Bone.body, BACKWARD, 0.05, ribs),
    shape(Bone.body, BACKWARD, 0.06, rod([0, 2.02, 0.62], [0, 1.9, 0.06], 0.06, 0.03)),              // withers
    shape(Bone.body, BACKWARD, 0.09, egg([0.17, 1.87, -0.42], [0.09, 0.08, 0.13])),                 // point of the hip
    shape(Bone.body, DOWN, 0.13, egg([0.09, 1.42, 0.92], [0.1, 0.19, 0.12], 0.25)),               // breast
    shape(Bone.body, DOWN, 0.09, egg([0.06, 1.24, 0.74], [0.12, 0.13, 0.26], 0.15)),               // brisket
    shape(Bone.tail, BACKWARD, 0.07, rod([0, 1.93, -0.96], [0, 1.88, -1.2], 0.07, 0.03)),
  ];
}

function neck(): Shape[] {
  const swept = sweep(NECK);
  return [
    shape(Bone.neck, DOWN_NECK, 0.12, (x, y, z) => swept(x, y, z) + Math.max(0, (y - 2.12) * 0.35)),
    shape(Bone.crest, DOWN_NECK, 0.03, (x, y, z) => swept(x, y, z) + Math.max(0, (2.3 - y) * 0.35)),
    shape(Bone.neck, DOWN_NECK, 0.13, rod([0.065, 2.36, 1.47], [0.165, 1.56, 0.93], 0.045, 0.085)),  // the long muscle down the side
    shape(Bone.neck, DOWN_NECK, 0.13, rod([0.02, 2.3, 1.55], [0.04, 1.62, 1.05], 0.04, 0.06)),  // and down the throat
    shape(Bone.crest, DOWN_NECK, 0.05, egg([0.07, 2.42, 1.36], [0.045, 0.16, 0.1], 0.75)),
  ];
}

function head(): Shape[] {
  const at = onHead;
  const face = (blend: number, distance: Distance): Shape => shape(Bone.head, DOWN_FACE, blend, distance);
  return [
    face(0.05, sweep(HEAD)),
    face(0.022, egg(at(0.066, 0.2, -0.075), [0.034, 0.105, 0.112], HEAD_PITCH)),                    // cheek
    face(0.02, rod(at(0.094, 0.15, 0.062), at(0.088, 0.255, 0.06), 0.017, 0.015)),                  // brow
    face(0.03, rod(at(0.086, 0.29, -0.012), at(0.058, 0.47, -0.018), 0.012, 0.007)),              // cheekbone
    face(0.02, rod(at(0.028, 0.34, 0.07), at(0.026, 0.66, 0.05), 0.024, 0.018)),                   // nose bones
    face(0.014, egg(at(0.045, 0.735, 0.018), [0.024, 0.032, 0.042], HEAD_PITCH)),                  // nostril rim
    face(0.02, egg(at(0, 0.755, -0.066), [0.038, 0.03, 0.045], HEAD_PITCH)),                       // chin
    face(0.006, rod(at(0.083, 0.31, -0.05), at(0.052, 0.53, -0.004), 0.0048, 0.0036)),             // veins on the cheek
    face(0.006, rod(at(0.066, 0.42, -0.02), at(0.05, 0.6, -0.03), 0.0044, 0.0032)),
  ];
}

function cuts(): Shape[] {
  const at = onHead;
  const cut = (blend: number, distance: Distance): Shape => shape(Bone.head, DOWN_FACE, blend, distance);
  return [
    cut(0.014, egg(at(0.118, 0.205, 0.02), [0.027, 0.036, 0.027], HEAD_PITCH - 0.25)),                    // eye socket
    cut(0.01, egg(at(0.068, 0.742, 0.018), [0.022, 0.013, 0.026], HEAD_PITCH - 0.3)),              // nostril
    cut(0.007, rod(at(0.066, 0.69, -0.037), at(0.0, 0.85, -0.03), 0.0035, 0.005)),                 // mouth
    cut(0.08, egg([0.37, 1.56, -0.4], [0.045, 0.14, 0.08], 0.3)),                                    // flank
    cut(0.03, rod([0.0, 1.62, 1.16], [0.0, 1.2, 1.12], 0.02, 0.012)),                              // between the breast muscles
    cut(0.03, rod([0.0, 1.6, -1.18], [0.0, 1.2, -1.02], 0.016, 0.03)),                             // between the thighs
  ];
}

export const createBody = (): Body => new Body([...trunk(), ...neck(), ...foreleg(), ...hindleg(), ...head()], cuts());

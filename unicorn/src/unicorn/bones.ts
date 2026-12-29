import type { Vec3 } from '../shared';

export const Bone = { body: 0, neck: 1, crest: 2, head: 3, tail: 4, earLeft: 5, earRight: 6, legs: 7 } as const;

/** Each leg has five bones, in this order. */
export const LegBone = { top: 0, upper: 1, cannon: 2, pastern: 3, hoof: 4 } as const;
const BONES_PER_LEG = 5;

export const LEG_COUNT = 4;
export const BONE_COUNT = Bone.legs + LEG_COUNT * BONES_PER_LEG;

export const legBone = (leg: number, bone: number): number => Bone.legs + leg * BONES_PER_LEG + bone;

/** Joint positions while standing still. Metres: y is up from the ground, z is forward. */
export interface LegRest {
  readonly hind: boolean;
  readonly x: number;
  /** Where the shoulder blade or thigh turns. */
  readonly pivot: readonly [y: number, z: number];
  /** Elbow or stifle. */
  readonly root: readonly [y: number, z: number];
  /** Knee or hock. */
  readonly middle: readonly [y: number, z: number];
  readonly fetlock: readonly [y: number, z: number];
  readonly coronet: readonly [y: number, z: number];
}

export const PASTERN_LENGTH = 0.17;
export const PASTERN_SLOPE = 0.5;
export const HOOF_HEIGHT = 0.1;

const coronetBelow = ([y, z]: readonly [number, number]): [number, number] =>
  [y - PASTERN_LENGTH * Math.cos(PASTERN_SLOPE), z + PASTERN_LENGTH * Math.sin(PASTERN_SLOPE)];

const FORE_FETLOCK = [0.14, 0.655] as const, HIND_FETLOCK = [0.2, -0.87] as const;

export const FORELEG: LegRest = {
  hind: false, x: 0.2, pivot: [1.84, 0.62], root: [1.16, 0.65], middle: [0.56, 0.66],
  fetlock: FORE_FETLOCK, coronet: coronetBelow(FORE_FETLOCK),
};
export const HINDLEG: LegRest = {
  hind: true, x: 0.195, pivot: [1.56, -0.74], root: [1.14, -0.53], middle: [0.66, -0.87],
  fetlock: HIND_FETLOCK, coronet: coronetBelow(HIND_FETLOCK),
};

export const NECK_PIVOT: Vec3 = [0, 1.72, 0.74];
export const CREST_PIVOT: Vec3 = [0, 2.2, 1.24];
export const HEAD_PIVOT: Vec3 = [0, 2.58, 1.56];
export const TAIL_PIVOT: Vec3 = [0, 1.93, -1.1];

const HEAD_ORIGIN = [2.63, 1.58] as const;
export const HEAD_PITCH = 0.82; // radians below level
const HEAD_AXIS = [-Math.sin(HEAD_PITCH), Math.cos(HEAD_PITCH)] as const;

/** A point on the head: across, distance down the face from the poll, and height above the head's centre line. */
export function onHead(x: number, along: number, up: number): Vec3 {
  return [
    x,
    HEAD_ORIGIN[0] + HEAD_AXIS[0] * along + HEAD_AXIS[1] * up,
    HEAD_ORIGIN[1] + HEAD_AXIS[1] * along - HEAD_AXIS[0] * up,
  ];
}

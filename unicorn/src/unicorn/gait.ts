import { Matrix4, Vector3 } from 'three';
import { TAU, clamp, mix, smoothstep, type Vec3 } from '../shared';
import {
  BONE_COUNT, Bone, CREST_PIVOT, FORELEG, HEAD_PIVOT, HINDLEG, HOOF_HEIGHT, LegBone, NECK_PIVOT, PASTERN_LENGTH, PASTERN_SLOPE,
  TAIL_PIVOT, legBone, type LegRest,
} from './bones';
import { EAR_BASE } from './parts';

const STRIDES_PER_SECOND = 1.5;
const STANCE = 0.3; // share of a stride that each hoof spends on the ground
const REACH = 0.37; // how far a planted hoof travels either side of its middle
/** Ground speed. Derived, so that planted hooves never slide. */
export const SPEED = (2 * REACH * STRIDES_PER_SECOND) / STANCE;

const BODY_CENTRE: Vec3 = [0, 1.5, 0];

interface Leg {
  readonly rest: LegRest;
  readonly side: 1 | -1;
  /** When in the stride this hoof lands. */
  readonly delay: number;
  readonly lift: number;
  /** How far the foot folds back in the air. */
  readonly fold: number;
  /** Where the middle of its step falls. */
  readonly footZ: number;
  /** How much the shoulder or hip follows the step. */
  readonly follow: number;
  readonly upperLength: number;
  readonly cannonLength: number;
}

type Point = readonly [y: number, z: number];
const length = (a: Point, b: Point): number => Math.hypot(a[0] - b[0], a[1] - b[1]);
/** Angle of a → b, measured from straight down, positive backwards: the same sense as a turn about x. */
const lean = (a: Point, b: Point): number => Math.atan2(a[1] - b[1], a[0] - b[0]);

function leg(rest: LegRest, side: 1 | -1, delay: number): Leg {
  const shared = { rest, side, delay, upperLength: length(rest.root, rest.middle), cannonLength: length(rest.middle, rest.fetlock) };
  return rest.hind
    ? { ...shared, lift: 0.36, fold: 1.25, footZ: -0.76, follow: 0.7 }
    : { ...shared, lift: 0.44, fold: 1.55, footZ: 0.72, follow: 0.62 };
}
// In bone order: left fore, right fore, left hind, right hind.
const LEGS = [leg(FORELEG, 1, 0.42), leg(FORELEG, -1, 0.32), leg(HINDLEG, 1, 0.11), leg(HINDLEG, -1, 0)];

/** Moves the bones through the gallop, and reports hooves as they land. */
export class Gait {
  /** One matrix per bone, taking a point from its place in the standing animal to where it is now. */
  readonly bones = Array.from({ length: BONE_COUNT }, () => new Matrix4());
  private phase = 0;
  private readonly wasDown = LEGS.map(() => true);
  private readonly turn = new Matrix4();
  private readonly back = new Matrix4();

  /** Calls `landed` with the position of each hoof that touches down, and `airborne` with those in flight. */
  update(dt: number, time: number, landed: (at: Vector3, side: number) => void, airborne: (at: Vector3) => void): void {
    this.phase = (this.phase + dt * STRIDES_PER_SECOND) % 1;
    const beat = (offset: number): number => Math.sin(TAU * (this.phase - offset));
    const pitch = 0.055 * beat(0.2), rise = 0.028 * beat(0.62) - 0.012;

    const body = this.bones[Bone.body];
    this.pivot(body, null, BODY_CENTRE, pitch, 0, 0.018 * beat(0));
    body.elements[13] += rise;
    const nod = 0.075 * beat(0.35) - pitch * 0.9;
    this.pivot(this.bones[Bone.neck], body, NECK_PIVOT, nod * 0.55 + 0.03, 0.03 * Math.sin(time * 0.5), 0);
    this.pivot(this.bones[Bone.crest], this.bones[Bone.neck], CREST_PIVOT, nod * 0.45, 0.02 * Math.sin(time * 0.5), 0);
    this.pivot(this.bones[Bone.head], this.bones[Bone.crest], HEAD_PIVOT, 0.06 * beat(0.5) - 0.05, 0.08 * Math.sin(time * 0.37), 0);
    this.pivot(this.bones[Bone.tail], body, TAIL_PIVOT, 0.2 + 0.12 * beat(0.1), 0.08 * Math.sin(time * 0.6 + this.phase * Math.PI), 0);
    this.flickEars(time);
    LEGS.forEach((each, i) => this.moveLeg(each, i, pitch, landed, airborne));
  }

  /** Ears lean back with the speed, and flick now and then. */
  private flickEars(time: number): void {
    for (const [bone, side, seed] of [[Bone.earLeft, 1, 0], [Bone.earRight, -1, 2.6]] as const) {
      const flick = smoothstep(0.93, 1, Math.sin(time * 1.1 + seed)) * Math.sin(time * 26) * 0.22;
      const base: Vec3 = [EAR_BASE[0] * side, EAR_BASE[1], EAR_BASE[2]];
      this.pivot(this.bones[bone], this.bones[Bone.head], base, -0.42 + flick * 0.5, side * flick, 0);
    }
  }

  private moveLeg(
    { rest, side, delay, lift, fold, footZ, follow, upperLength, cannonLength }: Leg, index: number, pitch: number,
    landed: (at: Vector3, side: number) => void, airborne: (at: Vector3) => void,
  ): void {
    const step = (this.phase - delay + 1) % 1, down = step < STANCE;
    let foot: number, slope: number, height = 0, folded = 0;
    if (down) {
      const load = Math.sin((step / STANCE) * Math.PI); // the fetlock sinks as weight comes on
      foot = REACH - (step / STANCE) * 2 * REACH;
      slope = 0.45 + 0.42 * load;
    } else {
      const swing = (step - STANCE) / (1 - STANCE);
      foot = -REACH + smoothstep(0, 1, swing) * 2 * REACH;
      slope = 0.45;
      folded = Math.sin(swing * Math.PI) ** 0.8;
      height = Math.sin(swing ** 0.8 * Math.PI) ** 1.2 * lift;
    }

    // Shoulder or hip first, then knee and fetlock to reach the ground, all in the body's own frame.
    const topTurn = -foot * follow;
    const root = turned(rest.root, rest.pivot, topTurn);
    const coronetZ = footZ + foot;
    const target = this.toBody([HOOF_HEIGHT + height + PASTERN_LENGTH * Math.cos(slope), coronetZ - PASTERN_LENGTH * Math.sin(slope)], pitch);
    const [middle, fetlock] = bend(root, target, upperLength, cannonLength, rest.hind ? -1 : 1);
    const cannonTurn = lean(middle, fetlock) - lean(rest.middle, rest.fetlock);
    const pasternTurn = mix(PASTERN_SLOPE - slope - pitch, cannonTurn + fold, folded);
    const hoofTurn = mix(-pitch, pasternTurn + 0.3, folded);
    const coronet = turned([fetlock[0] + rest.coronet[0] - rest.fetlock[0], fetlock[1] + rest.coronet[1] - rest.fetlock[1]], fetlock, pasternTurn);

    this.place(legBone(index, LegBone.top), rest.pivot, rest.pivot, topTurn);
    this.place(legBone(index, LegBone.upper), rest.root, root, lean(root, middle) - lean(rest.root, rest.middle));
    this.place(legBone(index, LegBone.cannon), rest.middle, middle, cannonTurn);
    this.place(legBone(index, LegBone.pastern), rest.fetlock, fetlock, pasternTurn);
    this.place(legBone(index, LegBone.hoof), rest.coronet, coronet, hoofTurn);

    if (down && !this.wasDown[index]) landed(_point.set(side * rest.x, 0, coronetZ + 0.05), side);
    if (!down) airborne(_point.set(side * rest.x, height + 0.05, coronetZ));
    this.wasDown[index] = down;
  }

  /** World to body frame, in the plane the legs swing in. */
  private toBody([y, z]: Point, pitch: number): Point {
    const { elements } = this.bones[Bone.body];
    return turned([y - elements[13], z - elements[14]], [0, 0], -pitch);
  }

  /** `out` = parent, then a turn about `at`. */
  private pivot(out: Matrix4, parent: Matrix4 | null, at: Vec3, x: number, y: number, z: number): void {
    out.makeRotationX(x).multiply(this.turn.makeRotationY(y)).multiply(this.turn.makeRotationZ(z));
    out.premultiply(this.back.makeTranslation(...at)).multiply(this.back.makeTranslation(-at[0], -at[1], -at[2]));
    if (parent) out.premultiply(parent);
  }

  /** Puts a leg bone's joint, at `from` when standing, at `to`, turned about it. */
  private place(bone: number, from: Point, to: Point, angle: number): void {
    this.bones[bone].makeRotationX(angle)
      .premultiply(this.back.makeTranslation(0, to[0], to[1]))
      .multiply(this.back.makeTranslation(0, -from[0], -from[1]))
      .premultiply(this.bones[Bone.body]);
  }
}

const _point = new Vector3();

function turned([y, z]: Point, [cy, cz]: Point, angle: number): Point {
  const c = Math.cos(angle), s = Math.sin(angle), dy = y - cy, dz = z - cz;
  return [cy + dy * c - dz * s, cz + dy * s + dz * c];
}

/** Two bones reaching from `root` towards `target`: returns the joint between them, and where the end gets to. */
function bend(root: Point, target: Point, first: number, second: number, forward: 1 | -1): [middle: Point, end: Point] {
  const wanted = length(root, target);
  const reach = clamp(wanted, Math.abs(first - second) + 0.02, (first + second) * 0.999);
  const dy = (target[0] - root[0]) / wanted, dz = (target[1] - root[1]) / wanted;
  const angle = Math.acos(clamp((reach * reach + first * first - second * second) / (2 * reach * first), -1, 1)) * forward;
  const along = first * Math.cos(angle), aside = first * Math.sin(angle);
  return [[root[0] + dy * along + dz * aside, root[1] + dz * along - dy * aside], [root[0] + dy * reach, root[1] + dz * reach]];
}

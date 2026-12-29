import { DataTexture, FloatType, RGBAFormat, Vector3, type Matrix4 } from 'three';
import { TAU, mix, rand, type Vec3 } from '../shared';
import { neckPoint } from './anatomy';
import { Bone, FORELEG, HINDLEG, LEG_COUNT, LegBone, legBone, onHead } from './bones';
import { SPEED } from './gait';

/** Points along each guide hair. Matches GUIDE_POINTS in the strand shader. */
export const GUIDE_POINTS = 12;

const GRAVITY = 9.8;
const MAX_STEP_SECONDS = 1 / 110;
const WIND: Vec3 = [0.5, 0.15, -SPEED - 0.8];
const KEEP = 0.995; // share of its speed a hair keeps each step

interface Style {
  /** How strongly the hair springs back to the way it grows. */
  readonly stiffness: number;
  /** How strongly the wind carries it. */
  readonly drag: number;
  /** Radius of the lock of strands grown around it. */
  readonly spread: number;
  readonly strands: number;
}
const MANE: Style = { stiffness: 3, drag: 1.7, spread: 0.042, strands: 58 };
const FORELOCK: Style = { stiffness: 9, drag: 2.2, spread: 0.016, strands: 36 };
const TAIL: Style = { stiffness: 3, drag: 2, spread: 0.042, strands: 72 };
const FEATHER: Style = { stiffness: 70, drag: 3, spread: 0.014, strands: 34 };
const BEARD: Style = { stiffness: 26, drag: 2.6, spread: 0.01, strands: 30 };

export interface Guide {
  readonly style: Style;
  readonly bone: number;
  /** On the standing animal. */
  readonly root: Vec3;
  readonly grows: Vec3;
  readonly length: number;
  readonly seed: number;
  /** Another guide close by. Strands grow between the two, so locks merge. */
  readonly neighbour: number;
}

/** Spheres that keep hair out of the body, on the standing animal. */
const COLLIDERS: readonly { bone: number; at: Vec3; radius: number }[] = [
  ...[0.08, 0.26, 0.44, 0.62, 0.8, 0.96].flatMap(share => [0, 0.55].map(up => {
    const { at, halfWidth } = neckPoint(share, up);
    return { bone: share < 0.55 ? Bone.neck : Bone.crest, at, radius: halfWidth * (up ? 1.08 : 1.25) };
  })),
  { bone: Bone.body, at: [0, 1.62, 0.55], radius: 0.36 },
  { bone: Bone.body, at: [0, 1.6, -0.75], radius: 0.36 },
  { bone: Bone.tail, at: [0, 1.92, -1.04], radius: 0.08 },
  { bone: Bone.tail, at: [0, 1.89, -1.15], radius: 0.06 },
  { bone: Bone.head, at: onHead(0, 0.16, -0.02), radius: 0.115 },
  { bone: Bone.head, at: onHead(0, 0.36, 0), radius: 0.088 },
];

/** Places every guide hair. */
function plant(): Guide[] {
  const guides: Guide[] = [];
  const group = (count: number, style: Style, make: (share: number, i: number) => Pick<Guide, 'bone' | 'root' | 'grows' | 'length'>): void => {
    const first = guides.length;
    for (let i = 0; i < count; i++) {
      const neighbour = first + (i + 1 < count ? i + 1 : Math.max(0, i - 1));
      guides.push({ style, seed: Math.random() * 100, neighbour, ...make(i / Math.max(1, count - 1), i) });
    }
  };
  for (const side of [-1, 1]) {
    group(46, MANE, share => {
      const along = mix(0.05, 1, share), { at } = neckPoint(along, 0.95);
      return {
        bone: along < 0.55 ? Bone.neck : Bone.crest, root: [side * rand(0.004, 0.03), at[1], at[2] + rand(-0.01, 0.01)],
        grows: [side * 0.75, -0.45, -0.45], length: rand(0.62, 0.95) * (0.8 + 0.3 * Math.sin(along * 3)),
      };
    });
  }
  group(11, FORELOCK, share => ({
    bone: Bone.head, root: onHead(mix(-0.045, 0.045, share), rand(0.03, 0.08), 0.082),
    grows: [mix(-0.5, 0.5, share), -0.35, 0.8], length: rand(0.24, 0.34),
  }));
  group(60, TAIL, share => {
    const angle = share * TAU * 7, radius = mix(0.07, 0.03, share), lift = 0.4 + 0.6 * Math.sin(angle); // mostly on top, falling to both sides
    return {
      bone: Bone.tail, root: [Math.cos(angle) * radius, mix(1.95, 1.87, share) + lift * radius * 1.15, mix(-1.03, -1.25, share)],
      grows: [Math.cos(angle) * 0.4, 0.1, -0.9], length: rand(1.0, 1.42),
    };
  });
  for (let leg = 0; leg < LEG_COUNT; leg++) {
    const { x, fetlock } = leg < 2 ? FORELEG : HINDLEG, centre = leg % 2 ? -x : x;
    group(9, FEATHER, share => {
      const angle = mix(-2, 2, share), side = Math.sin(angle), back = -Math.cos(angle);
      return {
        bone: legBone(leg, LegBone.pastern), root: [centre + side * 0.04, fetlock[0] + rand(-0.02, 0.05), fetlock[1] + back * 0.044],
        grows: [side * 0.45, -0.85, back * 0.5], length: rand(0.12, 0.19),
      };
    });
  }
  group(5, BEARD, share => ({
    bone: Bone.head, root: onHead(mix(-0.016, 0.016, share), 0.74, -0.088), grows: [0, -0.9, -0.4], length: rand(0.12, 0.19),
  }));
  return guides;
}

/** The hairs that are really simulated. Every visible strand follows two of them. */
export class Guides {
  readonly list = plant();
  readonly texture: DataTexture;
  private readonly now: Float32Array<ArrayBuffer>;
  private readonly before: Float32Array;
  private readonly colliders = COLLIDERS.map(() => new Vector3());

  constructor(private readonly bones: readonly Matrix4[]) {
    this.now = new Float32Array(this.list.length * GUIDE_POINTS * 4);
    this.before = new Float32Array(this.now.length);
    this.texture = new DataTexture(this.now, GUIDE_POINTS, this.list.length, RGBAFormat, FloatType);
    this.list.forEach((guide, g) => {
      const segment = guide.length / (GUIDE_POINTS - 1);
      for (let i = 0; i < GUIDE_POINTS; i++) for (let axis = 0; axis < 3; axis++) {
        this.now[(g * GUIDE_POINTS + i) * 4 + axis] = guide.root[axis] + guide.grows[axis] * segment * i;
      }
    });
    this.before.set(this.now);
  }

  update(dt: number, time: number): void {
    if (dt <= 0) return;
    COLLIDERS.forEach(({ bone, at }, i) => this.colliders[i].set(...at).applyMatrix4(this.bones[bone]));
    const steps = Math.ceil(dt / MAX_STEP_SECONDS), h = dt / steps;
    this.list.forEach((guide, g) => {
      _root.set(...guide.root).applyMatrix4(this.bones[guide.bone]);
      _grows.set(...guide.grows).transformDirection(this.bones[guide.bone]);
      for (let step = 0; step < steps; step++) {
        this.drift(guide, g, h, time);
        this.constrain(guide, g);
      }
    });
    this.texture.needsUpdate = true;
  }

  /** Gravity, wind and spring. */
  private drift({ style: { stiffness, drag }, seed }: Guide, g: number, h: number, time: number): void {
    const { now, before } = this, first = g * GUIDE_POINTS * 4;
    const gust = 0.6 + 0.4 * Math.sin(time * 2.3 + seed) * Math.sin(time * 0.7 + seed * 2.1);
    const wind = [
      WIND[0] + Math.sin(time * 3.1 + seed) * 0.9, WIND[1] + Math.sin(time * 2.2 + seed * 1.3) * 0.6, WIND[2] * gust,
    ];
    const pull = [_grows.x * stiffness, _grows.y * stiffness - GRAVITY, _grows.z * stiffness];
    now[first] = _root.x; now[first + 1] = _root.y; now[first + 2] = _root.z;
    for (let i = 1; i < GUIDE_POINTS; i++) {
      // A gust travels down the hair as a ripple.
      const ripple = Math.sin(time * 9 - i * 0.75 + seed) * 0.8;
      for (let axis = 0; axis < 3; axis++) {
        const at = first + i * 4 + axis, speed = (now[at] - before[at]) / h;
        before[at] = now[at];
        now[at] += (speed * KEEP + (pull[axis] + drag * (wind[axis] + (axis === 1 ? ripple : 0) - speed)) * h) * h;
      }
    }
  }

  /** Keeps each point the right distance from the one before it, and out of the body and the ground. */
  private constrain({ length }: Guide, g: number): void {
    const { now: p, before } = this, first = g * GUIDE_POINTS * 4, segment = length / (GUIDE_POINTS - 1);
    for (let i = 1; i < GUIDE_POINTS; i++) {
      const at = first + i * 4, from = at - 4;
      const dx = p[at] - p[from], dy = p[at + 1] - p[from + 1], dz = p[at + 2] - p[from + 2];
      const fit = segment / (Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6);
      const x = p[from] + dx * fit, y = p[from + 1] + dy * fit, z = p[from + 2] + dz * fit;
      before[at] += (x - p[at]) * 0.9; before[at + 1] += (y - p[at + 1]) * 0.9; before[at + 2] += (z - p[at + 2]) * 0.9;
      p[at] = x; p[at + 1] = y; p[at + 2] = z;
      this.pushOut(at);
      if (p[at + 1] < 0.02) p[at + 1] = 0.02;
    }
  }

  private pushOut(at: number): void {
    const p = this.now;
    for (let c = 0; c < COLLIDERS.length; c++) {
      const centre = this.colliders[c], { radius } = COLLIDERS[c];
      const dx = p[at] - centre.x, dy = p[at + 1] - centre.y, dz = p[at + 2] - centre.z, d2 = dx * dx + dy * dy + dz * dz;
      if (d2 >= radius * radius) continue;
      const out = radius / (Math.sqrt(d2) || 1e-6);
      p[at] = centre.x + dx * out; p[at + 1] = centre.y + dy * out; p[at + 2] = centre.z + dz * out;
    }
  }
}

const _root = new Vector3(), _grows = new Vector3();

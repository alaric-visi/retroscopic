import { Vector3 } from 'three';
import { TAU, mix, type Vec3 } from '../shared';
import { Bone, FORELEG, HEAD_PITCH, HINDLEG, HOOF_HEIGHT, LEG_COUNT, onHead } from './bones';
import { Part, hoofBone, singleBone, type SkinBuilder, type Vertex } from './skin';

/* The hard parts, and the ears: built as grids of points and pinned to one bone each. */

type GridPoint = Pick<Vertex, 'at'> & Partial<Omit<Vertex, 'at' | 'normal'>>;

/** Adds a curved sheet given as a function of (row, column), working out its normals from its neighbours. */
function addSheet(
  skin: SkinBuilder, rows: number, columns: number, base: Omit<Vertex, 'at' | 'normal'>, point: (u: number, v: number) => GridPoint,
): void {
  const first = skin.vertexCount, stride = columns + 1;
  const du = new Vector3(), dv = new Vector3(), e = 1e-3;
  for (let i = 0; i <= rows; i++) for (let j = 0; j <= columns; j++) {
    const u = i / rows, v = j / columns, here = point(u, v);
    const u0 = Math.max(u - e, 0), u1 = Math.min(u + e, 1);
    du.set(...point(u1, v).at).sub(new Vector3(...point(u0, v).at));
    dv.set(...point(u, v + e).at).sub(new Vector3(...point(u, v - e).at));
    const n = dv.cross(du).normalize();
    skin.vertex({ ...base, ...here, normal: [n.x, n.y, n.z] });
  }
  const triangles: number[] = [];
  for (let i = 0; i < rows; i++) for (let j = 0; j < columns; j++) {
    const a = i * stride + j, b = a + stride;
    triangles.push(a, a + 1, b, b, a + 1, b + 1);
  }
  skin.triangles(triangles, first);
}

export function addHooves(skin: SkinBuilder): void {
  for (let leg = 0; leg < LEG_COUNT; leg++) {
    const { x, coronet: [y, z], hind } = leg < 2 ? FORELEG : HINDLEG;
    const centre = leg % 2 ? -x : x, long = hind ? 1.08 : 1.02;
    const base = { part: Part.hoof, bones: singleBone(hoofBone(leg)) };
    const ring = (down: number, angle: number, radius: number, lift = 0): Vec3 => {
      const front = Math.cos(angle), forward = 0.055 * down + (front < 0 ? 0.012 * down * front : 0);
      return [centre + Math.sin(angle) * radius, y + 0.012 - (HOOF_HEIGHT + 0.012) * down + lift, z + forward + front * radius * long];
    };
    addSheet(skin, 12, 32, base, (u, v) => ({
      at: ring(u, -v * TAU, mix(0.0535, 0.072, u) + 0.004 * Math.sin(Math.min(u * 6, 1) * Math.PI)),
      coord: [u, v], open: mix(0.75, 1, u),
    }));
    // The sole: flat, with a hollow in the middle.
    addSheet(skin, 5, 32, { ...base, tone: 0.3 }, (u, v) => ({
      at: ring(1, -v * TAU, 0.072 * (1 - u * 0.999), 0.012 * Math.sin(Math.min(u * 2, 1) * Math.PI * 0.5)), coord: [1, v], open: 1 - u * 0.5,
    }));
  }
}

const HORN_LENGTH = 0.8, HORN_RADIUS = 0.05, HORN_TURNS = 11;
const HORN_BASE = onHead(0, 0.15, 0.07);
const HORN_AIM = new Vector3(0, 0.42, 0.91).normalize();
export const HORN_TIP: Vec3 = [0, HORN_BASE[1] + HORN_AIM.y * HORN_LENGTH, HORN_BASE[2] + HORN_AIM.z * HORN_LENGTH];

export function addHorn(skin: SkinBuilder): void {
  const up = new Vector3(0, HORN_AIM.z, -HORN_AIM.y);
  addSheet(skin, 180, 36, { part: Part.horn, bones: singleBone(Bone.head) }, (u, v) => {
    const angle = v * TAU, twist = 2 * angle - u ** 0.9 * TAU * HORN_TURNS;
    const ridge = Math.abs(Math.sin(twist * 0.5)); // two rounded strands with a sharp groove between them
    const radius = (HORN_RADIUS * (1 - u) ** 0.88 + 0.0015) * (0.76 + 0.24 * Math.sqrt(ridge));
    const across = Math.cos(angle) * radius, lift = Math.sin(angle) * radius, along = u * HORN_LENGTH;
    return {
      at: [across, HORN_BASE[1] + HORN_AIM.y * along + up.y * lift, HORN_BASE[2] + HORN_AIM.z * along + up.z * lift],
      coord: [u, ridge], open: 0.35 + 0.65 * ridge,
    };
  });
}

const EYE_RADIUS = 0.039;

export function addEyes(skin: SkinBuilder): void {
  const c = Math.cos(HEAD_PITCH), s = Math.sin(HEAD_PITCH);
  for (const side of [-1, 1]) {
    const [cx, cy, cz] = onHead(side * 0.083, 0.205, 0.02);
    addSheet(skin, 24, 32, { part: Part.eye, bones: singleBone(Bone.head) }, (u, v) => {
      // Poles face sideways, so rings of points circle the pupil.
      const tilt = u * Math.PI * 0.6, turn = side * v * TAU;
      const bulge = 1 + 0.06 * Math.max(0, 1 - tilt / 0.75);
      const out = Math.cos(tilt) * bulge, along = Math.sin(tilt) * Math.cos(turn), up = Math.sin(tilt) * Math.sin(turn);
      return {
        at: [cx + side * out * EYE_RADIUS, cy + (up * c - along * s) * EYE_RADIUS, cz + (along * c + up * s) * EYE_RADIUS],
        coord: [along, up], open: 0.9,
      };
    });
  }
}

const EAR_LENGTH = 0.205;
/** Left ear; the right is its mirror image. */
export const EAR_BASE = onHead(0.062, 0.035, 0.07);

export function addEars(skin: SkinBuilder): void {
  const aim = new Vector3(0.2, 0.95, 0.12).normalize();
  const facing = new Vector3(0.45, -0.1, 0.9).normalize(); // the way the ear's opening points
  const across = new Vector3().crossVectors(aim, facing).normalize();
  facing.crossVectors(across, aim);
  for (const side of [1, -1]) {
    const bones = singleBone(side > 0 ? Bone.earLeft : Bone.earRight);
    const [bx, by, bz] = EAR_BASE;
    const surface = (thickness: number) => (u: number, v: number): GridPoint => {
      const wrap = mix(2.7, 1.25, Math.min(u * 1.6, 1)) * (v * 2 - 1) * side;
      const width = 0.004 + 0.037 * Math.sin(Math.PI * Math.min(0.24 + u * 0.8, 1)) ** 0.8 * (1 - u ** 5) - thickness;
      const p = new Vector3(bx, by, bz)
        .addScaledVector(aim, u * EAR_LENGTH - 0.02)
        .addScaledVector(across, Math.sin(wrap * side) * width * side)
        .addScaledVector(facing, -Math.cos(wrap) * width + 0.022 * u * u);
      return { at: [p.x * side, p.y, p.z], coord: [u, v * 2 - 1] };
    };
    const flow: Vec3 = [aim.x * side, aim.y, aim.z];
    addSheet(skin, 18, 18, { part: Part.coat, bones, flow, tone: 0.92 }, surface(0));
    addSheet(skin, 18, 18, { part: Part.earInside, bones, flow, open: 0.55, tone: 0.6 }, (u, v) => surface(0.004)(u, 1 - v));
  }
}

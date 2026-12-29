import { BufferAttribute, BufferGeometry, Float32BufferAttribute, IcosahedronGeometry, Vector3 } from 'three';
import { TAU, mix, rand, type Vec3 } from './shared';

/** How a vertex looks and moves. */
export interface Finish {
  /** Brightness of the surface. */
  readonly tone: number;
  /** How far the wind, or a wing beat, moves it. */
  readonly flex?: number;
  /** Share of light that passes through, for leaves. */
  readonly thin?: number;
}

/** Builds a shape out of curved sheets, joining them into one mesh. */
export class MeshBuilder {
  private readonly position: number[] = [];
  private readonly finish: number[] = [];
  private readonly index: number[] = [];

  /** A sheet of points given as a function of two numbers from 0 to 1. */
  sheet(rows: number, columns: number, point: (u: number, v: number) => Vec3, finish: (u: number, v: number) => Finish): this {
    const first = this.position.length / 3, stride = columns + 1;
    for (let i = 0; i <= rows; i++) for (let j = 0; j <= columns; j++) {
      const { tone, flex = 0, thin = 0 } = finish(i / rows, j / columns);
      this.position.push(...point(i / rows, j / columns));
      this.finish.push(tone, flex, thin);
    }
    for (let i = 0; i < rows; i++) for (let j = 0; j < columns; j++) {
      const a = first + i * stride + j, b = a + stride;
      this.index.push(a, b, a + 1, b, b + 1, a + 1);
    }
    return this;
  }

  /** A tube along a path. */
  tube(rows: number, sides: number, path: (u: number) => Vec3, radius: (u: number, angle: number) => number, finish: (u: number, v: number) => Finish): this {
    const along = new Vector3(), side = new Vector3(), up = new Vector3();
    return this.sheet(rows, sides, (u, v) => {
      const from = path(Math.max(u - 0.01, 0)), to = path(Math.min(u + 0.01, 1)), [x, y, z] = path(u);
      along.set(to[0] - from[0], to[1] - from[1], to[2] - from[2]).normalize();
      side.set(0.31, 0.12, 0.94).cross(along).normalize();
      up.crossVectors(along, side);
      const angle = v * TAU, r = radius(u, angle), a = Math.cos(angle) * r, b = Math.sin(angle) * r;
      return [x + side.x * a + up.x * b, y + side.y * a + up.y * b, z + side.z * a + up.z * b];
    }, finish);
  }

  build(): BufferGeometry {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(this.position, 3));
    geometry.setAttribute('aFinish', new Float32BufferAttribute(this.finish, 3));
    geometry.setIndex(this.index);
    geometry.computeVertexNormals();
    return geometry;
  }
}

export function palm(): BufferGeometry {
  const mesh = new MeshBuilder(), leanX = rand(0.7, 1.5), leanZ = rand(-0.5, 0.5);
  const trunk = (u: number): Vec3 => [leanX * u ** 1.7, u * 6.4 - 0.3, leanZ * u ** 1.7];
  const ringed = (u: number): number => 0.5 + 0.5 * Math.sin(u * 210);
  mesh.tube(110, 10, trunk, u => 0.19 - 0.09 * u + 0.12 * Math.exp(-u * 16) + 0.016 * ringed(u), u => ({ tone: 0.11 + 0.07 * ringed(u), flex: u * u * 0.05 }));
  const [tx, ty, tz] = trunk(1);
  for (let i = 0; i < 7; i++) { // coconuts
    const angle = (i / 7) * TAU, cx = tx + Math.cos(angle) * 0.2, cz = tz + Math.sin(angle) * 0.2;
    mesh.sheet(6, 8, (u, v) => {
      const r = Math.sin(u * Math.PI) * 0.12;
      return [cx + Math.cos(v * TAU) * r, ty - 0.16 + Math.cos(u * Math.PI) * 0.14, cz + Math.sin(v * TAU) * r];
    }, () => ({ tone: 0.09, flex: 0.05 }));
  }
  const fronds = 17;
  for (let f = 0; f < fronds; f++) {
    const old = f / fronds, angle = f * 2.4 + rand(-0.15, 0.15), length = rand(2.4, 3.1), raise = mix(1.25, -0.15, old), droop = rand(1.5, 2.2);
    const c = Math.cos(angle), s = Math.sin(angle);
    const rib = (u: number): Vec3 => {
      const out = length * (u - 0.16 * u * u * (1 + old));
      return [tx + c * out, ty + raise * u - droop * u * u, tz + s * out];
    };
    mesh.tube(10, 4, rib, u => 0.022 * (1 - u) + 0.004, u => ({ tone: 0.16, flex: 0.05 + u * 0.25 }));
    const leaflets = 26;
    for (let l = 0; l < leaflets * 2; l++) {
      const u = 0.1 + 0.89 * (Math.floor(l / 2) / leaflets), side = l % 2 ? 1 : -1, [x, y, z] = rib(u);
      const long = 0.62 * Math.sin(Math.PI * Math.min(u * 0.92 + 0.12, 1)) ** 0.7 * rand(0.85, 1.1), hang = rand(0.35, 0.7), wide = 0.075;
      mesh.sheet(3, 1, (t, v) => {
        const reach = long * t, forward = reach * 0.55 + (v - 0.5) * wide * (1 - t * t), out = reach * 0.8 * side;
        return [x + c * forward - s * out, y - hang * reach * (0.35 + t), z + s * forward + c * out];
      }, t => ({ tone: 0.13 + 0.05 * t, flex: 0.05 + u * 0.25 + t * 0.12, thin: 0.55 }));
    }
  }
  return mesh.build();
}

export function grassTuft(): BufferGeometry {
  const mesh = new MeshBuilder();
  for (let i = 0; i < 20; i++) {
    const angle = rand(0, TAU), root = rand(0, 0.16), tall = rand(0.3, 0.85), lean = rand(0.12, 0.6), c = Math.cos(angle), s = Math.sin(angle);
    mesh.sheet(3, 1, (u, v) => {
      const out = root + lean * u * u, wide = (v - 0.5) * 0.026 * (1 - u * 0.92);
      return [c * out - s * wide, tall * (u - 0.25 * u * u * lean), s * out + c * wide];
    }, u => ({ tone: 0.10 + 0.13 * u, flex: u * u * 0.30, thin: 0.5 }));
  }
  return mesh.build();
}

/** A weathered lump. `detail` sets how many facets it has. */
export function stone(detail: number, roughness: number): BufferGeometry {
  const geometry = new IcosahedronGeometry(1, detail), position = geometry.attributes.position, p = new Vector3();
  const bumps = Array.from({ length: 14 }, () => ({ way: new Vector3().randomDirection(), size: rand(-1, 1) * roughness }));
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i).normalize();
    let r = 1;
    for (const { way, size } of bumps) r += size * Math.max(0, p.dot(way) - 0.35) ** 1.4;
    r += roughness * 0.16 * Math.sin(p.x * 9 + p.y * 4) * Math.sin(p.y * 11 - p.z * 5);
    position.setXYZ(i, p.x * r, p.y * r, p.z * r);
  }
  const finish = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) finish[i * 3] = 0.17;
  geometry.setAttribute('aFinish', new BufferAttribute(finish, 3));
  geometry.deleteAttribute('uv');
  geometry.computeVertexNormals();
  return geometry;
}

/** A ribbed fan, like a scallop. */
export function shell(): BufferGeometry {
  return new MeshBuilder().sheet(7, 34, (u, v) => {
    const angle = (v - 0.5) * 2.3, rib = 0.5 + 0.5 * Math.cos(v * TAU * 9), r = u * (1 + 0.05 * rib) * (1 - 0.15 * Math.abs(v - 0.5));
    return [Math.sin(angle) * r, 0.36 * Math.sin(u * Math.PI * 0.85) * (1 - 1.6 * (v - 0.5) ** 2) + 0.05 * rib * u, Math.cos(angle) * r - 0.5];
  }, (u, v) => ({ tone: 0.34 + 0.22 * Math.cos(v * TAU * 9) * u + 0.1 * Math.sin(u * 22), thin: 0.1 })).build();
}

export function starfish(): BufferGeometry {
  return new MeshBuilder().sheet(7, 50, (u, v) => {
    const arm = Math.abs(((v * 5) % 1) - 0.5) * 2, r = u * (0.32 + 0.68 * (1 - Math.min(arm * 1.05, 1)) ** 1.3);
    return [Math.cos(v * TAU) * r, 0.17 * (1 - u) ** 0.8 * (1 - arm * 0.4 * u) + 0.02 * Math.sin(u * 30) * (1 - u), Math.sin(v * TAU) * r];
  }, u => ({ tone: 0.24 + 0.1 * Math.sin(u * 30) })).build();
}

export function driftwood(): BufferGeometry {
  const mesh = new MeshBuilder();
  const limb = (from: Vec3, to: Vec3, thick: number, bend: number): void => {
    mesh.tube(26, 9, u => [
      mix(from[0], to[0], u) + bend * Math.sin(u * 5), mix(from[1], to[1], u) + bend * 0.6 * Math.sin(u * Math.PI), mix(from[2], to[2], u) + bend * Math.cos(u * 4) - bend,
    ], (u, angle) => thick * (1 - u * 0.75) * (1 + 0.16 * Math.sin(angle * 3 + u * 5) + 0.07 * Math.sin(angle * 7)), (u, v) => ({ tone: 0.21 + 0.08 * Math.sin(v * 44 + u * 9) }));
  };
  limb([0, 0, -1.1], [0.1, 0.1, 1.2], 0.12, 0.1);
  limb([0.06, 0.08, -0.1], [0.75, 0.55, 0.55], 0.06, 0.07);
  limb([0.02, 0.08, 0.4], [-0.45, 0.4, 1.0], 0.045, 0.05);
  limb([0.4, 0.33, 0.25], [0.5, 0.75, 0.75], 0.028, 0.04);
  return mesh.build();
}

/** A gull gliding along +z. `flex` holds how far out along the wing each point is: + right, − left. */
export function gull(): BufferGeometry {
  const mesh = new MeshBuilder();
  mesh.tube(18, 10, u => [0, 0.02 * Math.sin(u * Math.PI), mix(-0.34, 0.36, u)], u => 0.075 * Math.sin(Math.PI * Math.min(0.05 + u * 0.97, 1)) ** 0.7 + 0.004, u => ({ tone: 0.5 - 0.3 * Number(u > 0.93) }));
  mesh.sheet(4, 6, (u, v) => [(v - 0.5) * (0.06 + 0.2 * u), 0, mix(-0.26, -0.5, u) + 0.05 * Math.abs(v - 0.5)], () => ({ tone: 0.5, thin: 0.4 }));
  for (const side of [-1, 1]) {
    mesh.sheet(24, 5, (u, v) => {
      const span = u * 0.95, lead = 0.12 + 0.10 * Math.sin(u * 2.6) - 0.34 * Math.max(0, u - 0.45) ** 1.2;
      const feathers = u > 0.55 ? 0.03 * Math.abs(((u * 24) % 2) - 1) : 0, chord = 0.24 * (1 - u ** 2.4) ** 0.6 + 0.02 - feathers;
      return [side * (0.05 + span), 0.03 + 0.02 * Math.sin(v * Math.PI), lead - v * chord];
    }, (u, v) => ({ tone: mix(0.46, 0.10, Number(u > 0.84)) - 0.08 * v, flex: side * u, thin: 0.45 }));
  }
  return mesh.build();
}

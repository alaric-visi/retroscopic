/**
 * The parts the lattice is built from. Pillars and balls keep swelling and shrinking, so each
 * corner is stored in two halves: `fixed + scaled * size`, where `size` is the current radius.
 */
import type { Vec3 } from './camera';
import { PART, type Part } from './constants';

export interface Mesh {
  readonly vertices: Float32Array;
  readonly indices: Uint16Array;
}

/** Floats per corner: fixed xyz, scaled xyz, normal xyz, part, openness. */
export const VERTEX_LAYOUT = [3, 3, 3, 2] as const;

/** A length that is part constant and part a multiple of the radius. */
interface Length { readonly fixed: number; readonly scaled: number }

/** A point on the outline that is spun round the x axis to make a solid. */
interface OutlinePoint {
  readonly along: Length;
  readonly out: Length;
  readonly open: number; // 1 in the open, less in a crevice
}

const TYPICAL_PILLAR = 0.08; // slopes are worked out for this size; the error at other sizes is too small to see
const TYPICAL_BALL = 0.22;

const fixed = (value: number): Length => ({ fixed: value, scaled: 0 });
const scaled = (value: number, extra = 0): Length => ({ fixed: extra, scaled: value });
const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const times = (a: Vec3, k: number): Vec3 => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 =>
  [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: Vec3): Vec3 => times(a, 1 / Math.hypot(...a));
const round = (turn: number): Vec3 => [0, Math.cos(turn * 2 * Math.PI), Math.sin(turn * 2 * Math.PI)];

class MeshBuilder {
  private readonly vertices: number[] = [];
  private readonly indices: number[] = [];
  private count = 0;

  corner(fixedPart: Vec3, scaledPart: Vec3, normal: Vec3, part: Part, open = 1): number {
    this.vertices.push(...fixedPart, ...scaledPart, ...normal, part, open);
    return this.count++;
  }

  triangle(a: number, b: number, c: number): void {
    this.indices.push(a, b, c);
  }

  /** Joins two rows of corners with a strip of squares. */
  strip(rowA: readonly number[], rowB: readonly number[]): void {
    for (let i = 0; i + 1 < rowA.length; i++) {
      this.triangle(rowA[i], rowB[i + 1], rowB[i]);
      this.triangle(rowA[i], rowA[i + 1], rowB[i + 1]);
    }
  }

  /** Spins one straight piece of outline round the x axis. `turn` maps the solid on to another axis. */
  spin(from: OutlinePoint, to: OutlinePoint, sides: number, size: number, part: Part, turn = (p: Vec3): Vec3 => p): void {
    const rise = to.along.fixed - from.along.fixed + (to.along.scaled - from.along.scaled) * size;
    const widen = to.out.fixed - from.out.fixed + (to.out.scaled - from.out.scaled) * size;
    const row = ({ along, out, open }: OutlinePoint): number[] =>
      Array.from({ length: sides + 1 }, (_, i) => {
        const outward = round(i / sides);
        const place = (half: keyof Length): Vec3 => turn(add([along[half], 0, 0], times(outward, out[half])));
        const normal = turn(unit(add([-widen, 0, 0], times(outward, rise))));
        return this.corner(place('fixed'), place('scaled'), normal, part, open);
      });
    this.strip(row(from), row(to));
  }

  /** A straight rod. Its middle line runs between the two ends; `thick` is measured out from there. */
  rod(ends: readonly [Vec3, Vec3], offset: Vec3, thick: Length, sides: number, part: Part): void {
    const forward = unit(add(ends[1], times(ends[0], -1)));
    const sideways = unit(cross(forward, Math.abs(forward[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]));
    const up = cross(forward, sideways);
    const rows = ends.map(end => Array.from({ length: sides + 1 }, (_, i) => {
      const [, c, s] = round(i / sides);
      const outward = add(times(sideways, c), times(up, s));
      return this.corner(add(end, times(outward, thick.fixed)), add(offset, times(outward, thick.scaled)), outward, part);
    }));
    this.strip(rows[0], rows[1]);
  }

  /** A flat, outward-facing polygon. */
  polygon(corners: readonly { readonly fixed: Vec3; readonly scaled: Vec3 }[], normal: Vec3, part: Part): void {
    const ids = corners.map(corner => this.corner(corner.fixed, corner.scaled, normal, part));
    for (let i = 1; i + 1 < ids.length; i++) this.triangle(ids[0], ids[i], ids[i + 1]);
  }

  build(): Mesh {
    return { vertices: new Float32Array(this.vertices), indices: new Uint16Array(this.indices) };
  }
}

// ---- pillars ------------------------------------------------------------------

interface Band { readonly from: number; readonly to: number; readonly radius: Length; readonly part: Part }

const LONG_BAND = 0.06; // longer than this, only the ends are shaded by their neighbours
const RIBS = 9;

/** Half a strut, from the hub (0) to the flange where it meets its neighbour (1). */
function strutBands(ribbed: boolean): Band[] {
  const tube = (from: number, to: number): Band => ({ from, to, radius: scaled(0.86), part: PART.TUBE });
  const sleeve = (from: number, to: number): Band => ({ from, to, radius: scaled(1), part: PART.SLEEVE });
  const collar = (from: number, to: number): Band => ({ from, to, radius: scaled(1.28, 0.004), part: PART.FITTING });
  const ribs = Array.from({ length: ribbed ? RIBS : 0 }, (_, i): Band[] => {
    const middle = 0.54 + (i - (RIBS - 1) / 2) * 0.05;
    return [
      { from: middle - 0.012, to: middle + 0.012, radius: scaled(1.08, 0.004), part: PART.SLEEVE },
      sleeve(middle + 0.012, i === RIBS - 1 ? 0.793 : middle + 0.038),
    ];
  }).flat();
  return [
    tube(0.02, 0.243), collar(0.243, 0.287),
    sleeve(0.287, ribbed ? 0.328 : 0.793), ...ribs,
    collar(0.793, 0.837), tube(0.837, 0.976),
    { from: 0.976, to: 1, radius: scaled(1.52, 0.004), part: PART.FITTING },
  ];
}

const sizeOf = ({ fixed, scaled }: Length, size: number): number => fixed + scaled * size;

/** Raised bands get bevelled edges, which catch the light; lower ones get darker towards their ends. */
function spinBands(mesh: MeshBuilder, bands: readonly Band[], sides: number, bevel: number, mirrored: boolean): void {
  // Pillars are measured from the hub, but a strut is placed by its flange, in the middle.
  const along = (x: number): Length => fixed(mirrored ? 1 - x : x - 1);
  const spin = (a: OutlinePoint, b: OutlinePoint, part: Part): void =>
    mirrored ? mesh.spin(b, a, sides, TYPICAL_PILLAR, part) : mesh.spin(a, b, sides, TYPICAL_PILLAR, part);

  bands.forEach((band, i) => {
    const radius = sizeOf(band.radius, TYPICAL_PILLAR);
    const heightOver = (other?: Band): number => other ? radius - sizeOf(other.radius, TYPICAL_PILLAR) : 0;
    const [before, after] = [bands[i - 1], bands[i + 1]];
    const crevice = (over: number): number => over < 0 ? 1 / (1 - over * 60) : 1;
    const point = (x: number, out: Length, open: number): OutlinePoint => ({ along: along(x), out, open });
    const lowered: Length = { ...band.radius, fixed: band.radius.fixed - bevel * 0.7 };

    const [raisedIn, raisedOut] = [heightOver(before) > 0, heightOver(after) > 0];
    const left = point(band.from + (raisedIn ? bevel : 0), band.radius, crevice(heightOver(before)));
    const right = point(band.to - (raisedOut ? bevel : 0), band.radius, crevice(heightOver(after)));
    if (band.to - band.from > LONG_BAND) {
      const [nearLeft, nearRight] = [band.from + LONG_BAND / 3, band.to - LONG_BAND / 3].map(x => point(x, band.radius, 1));
      spin(left, nearLeft, band.part);
      spin(nearLeft, nearRight, band.part);
      spin(nearRight, right, band.part);
    } else {
      spin(left, right, band.part);
    }
    if (raisedIn) {
      spin(point(band.from, before.radius, 0.5), point(band.from, lowered, 0.9), band.part);
      if (bevel > 0) spin(point(band.from, lowered, 0.9), left, band.part);
    }
    if (raisedOut) {
      if (bevel > 0) spin(right, point(band.to, lowered, 0.9), band.part);
      spin(point(band.to, lowered, 0.9), point(band.to, after.radius, 0.5), band.part);
    }
  });
}

function addBolts(mesh: MeshBuilder): void {
  const HEAD = 0.038;
  for (let i = 0; i < 8; i++) {
    const middle = times(round((i + 0.5) / 8), 1.24);
    mesh.rod([[-HEAD, 0, 0], [HEAD, 0, 0]], middle, scaled(0.12), 6, PART.FITTING);
    for (const end of [-1, 1]) {
      const rim = Array.from({ length: 6 }, (_, k) => ({
        fixed: [HEAD * end, 0, 0] as const,
        scaled: add(middle, times(round(k * end / 6), 0.12)),
      }));
      mesh.polygon(rim, [end, 0, 0], PART.FITTING);
    }
  }
}

function addCables(mesh: MeshBuilder): void {
  for (let i = 0; i < 4; i++) {
    mesh.rod([[-0.95, 0, 0], [0.95, 0, 0]], times(round((i + 0.5) / 4), 1.13), fixed(0.006), 6, PART.CABLE);
  }
}

/** Two half struts, bolted together. Runs along x, from hub to hub. */
export function strutMesh(sides: number, detailed: boolean): Mesh {
  const mesh = new MeshBuilder();
  for (const mirrored of [false, true]) spinBands(mesh, strutBands(detailed), sides, detailed ? 0.005 : 0, mirrored);
  if (detailed) {
    addBolts(mesh);
    addCables(mesh);
  }
  return mesh.build();
}

export function plainStrutMesh(sides: number): Mesh {
  const mesh = new MeshBuilder();
  const end = (x: number): OutlinePoint => ({ along: fixed(x), out: scaled(1), open: 1 });
  mesh.spin(end(-1), end(1), sides, TYPICAL_PILLAR, PART.SLEEVE);
  return mesh.build();
}

// ---- hubs and stays -------------------------------------------------------------

/** A cube with its edges and corners planed off. */
export function hubMesh(): Mesh {
  const mesh = new MeshBuilder();
  const signs = [-1, 1];
  const near = 1 / (1 + Math.SQRT2);
  const corners = [[1, near, near], [near, 1, near], [near, near, 1]].flatMap(([x, y, z]) =>
    signs.flatMap(i => signs.flatMap(j => signs.map((k): Vec3 => [x * i, y * j, z * k]))));

  const steps = [-1, 0, 1];
  const facings = steps.flatMap(x => steps.flatMap(y => steps.map((z): Vec3 => [x, y, z]))).filter(n => dot(n, n) > 0);
  for (const facing of facings) {
    const normal = unit(facing);
    const reach = Math.max(...corners.map(corner => dot(corner, normal)));
    const across = unit(cross(normal, Math.abs(normal[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0]));
    const angle = (corner: Vec3): number => Math.atan2(dot(corner, cross(normal, across)), dot(corner, across));
    const face = corners.filter(corner => dot(corner, normal) > reach - 1e-6).sort((a, b) => angle(a) - angle(b));
    mesh.polygon(face.map(corner => ({ fixed: times(corner, 0.035), scaled: times(corner, 1.45) })), normal, PART.HUB);
  }
  return mesh.build();
}

/** The eight wires from a hub to the balls round it. The shader chooses how thick to draw them. */
export function staysMesh(): Mesh {
  const mesh = new MeshBuilder();
  const [start, end] = [0.05, 0.92]; // stops just inside the smallest ball
  for (let i = 0; i < 8; i++) {
    const towards: Vec3 = [i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1];
    mesh.rod([times(towards, start), times(towards, end)], [0, 0, 0], scaled(1), 4, PART.STAY);
  }
  return mesh.build();
}

// ---- balls ------------------------------------------------------------------------

/** The three ways of turning the x axis on to another one. */
const TURNS: readonly ((p: Vec3) => Vec3)[] = [p => p, ([x, y, z]) => [z, x, y], ([x, y, z]) => [y, z, x]];

function addShell(mesh: MeshBuilder, sides: number): void {
  const rows = Array.from({ length: sides / 2 + 1 }, (_, i) => i / (sides / 2) * Math.PI).map(angle =>
    Array.from({ length: sides + 1 }, (_, k) => {
      const normal = add([-Math.cos(angle), 0, 0], times(round(k / sides), Math.sin(angle)));
      return mesh.corner([0, 0, 0], normal, normal, PART.SHELL);
    }));
  for (let i = 0; i + 1 < rows.length; i++) mesh.strip(rows[i], rows[i + 1]);
}

/** Closed loop of outline points, each a multiple of the ball's radius, spun into a ring. */
function addRing(mesh: MeshBuilder, loop: readonly (readonly [along: Length, out: Length])[], sides: number, part: Part,
  turn: (p: Vec3) => Vec3): void {
  const points = loop.map(([along, out]): OutlinePoint => ({ along, out, open: 1 }));
  points.forEach((point, i) => mesh.spin(point, points[(i + 1) % points.length], sides, TYPICAL_BALL, part, turn));
}

function addPortCollars(mesh: MeshBuilder, sides: number): void {
  for (const turn of TURNS) {
    for (const end of [-1, 1]) {
      const outline = [[0.90, 0.40], [0.985, 0.375], [0.985, 0.315], [0.92, 0.30]] as const;
      const loop = outline.map(([along, out]) => [scaled(along * end), scaled(out)] as const);
      addRing(mesh, end < 0 ? loop.reverse() : loop, sides, PART.FITTING, turn);
    }
  }
}

function addGyroscope(mesh: MeshBuilder, sides: number): void {
  const band = (radius: number): (readonly [Length, Length])[] => [
    [fixed(-0.018), scaled(radius, -0.006)], [fixed(-0.018), scaled(radius, 0.006)],
    [fixed(0.018), scaled(radius, 0.006)], [fixed(0.018), scaled(radius, -0.006)],
  ];
  addRing(mesh, band(1.62), sides, PART.OUTER_RING, TURNS[0]);
  addRing(mesh, band(1.36), sides, PART.INNER_RING, TURNS[1]);
}

export function plainBallMesh(sides: number): Mesh {
  const mesh = new MeshBuilder();
  addShell(mesh, sides);
  return mesh.build();
}

/** A shell and the two gyroscope rings that tumble round it. */
export function ballMesh(sides: number, detailed: boolean): Mesh {
  const mesh = new MeshBuilder();
  addShell(mesh, sides);
  addGyroscope(mesh, sides);
  if (detailed) addPortCollars(mesh, sides / 2);
  return mesh.build();
}

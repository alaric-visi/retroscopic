import { TAU } from './vector';

export interface Mesh {
  readonly vertices: Float32Array<ArrayBuffer>;
  readonly indices: Uint16Array<ArrayBuffer>;
  /** Float count of each per-vertex attribute, in location order. */
  readonly layout: readonly number[];
}

/** Every mesh here is made of rectangular grids, bent into shape by a vertex shader. */
class MeshBuilder {
  private readonly vertices: number[] = [];
  private readonly indices: number[] = [];
  private readonly stride: number;

  constructor(private readonly layout: readonly number[]) {
    this.stride = layout.reduce((sum, size) => sum + size, 0);
  }

  /** Adds (rows + 1) × (columns + 1) vertices. `vertex` receives 0..1 along each side. */
  grid(rows: number, columns: number, vertex: (row: number, column: number) => readonly number[]): void {
    const first = this.vertices.length / this.stride;
    for (let r = 0; r <= rows; r++) {
      for (let c = 0; c <= columns; c++) this.vertices.push(...vertex(r / rows, c / columns));
    }
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < columns; c++) {
        const a = first + r * (columns + 1) + c;
        const b = a + columns + 1;
        this.indices.push(a, a + 1, b, a + 1, b + 1, b);
      }
    }
  }

  build(): Mesh {
    return { vertices: new Float32Array(this.vertices), indices: new Uint16Array(this.indices), layout: this.layout };
  }
}

/** Distance from the axis, distance along it, and whether the face that starts here is lit from within. */
type ProfilePoint = readonly [radius: number, along: number, lit?: 1];

/** Vertex: radius, distance along, their normal, turn (0..1), and whether the face is lit. As if made on a lathe. */
export function turnedMesh(segments: number, profile: readonly ProfilePoint[]): Mesh {
  const mesh = new MeshBuilder([4, 2]);
  profile.slice(1).forEach((end, i) => {
    const start = profile[i];
    const [run, rise] = [end[0] - start[0], end[1] - start[1]];
    const length = Math.hypot(run, rise);
    mesh.grid(1, segments, (row, turn) =>
      [start[0] + run * row, start[1] + rise * row, rise / length, -run / length, turn, start[2] ?? 0]);
  });
  return mesh.build();
}

/** Vertex: distance along the tube, angle around it, and which strand it belongs to. */
export function strandMesh(rows: number, sides: number, strands: number): Mesh {
  const mesh = new MeshBuilder([3]);
  for (let strand = 0; strand < strands; strand++) {
    mesh.grid(rows, sides, (along, turn) => [along, turn * TAU, strand]);
  }
  return mesh.build();
}

/** Vertex: a point on the unit sphere, with its pole along z. */
export function ballMesh(rows: number, columns: number): Mesh {
  const mesh = new MeshBuilder([3]);
  mesh.grid(rows, columns, (row, column) => {
    const ring = Math.sin(row * Math.PI);
    return [ring * Math.cos(column * TAU), ring * Math.sin(column * TAU), Math.cos(row * Math.PI)];
  });
  return mesh.build();
}

/** Vertex: a point on a flat square from -1 to 1. */
export function sheetMesh(rows: number, columns: number): Mesh {
  const mesh = new MeshBuilder([2]);
  mesh.grid(rows, columns, (row, column) => [column * 2 - 1, row * 2 - 1]);
  return mesh.build();
}

// Profiles run so that their outer side faces away from the axis.

/** Offsets from the rim's radius: a stepped bezel with a lit groove in its face. */
export const BEZEL: readonly ProfilePoint[] = [
  [-8, -7], [8, -7], [8, 1], [6, 4], [2.6, 4], [1.8, 1.5, 1], [-1.8, 1.5], [-2.6, 4], [-5, 4], [-8, 0], [-8, -7],
];

export const HUB: readonly ProfilePoint[] = [
  [21, -9], [21, 1], [18, 4], [14, 4], [14, 1.5, 1], [11.5, 1.5], [11.5, 7], [9, 10], [6, 10], [6, 8, 1], [0, 8],
];

/** Radius 1 is the rod; length 1 is the distance to the bulb. */
export const ROD: readonly ProfilePoint[] = [
  [1, 0], [1, 0.2], [2, 0.2], [2, 0.24], [1, 0.24], [1, 0.84], [2.4, 0.84], [2.4, 0.88], [1.4, 0.9], [1.4, 1],
];

/** The metal cup that holds a bulb. Radius 1 is the bulb's. */
export const CUP: readonly ProfilePoint[] = [
  [0.25, -1.7], [0.4, -1.65], [0.4, -1.4], [0.55, -1.35], [0.55, -1.15], [0.7, -1.05], [0.78, -0.72], [0.68, -0.68],
];

/** In units along the axis, for a length of 100. */
export const ARROW: readonly ProfilePoint[] = [
  [3.2, 0], [3.2, 6], [1.7, 9], [1.7, 78], [2.8, 79], [2.8, 82, 1], [6, 82], [6, 83.5, 1], [0, 100],
];

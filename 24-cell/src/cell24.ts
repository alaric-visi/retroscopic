/**
 * The 24-cell, a regular 4D polytope, and its dual.
 *
 * Vertices are every permutation of (±1, ±1, 0, 0). The dual's vertices are the
 * centres of the 24 octahedral cells: (±1, 0, 0, 0) and (±½, ±½, ±½, ±½). The
 * dual is another 24-cell, so it nests exactly inside the first.
 */
export type Vec4 = readonly [number, number, number, number];

/** An edge (a, b) or face (a, b, ref). `ref` is a common neighbour, giving each part a stable "up". */
export interface Link {
  readonly a: number;
  readonly b: number;
  readonly ref: number;
}

export const VERTS_PER_CELL = 24;

/** Overall size of the piece. Also in shaders/frame.glsl. */
export const STRUCT_SCALE = 6.5;
const CELL_SIZE = 1.55 * 0.42 * STRUCT_SCALE;
/** Distance of the 4D eye along w. Smaller means stronger 4D perspective. */
const W_EYE = 2.6;
const W_NEAR = 0.6;

const SIGNS = [1, -1] as const;

function primalVertices(): Vec4[] {
  const out: Vec4[] = [];
  for (let i = 0; i < 4; i++) {
    for (let j = i + 1; j < 4; j++) {
      for (const si of SIGNS) for (const sj of SIGNS) {
        const v: [number, number, number, number] = [0, 0, 0, 0];
        v[i] = si; v[j] = sj;
        out.push(v);
      }
    }
  }
  return out;
}

function dualVertices(): Vec4[] {
  const out: Vec4[] = [];
  for (let i = 0; i < 4; i++) {
    for (const s of SIGNS) {
      const v: [number, number, number, number] = [0, 0, 0, 0];
      v[i] = s;
      out.push(v);
    }
  }
  for (const x of SIGNS) for (const y of SIGNS) for (const z of SIGNS) for (const w of SIGNS) {
    out.push([x / 2, y / 2, z / 2, w / 2]);
  }
  return out;
}

const distanceSq = (p: Vec4, q: Vec4): number => p.reduce((sum, v, i) => sum + (v - q[i]) ** 2, 0);

/** Finds edges and triangular faces by joining vertices exactly one edge length apart. */
function connect(verts: readonly Vec4[], edgeLengthSq: number, indexOffset: number) {
  const adjacent = (i: number, j: number) => Math.abs(distanceSq(verts[i], verts[j]) - edgeLengthSq) < 1e-6;
  const edges: Link[] = [];
  const faces: Link[] = [];
  for (let a = 0; a < verts.length; a++) {
    for (let b = a + 1; b < verts.length; b++) {
      if (!adjacent(a, b)) continue;
      const shared = verts.map((_, c) => c).filter(c => adjacent(a, c) && adjacent(b, c));
      const link = (ref: number): Link => ({ a: a + indexOffset, b: b + indexOffset, ref: ref + indexOffset });
      edges.push(link(shared[0]));
      faces.push(...shared.filter(c => c > b).map(link));
    }
  }
  return { edges, faces };
}

const PRIMAL = primalVertices();
const DUAL = dualVertices();
const primalLinks = connect(PRIMAL, 2, 0);
const dualLinks = connect(DUAL, 1, VERTS_PER_CELL);

export const STRUTS = primalLinks.edges;
export const FACES = primalLinks.faces;
export const FILAMENTS = dualLinks.edges;

/** One link per vertex, used to orient the part that sits on it. */
const perVertex = (edges: readonly Link[], offset: number): Link[] =>
  Array.from({ length: VERTS_PER_CELL }, (_, i) => {
    const v = i + offset;
    const edge = edges.find(e => e.a === v || e.b === v);
    if (!edge) throw new Error(`Vertex ${v} has no edges`);
    return edge.a === v ? edge : { a: v, b: edge.a, ref: edge.ref };
  });

export const HUBS = perVertex(STRUTS, 0);
export const NODES = perVertex(FILAMENTS, VERTS_PER_CELL);

const ALL_VERTS = [...PRIMAL, ...DUAL];
export const PROJECTED_FLOATS = ALL_VERTS.length * 4;

/**
 * Rotates every vertex in 4D and projects it to 3D. Writes xyz plus a 0..1
 * nearness along the fourth axis, which the shaders use as a depth cue.
 */
export function projectVertices(out: Float32Array, time: number, wake: number, breathe: number): void {
  const turns = [
    [0, 3, time * 0.22],
    [1, 3, time * 0.15 + wake * 0.5],
    [2, 3, time * 0.11],
    [0, 1, time * 0.06],
  ].map(([i, j, angle]) => ({ i, j, cos: Math.cos(angle), sin: Math.sin(angle) }));

  const v = [0, 0, 0, 0]; // reused: this runs every frame
  ALL_VERTS.forEach((vert, index) => {
    for (let axis = 0; axis < 4; axis++) v[axis] = vert[axis] * CELL_SIZE;
    for (const { i, j, cos, sin } of turns) {
      const vi = v[i], vj = v[j];
      v[i] = vi * cos - vj * sin;
      v[j] = vi * sin + vj * cos;
    }
    const scale = (W_EYE / Math.max(W_EYE - v[3], W_NEAR)) * breathe;
    const o = index * 4;
    out[o] = v[0] * scale;
    out[o + 1] = v[1] * scale;
    out[o + 2] = v[2] * scale;
    out[o + 3] = 0.5 + v[3] / (2 * CELL_SIZE * Math.SQRT2);
  });
}

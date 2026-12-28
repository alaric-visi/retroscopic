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

  constructor(private readonly layout: readonly number[]) {}

  /** Adds (rows + 1) × (columns + 1) vertices. `vertex` receives 0..1 along each side. */
  grid(rows: number, columns: number, vertex: (row: number, column: number) => readonly number[]): void {
    const first = this.vertexCount();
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

  triangle(...corners: readonly (readonly number[])[]): void {
    const first = this.vertexCount();
    corners.forEach((corner, i) => {
      this.vertices.push(...corner);
      this.indices.push(first + i);
    });
  }

  build(): Mesh {
    return { vertices: new Float32Array(this.vertices), indices: new Uint16Array(this.indices), layout: this.layout };
  }

  private vertexCount(): number {
    return this.vertices.length / this.layout.reduce((sum, size) => sum + size, 0);
  }
}

/** Vertex: distance along the arm, position across it (-1..1), and reach of a barb beyond its edge. */
export function bladeMesh(rows: number, columns: number, barbsPerSide: number): Mesh {
  const mesh = new MeshBuilder([3]);
  mesh.grid(rows, columns, (along, across) => [along, across * 2 - 1, 0]);
  for (const side of [-1, 1]) {
    for (let i = 0; i < barbsPerSide; i++) {
      const root = 0.1 + (0.86 * i) / barbsPerSide;
      const length = 0.7 + 0.3 * Math.sin(i * 2.4);
      mesh.triangle([root, side, 0], [root + 0.009, side, 0], [root + 0.05, side, length * side]);
    }
  }
  return mesh.build();
}

/** Vertex: distance along the cable, angle around the strand, and which strand (0 is the core wire). */
export function cableMesh(rows: number, sides: number, strands: number): Mesh {
  const mesh = new MeshBuilder([3]);
  for (let strand = 0; strand < strands; strand++) {
    mesh.grid(rows, sides, (along, turn) => [along, turn * Math.PI * 2, strand]);
  }
  return mesh.build();
}

/** Vertex: a point on the unit sphere, with its pole along z. */
export function ballMesh(rows: number, columns: number): Mesh {
  const mesh = new MeshBuilder([3]);
  mesh.grid(rows, columns, (row, column) => {
    const polar = row * Math.PI;
    const angle = column * Math.PI * 2;
    return [Math.sin(polar) * Math.cos(angle), Math.sin(polar) * Math.sin(angle), Math.cos(polar)];
  });
  return mesh.build();
}

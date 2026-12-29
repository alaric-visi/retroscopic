export interface Mesh {
  readonly vertices: Float32Array<ArrayBuffer>; // two numbers each, from 0 to 1 across the mesh
  readonly indices: Uint16Array<ArrayBuffer>;
}

/** A flat sheet of `columns` × `rows` squares. Vertex shaders bend it into cloth, balls, threads and fibres. */
export function sheetMesh(columns: number, rows: number): Mesh {
  const across = columns + 1;
  const vertices = Float32Array.from({ length: across * (rows + 1) * 2 }, (_, i) => {
    const vertex = i >> 1;
    return i % 2 === 0 ? (vertex % across) / columns : Math.floor(vertex / across) / rows;
  });
  const indices = Array.from({ length: columns * rows }, (_, square) => {
    const corner = square + Math.floor(square / columns);
    return [corner, corner + 1, corner + across, corner + across, corner + 1, corner + across + 1];
  }).flat();
  return { vertices, indices: Uint16Array.from(indices) };
}

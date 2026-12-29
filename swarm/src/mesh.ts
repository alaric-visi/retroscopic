import type { Role } from './casting';
import { CORNER_FLOATS, type Model } from './firefly';
import type { GL } from './gl';

const { BYTES_PER_ELEMENT: FLOAT_BYTES } = Float32Array;
const CORNER_PARTS = [3, 3, 2, 1]; // floats in each of a corner's attributes, in the order of firefly.vert.glsl
const WHO_SLOT = CORNER_PARTS.length;

/** One model on the graphics chip, drawn once for every firefly cast in its role. */
export class Mesh {
  readonly vertices: WebGLVertexArrayObject;
  private readonly who: WebGLBuffer;
  private readonly solidCount: number;
  private readonly wingCount: number;
  private copies = 0;

  constructor(private readonly gl: GL, { corners, triangles, solidCount }: Model, whoBytes: number) {
    this.solidCount = solidCount;
    this.wingCount = triangles.length - solidCount;
    this.vertices = gl.createVertexArray();
    gl.bindVertexArray(this.vertices);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, corners, gl.STATIC_DRAW);
    let offset = 0;
    CORNER_PARTS.forEach((size, slot) => {
      gl.enableVertexAttribArray(slot);
      gl.vertexAttribPointer(slot, size, gl.FLOAT, false, CORNER_FLOATS * FLOAT_BYTES, offset * FLOAT_BYTES);
      offset += size;
    });
    this.who = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.who);
    gl.bufferData(gl.ARRAY_BUFFER, whoBytes, gl.STREAM_DRAW);
    gl.enableVertexAttribArray(WHO_SLOT);
    gl.vertexAttribIPointer(WHO_SLOT, 1, gl.UNSIGNED_INT, 0, 0);
    gl.vertexAttribDivisor(WHO_SLOT, 1);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, triangles, gl.STATIC_DRAW);
    gl.bindVertexArray(null);
  }

  cast({ who, count }: Role): void {
    const { gl } = this;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.who);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, who, 0, count);
    this.copies = count;
  }

  drawSolids(): void { this.drawTriangles(0, this.solidCount); }
  drawWings(): void { this.drawTriangles(this.solidCount, this.wingCount); }

  private drawTriangles(first: number, count: number): void {
    const { gl } = this;
    gl.drawElementsInstanced(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, first * Uint16Array.BYTES_PER_ELEMENT, this.copies);
  }
}

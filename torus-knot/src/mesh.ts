import type { Face } from './convex';
import type { GL } from './gl';
import type { Part } from './shared';
import { TAU, add, along, cross, dot, minus, scaled, type Axes, type Vec3 } from './vector';

/** A place to build at: across, up and along, about a middle. */
export interface Station {
  readonly at: Vec3;
  readonly axes: Axes;
  /** How far along the piece this is. The shaders draw patterns by it. */
  readonly length: number;
  readonly widen?: number;
  /** From 0, hidden from the light around it, to 1, open to it. */
  readonly open?: number;
}

/** One point of an outline: across, up, and which way its surface faces. Patterns are drawn by `mark`, or by `across`. */
export type OutlinePoint = readonly [across: number, up: number, facingAcross: number, facingUp: number, mark?: number];

/** A round outline, marked by its angle. */
export const roundOutline = (radius: number, sides: number): OutlinePoint[] =>
  Array.from({ length: sides + 1 }, (_, i) => {
    const angle = i / sides * TAU;
    const [x, y] = [Math.cos(angle), Math.sin(angle)];
    return [x * radius, y * radius, x, y, angle];
  });

export const MIDDLE: Station = { at: [0, 0, 0], axes: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], length: 0 };

export interface Model {
  readonly vertices: ArrayBuffer;
  readonly indices: Uint32Array;
}

interface Corner {
  readonly point: Vec3;
  readonly normal: Vec3;
  readonly axis: Vec3;
  readonly pattern: readonly [number, number];
  readonly open?: number;
}

// point: 3 floats; normal and openness, axis and part: 8 shorts; pattern: 2 floats
const STRIDE = 36;
const SHORT = 32767;

/** Collects shapes, then packs them into one model. */
export class Builder {
  private readonly corners: (Corner & { readonly part: Part })[] = [];
  private readonly indices: number[] = [];

  /** Drags an outline along a line of stations. */
  sweep(stations: readonly Station[], outline: readonly OutlinePoint[], part: Part): this {
    const base = this.corners.length;
    for (const { at, axes, length, widen = 1, open } of stations) {
      for (const [across, up, facingAcross, facingUp, mark = across] of outline) {
        this.corner(part, {
          point: add(at, along(axes, [across * widen, up, 0])),
          normal: along(axes, [facingAcross, facingUp, 0]),
          axis: axes[2],
          pattern: [length, mark],
          open,
        });
      }
    }
    return this.grid(base, stations.length, outline.length);
  }

  /** Sets a solid down at a station. */
  solid(faces: readonly Face[], { at, axes, length, open }: Station, part: Part): this {
    for (const { normal, corners } of faces) {
      const base = this.corners.length;
      const facing = along(axes, normal);
      for (const corner of corners) {
        this.corner(part, {
          point: add(at, along(axes, corner)), normal: facing, axis: axes[2], pattern: [length + corner[2], corner[0]], open,
        });
      }
      for (let i = 2; i < corners.length; i++) this.triangle(base, base + i - 1, base + i);
    }
    return this;
  }

  ball({ at, axes, length }: Station, radius: number, part: Part, rows = 10): this {
    const base = this.corners.length;
    const columns = rows * 2;
    for (let row = 0; row <= rows; row++) {
      for (let column = 0; column <= columns; column++) {
        const [down, round] = [row / rows * Math.PI, column / columns * TAU];
        const normal = along(axes, [Math.sin(down) * Math.cos(round), Math.cos(down), Math.sin(down) * Math.sin(round)]);
        this.corner(part, { point: add(at, scaled(normal, radius)), normal, axis: axes[2], pattern: [length, round] });
      }
    }
    return this.grid(base, rows + 1, columns + 1);
  }

  build(): Model {
    const vertices = new ArrayBuffer(this.corners.length * STRIDE);
    const floats = new Float32Array(vertices);
    const shorts = new Int16Array(vertices);
    this.corners.forEach(({ part, point, normal, axis, pattern, open = 1 }, i) => {
      floats.set(point, i * STRIDE / 4);
      shorts.set([...normal, open, ...axis].map(x => Math.round(x * SHORT)), i * STRIDE / 2 + 6);
      shorts[i * STRIDE / 2 + 13] = part;
      floats.set(pattern, i * STRIDE / 4 + 7);
    });
    return { vertices, indices: new Uint32Array(this.indices) };
  }

  private corner(part: Part, corner: Corner): void {
    this.corners.push({ part, ...corner });
  }

  private grid(base: number, rows: number, columns: number): this {
    for (let row = 0; row < rows - 1; row++) {
      for (let column = 0; column < columns - 1; column++) {
        const i = base + row * columns + column;
        this.triangle(i, i + 1, i + columns);
        this.triangle(i + columns, i + 1, i + columns + 1);
      }
    }
    return this;
  }

  /** Winds the triangle to face the way its corners do, and leaves out any with no area. */
  private triangle(a: number, b: number, c: number): void {
    const [p, q, r] = [a, b, c].map(i => this.corners[i]);
    const facing = cross(minus(q.point, p.point), minus(r.point, p.point));
    if (Math.hypot(...facing) < 1e-10) return;
    if (dot(facing, add(add(p.normal, q.normal), r.normal)) >= 0) this.indices.push(a, b, c);
    else this.indices.push(a, c, b);
  }
}

/** A model on the graphics chip. */
export class Mesh {
  readonly corners: WebGLVertexArrayObject;
  private readonly count: number;

  constructor(private readonly gl: GL, { vertices, indices }: Model) {
    this.count = indices.length;
    this.corners = gl.createVertexArray();
    gl.bindVertexArray(this.corners);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
    // The locations match the `in`s of solid.vert.glsl.
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, STRIDE, 0);
    gl.vertexAttribPointer(1, 4, gl.SHORT, true, STRIDE, 12);
    gl.vertexAttribPointer(2, 3, gl.SHORT, true, STRIDE, 20);
    gl.vertexAttribIPointer(3, 1, gl.SHORT, STRIDE, 26);
    gl.vertexAttribPointer(4, 2, gl.FLOAT, false, STRIDE, 28);
    for (let i = 0; i < 5; i++) gl.enableVertexAttribArray(i);
    gl.bindVertexArray(null);
  }

  /** Draws with whatever program is in use. */
  draw(): void {
    this.gl.drawElements(this.gl.TRIANGLES, this.count, this.gl.UNSIGNED_INT, 0);
  }
}

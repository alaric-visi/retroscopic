import { createProgram, type GL, type Program, type Target } from './gl';
import fullscreenVert from './shaders/fullscreen.vert.glsl?raw';

export type Textures = Readonly<Record<string, WebGLTexture>>;
export type Numbers = Readonly<Record<string, number>>;

/** The few ways this piece draws anything. */
export class Draw {
  private readonly noVertices: WebGLVertexArrayObject;

  constructor(readonly gl: GL) {
    this.noVertices = gl.createVertexArray();
  }

  /** A program that runs over every pixel of a target. */
  pass(fragmentSrc: string): Program {
    return createProgram(this.gl, fullscreenVert, fragmentSrc);
  }

  /** Runs `program` over every pixel of `destination`, or of the canvas when that is null. */
  fill(program: Program, destination: Target | null, textures: Textures, numbers: Numbers = {}): void {
    const { gl } = this;
    gl.bindFramebuffer(gl.FRAMEBUFFER, destination?.fb ?? null);
    gl.viewport(0, 0, destination?.w ?? gl.canvas.width, destination?.h ?? gl.canvas.height);
    this.cover(program, textures, numbers);
  }

  /** Runs `program` over every pixel of whatever is being drawn into. */
  cover(program: Program, textures: Textures, numbers: Numbers = {}): void {
    this.use(program, textures, numbers);
    this.gl.drawArrays(this.gl.TRIANGLES, 0, 3);
  }

  /** Draws `count` points, `copies` times over, into whatever is being drawn into. */
  points(program: Program, count: number, copies: number, textures: Textures): void {
    this.use(program, textures);
    this.gl.drawArraysInstanced(this.gl.POINTS, 0, count, copies);
  }

  /** While `draw` runs, new light adds to what is there, after dimming it by the new alpha. */
  blended(draw: () => void): void {
    const { gl } = this;
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    draw();
    gl.disable(gl.BLEND);
  }

  use({ handle, uniforms }: Program, textures: Textures, numbers: Numbers = {}, vertices = this.noVertices): void {
    const { gl } = this;
    gl.useProgram(handle);
    gl.bindVertexArray(vertices);
    Object.entries(textures).forEach(([name, tex], unit) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.uniform1i(uniforms[name] ?? null, unit);
    });
    for (const [name, value] of Object.entries(numbers)) gl.uniform1f(uniforms[name] ?? null, value);
  }
}

import { createProgram, type GL, type Picture, type Program, type Surface } from './gl';
import fullscreenVert from './shaders/fullscreen.vert.glsl?raw';

type Textures = Readonly<Record<string, Picture>>;
type Numbers = Readonly<Record<string, number>>;

/** The few ways this piece puts anything on screen. Shapes are made up in the shaders, so there are no meshes. */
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
  fill(program: Program, destination: Surface | null, textures: Textures, numbers: Numbers = {}): void {
    this.into(destination);
    this.strips(program, 3, 1, textures, numbers);
  }

  into(destination: Surface | null): void {
    const { gl } = this;
    gl.bindFramebuffer(gl.FRAMEBUFFER, destination?.fb ?? null);
    gl.viewport(0, 0, destination?.w ?? gl.canvas.width, destination?.h ?? gl.canvas.height);
  }

  /** Draws `count` ribbons of triangles into the current destination. */
  strips(program: Program, corners: number, count: number, textures: Textures, numbers: Numbers = {}): void {
    const { gl } = this;
    gl.useProgram(program.handle);
    gl.bindVertexArray(this.noVertices);
    Object.entries(textures).forEach(([name, { tex, kind }], unit) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(kind, tex);
      gl.uniform1i(program.uniforms[name], unit);
    });
    for (const [name, value] of Object.entries(numbers)) gl.uniform1f(program.uniforms[name], value);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, corners, count);
  }

  /** While `draw` runs, new light adds to what is there, and hides nothing. */
  adding(draw: () => void): void {
    const { gl } = this;
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.depthMask(false);
    draw();
    gl.depthMask(true);
    gl.disable(gl.BLEND);
  }

  /** While `draw` runs, near things hide far ones. */
  inDepth(draw: () => void): void {
    const { gl } = this;
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    draw();
    gl.disable(gl.DEPTH_TEST);
  }

  /** Refreshes the smaller copies of a picture after drawing into it. */
  shrinkCopies({ kind, tex }: Picture): void {
    this.gl.bindTexture(kind, tex);
    this.gl.generateMipmap(kind);
  }
}

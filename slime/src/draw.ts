import { createProgram, type GL, type Program, type Target } from './gl';
import fullscreenVert from './shaders/fullscreen.vert.glsl?raw';

type Textures = Readonly<Record<string, Target>>;
type Numbers = Readonly<Record<string, number>>;

/** The few ways this piece draws anything. Shapes are made up in the shaders, so there are no meshes. */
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
    this.use(program, textures, numbers);
    gl.bindFramebuffer(gl.FRAMEBUFFER, destination?.fb ?? null);
    gl.viewport(0, 0, destination?.w ?? gl.canvas.width, destination?.h ?? gl.canvas.height);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  /** Draws `count` small squares over whichever target was filled last. */
  sprites(program: Program, count: number, textures: Textures): void {
    this.use(program, textures);
    this.blended(() => this.gl.drawArraysInstanced(this.gl.TRIANGLE_STRIP, 0, 4, count));
  }

  /** Draws `count` single points over whichever target was filled last. */
  points(program: Program, count: number, textures: Textures): void {
    this.use(program, textures);
    this.blended(() => this.gl.drawArrays(this.gl.POINTS, 0, count));
  }

  /** While `draw` runs, new light adds to what is there, after dimming it by the new alpha. */
  blended(draw: () => void): void {
    const { gl } = this;
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    draw();
    gl.disable(gl.BLEND);
  }

  private use({ handle, uniforms }: Program, textures: Textures, numbers: Numbers = {}): void {
    const { gl } = this;
    gl.useProgram(handle);
    gl.bindVertexArray(this.noVertices);
    Object.entries(textures).forEach(([name, { tex }], unit) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.uniform1i(uniforms[name] ?? null, unit);
    });
    for (const [name, value] of Object.entries(numbers)) gl.uniform1f(uniforms[name] ?? null, value);
  }
}

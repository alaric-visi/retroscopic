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
    const { gl } = this;
    gl.bindFramebuffer(gl.FRAMEBUFFER, destination?.fb ?? null);
    gl.viewport(0, 0, destination?.w ?? gl.canvas.width, destination?.h ?? gl.canvas.height);
    this.use(program, textures, numbers);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  /** Draws `count` points into the current destination. */
  points(program: Program, count: number, textures: Textures): void {
    this.use(program, textures, {});
    this.gl.drawArrays(this.gl.POINTS, 0, count);
  }

  /** While `draw` runs, light adds to what is already there. */
  adding(draw: () => void): void {
    const { gl } = this;
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    draw();
    gl.disable(gl.BLEND);
  }

  private use(program: Program, textures: Textures, numbers: Numbers): void {
    const { gl } = this;
    gl.useProgram(program.handle);
    gl.bindVertexArray(this.noVertices);
    Object.entries(textures).forEach(([name, { tex, kind }], unit) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(kind, tex);
      gl.uniform1i(program.uniforms[name], unit);
    });
    for (const [name, value] of Object.entries(numbers)) gl.uniform1f(program.uniforms[name], value);
  }
}

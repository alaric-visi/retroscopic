import vertexSource from './shaders/vertex.glsl?raw';

export type Vec2 = [x: number, y: number];

interface Uniforms {
  resolution: WebGLUniformLocation | null;
  time: WebGLUniformLocation | null;
  move: WebGLUniformLocation | null;
  touch: WebGLUniformLocation | null;
  pointerCount: WebGLUniformLocation | null;
  pointers: WebGLUniformLocation | null;
}

export class Renderer {
  readonly gl: WebGL2RenderingContext | null;

  #vertices = [-1, 1, -1, -1, 1, 1, 1, -1];
  #canvas: HTMLCanvasElement;
  #fallbackSource: string;
  #shaderSource: string;
  #mouseMove: Vec2 = [0, 0];
  #mouseCoords: Vec2 = [0, 0];
  #pointerCoords: number[] = [0, 0];
  #nbrOfPointers = 0;
  #program: WebGLProgram | null = null;
  #uniforms: Uniforms | null = null;
  #buffer: WebGLBuffer | null = null;
  #vs: WebGLShader | null = null;
  #fs: WebGLShader | null = null;
  #ready = false;

  constructor(canvas: HTMLCanvasElement, scale: number, fallbackSource: string) {
    this.#canvas = canvas;
    this.#fallbackSource = fallbackSource;
    this.#shaderSource = fallbackSource;

    this.gl = canvas.getContext('webgl2', {
      alpha: false,
      antialias: true,
      depth: false,
      stencil: false,
      premultipliedAlpha: false,
      powerPreference: 'high-performance'
    });

    if (this.gl) {
      this.gl.viewport(0, 0, canvas.width * scale, canvas.height * scale);
      this.gl.clearColor(0.02, 0.03, 0.02, 1);
    }
  }

  isReady() { return this.#ready && this.#program !== null; }

  useFallback() {
    this.updateShader(this.#fallbackSource);
  }

  updateShader(source: string) {
    this.reset();
    this.#shaderSource = source;
    this.setup();
    this.init();
  }

  updateMove(d: Vec2) { this.#mouseMove = d; }
  updateMouse(c: Vec2) { this.#mouseCoords = c; }
  updatePointerCoords(c: number[]) { this.#pointerCoords = c; }
  updatePointerCount(n: number) { this.#nbrOfPointers = n; }

  updateScale(scale: number) {
    this.gl?.viewport(0, 0, this.#canvas.width * scale, this.#canvas.height * scale);
  }

  #reportError(label: string, message: string) {
    console.error(label, message);
    this.#canvas.dispatchEvent(new CustomEvent<string>('shader-error', { detail: message }));
  }

  #compile(shader: WebGLShader, source: string): boolean {
    const gl = this.gl;
    if (!gl) return false;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      this.#reportError('Shader compile error:', gl.getShaderInfoLog(shader) ?? '');
      return false;
    }
    return true;
  }

  /** Try to compile a fragment shader. Returns the error log, or null if it compiled. */
  test(source: string): string | null {
    const gl = this.gl;
    if (!gl) return 'No WebGL context';
    const shader = gl.createShader(gl.FRAGMENT_SHADER);
    if (!shader) return 'Failed to create shader';
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    let result: string | null = null;
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      result = gl.getShaderInfoLog(shader);
    }
    gl.deleteShader(shader);
    return result;
  }

  reset() {
    const gl = this.gl;
    if (!gl) return;
    const program = this.#program;
    if (program) {
      for (const shader of [this.#vs, this.#fs]) {
        if (!shader) continue;
        gl.detachShader(program, shader);
        gl.deleteShader(shader);
      }
      gl.deleteProgram(program);
    }
    this.#program = null;
    this.#uniforms = null;
    this.#vs = null;
    this.#fs = null;
    this.#buffer = null;
    this.#ready = false;
  }

  setup() {
    const gl = this.gl;
    if (!gl) return;
    this.#vs = gl.createShader(gl.VERTEX_SHADER)!;
    this.#fs = gl.createShader(gl.FRAGMENT_SHADER)!;
    if (!this.#compile(this.#vs, vertexSource)) return;
    if (!this.#compile(this.#fs, this.#shaderSource)) return;
    const program = gl.createProgram();
    if (!program) return;
    gl.attachShader(program, this.#vs);
    gl.attachShader(program, this.#fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      this.#reportError('Program link error:', gl.getProgramInfoLog(program) ?? '');
      return;
    }
    this.#program = program;
    this.#ready = true;
  }

  init() {
    const gl = this.gl;
    const program = this.#program;
    if (!program || !gl) return;
    this.#buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.#buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(this.#vertices), gl.STATIC_DRAW);
    const pos = gl.getAttribLocation(program, 'position');
    gl.enableVertexAttribArray(pos);
    gl.vertexAttribPointer(pos, 2, gl.FLOAT, false, 0, 0);
    this.#uniforms = {
      resolution: gl.getUniformLocation(program, 'resolution'),
      time: gl.getUniformLocation(program, 'time'),
      move: gl.getUniformLocation(program, 'move'),
      touch: gl.getUniformLocation(program, 'touch'),
      pointerCount: gl.getUniformLocation(program, 'pointerCount'),
      pointers: gl.getUniformLocation(program, 'pointers')
    };
  }

  render(now = 0) {
    const gl = this.gl;
    const program = this.#program;
    const uniforms = this.#uniforms;
    if (!gl || !program || !uniforms || !this.#ready) return;
    if (gl.getProgramParameter(program, gl.DELETE_STATUS)) return;

    gl.clearColor(0.02, 0.03, 0.02, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.#buffer);
    gl.uniform2f(uniforms.resolution, this.#canvas.width, this.#canvas.height);
    gl.uniform1f(uniforms.time, now * 1e-3);
    gl.uniform2f(uniforms.move, ...this.#mouseMove);
    gl.uniform2f(uniforms.touch, ...this.#mouseCoords);
    gl.uniform1i(uniforms.pointerCount, this.#nbrOfPointers);
    gl.uniform2fv(uniforms.pointers, this.#pointerCoords);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
}

import commonSrc from './shaders/common.glsl?raw';
import { COUNTS, PARTS } from './shared';

export type GL = WebGL2RenderingContext;

/** Null when the browser lacks WebGL2 or cannot draw into floating-point images. */
export function createContext(canvas: HTMLCanvasElement): GL | null {
  const gl = canvas.getContext('webgl2', {
    alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance',
  });
  return gl?.getExtension('EXT_color_buffer_float') ? gl : null;
}

// ---- programs -----------------------------------------------------------------

export interface Program {
  readonly handle: WebGLProgram;
  readonly uniforms: Readonly<Record<string, WebGLUniformLocation>>;
}

const headerSrc = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
${Object.entries({ ...COUNTS, ...PARTS }).map(([name, value]) => `const int ${name} = ${value};`).join('\n')}
${commonSrc}
#line 1
`;

function compile(gl: GL, type: number, source: string): WebGLShader {
  const shader = gl.createShader(type);
  if (!shader) throw new Error('Could not create shader');
  gl.shaderSource(shader, headerSrc + source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    throw new Error(`Shader compile failed: ${gl.getShaderInfoLog(shader)}`);
  }
  return shader;
}

export const FRAME_BLOCK_BINDING = 0;

/** Links a program, looks up its uniforms, and hooks up the shared Frame block. */
export function createProgram(gl: GL, vertexSrc: string, fragmentSrc: string): Program {
  const shaders = [compile(gl, gl.VERTEX_SHADER, vertexSrc), compile(gl, gl.FRAGMENT_SHADER, fragmentSrc)];
  const handle = gl.createProgram();
  for (const shader of shaders) gl.attachShader(handle, shader);
  gl.linkProgram(handle);
  for (const shader of shaders) gl.deleteShader(shader);
  if (!gl.getProgramParameter(handle, gl.LINK_STATUS)) {
    throw new Error(`Program link failed: ${gl.getProgramInfoLog(handle)}`);
  }

  const block = gl.getUniformBlockIndex(handle, 'Frame');
  if (block !== gl.INVALID_INDEX) gl.uniformBlockBinding(handle, block, FRAME_BLOCK_BINDING);

  const uniforms: Record<string, WebGLUniformLocation> = {};
  const count: number = gl.getProgramParameter(handle, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < count; i++) {
    const name = gl.getActiveUniform(handle, i)?.name;
    const location = name && gl.getUniformLocation(handle, name);
    if (name && location) uniforms[name] = location; // members of the block have no location
  }
  return { handle, uniforms };
}

// ---- images -------------------------------------------------------------------

export interface Size {
  readonly w: number;
  readonly h: number;
}

/** Somewhere to draw, made of one or more images that can be read afterwards. */
export interface Target extends Size {
  readonly fb: WebGLFramebuffer;
  readonly images: readonly WebGLTexture[];
}

/** Half-float images are read smoothly. The 32-bit one is exact, and read one texel at a time. */
export type Format = 'RG16F' | 'RGBA16F' | 'RGBA32F';

/** `data` fills the images from the start; without it they are black. */
export function createTarget(gl: GL, formats: readonly Format[], { w, h }: Size, data: readonly Float32Array[] = []): Target {
  const fb = gl.createFramebuffer();
  const images = formats.map((format, i) => {
    const tex = gl.createTexture();
    const filter = format === 'RGBA32F' ? gl.NEAREST : gl.LINEAR;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl[format], w, h);
    if (data[i]) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, gl.RGBA, gl.FLOAT, data[i]);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return tex;
  });
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
  images.forEach((tex, i) =>
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, tex, 0));
  gl.drawBuffers(images.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
  requireComplete(gl);
  return { fb, images, w, h };
}

function requireComplete(gl: GL): void {
  const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
  if (status !== gl.FRAMEBUFFER_COMPLETE && !gl.isContextLost()) {
    throw new Error(`Framebuffer incomplete: 0x${status.toString(16)}`);
  }
}

export function deleteTargets(gl: GL, ...targets: readonly Target[]): void {
  for (const { fb, images } of targets) {
    gl.deleteFramebuffer(fb);
    for (const tex of images) gl.deleteTexture(tex);
  }
}

/** Two targets that take turns: one holds the last result while the next is worked out from it. */
export class Pair {
  private front: Target;
  private back: Target;

  constructor(create: () => Target) {
    this.front = create();
    this.back = create();
  }

  get latest(): Target { return this.front; }
  get previous(): Target { return this.back; }

  /** `draw` fills `next` from `latest`, which then swap. */
  advance(draw: (next: Target, latest: Target) => void): void {
    draw(this.back, this.front);
    [this.front, this.back] = [this.back, this.front];
  }
}

// ---- the smoothed 3D canvas -----------------------------------------------------

const SMOOTHING_SAMPLES = 4;

/** Where solid shapes are drawn: several samples per pixel, and a depth for each. It cannot be read, only `resolve`d. */
export class SmoothCanvas {
  private readonly fb: WebGLFramebuffer;
  private readonly buffers: readonly WebGLRenderbuffer[];

  constructor(private readonly gl: GL, readonly size: Size) {
    this.fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb);
    this.buffers = [
      this.attach(gl.COLOR_ATTACHMENT0, gl.RG16F),
      this.attach(gl.DEPTH_ATTACHMENT, gl.DEPTH_COMPONENT24),
    ];
    requireComplete(gl);
  }

  private attach(point: number, format: number): WebGLRenderbuffer {
    const { gl, size: { w, h } } = this;
    const offered = gl.getInternalformatParameter(gl.RENDERBUFFER, format, gl.SAMPLES) as Int32Array;
    const samples = Math.min(SMOOTHING_SAMPLES, offered[0] ?? 0); // the most comes first
    const buffer = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, buffer);
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, format, w, h);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, point, gl.RENDERBUFFER, buffer);
    return buffer;
  }

  begin(): void {
    const { gl, fb, size: { w, h } } = this;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.viewport(0, 0, w, h);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  }

  resolve(to: Target): void {
    const { gl, fb, size: { w, h } } = this;
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fb);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, to.fb);
    gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    // Tells the chip it need not write the samples back to memory.
    gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);
  }

  delete(): void {
    this.gl.deleteFramebuffer(this.fb);
    for (const buffer of this.buffers) this.gl.deleteRenderbuffer(buffer);
  }
}

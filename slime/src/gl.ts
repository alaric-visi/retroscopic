import commonSrc from './shaders/common.glsl?raw';
import { COUNTS } from './shared';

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
${Object.entries(COUNTS).map(([name, value]) => `const int ${name} = ${value};`).join('\n')}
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

/** An image that can be drawn into and read from. */
export interface Target {
  readonly fb: WebGLFramebuffer;
  readonly tex: WebGLTexture;
  readonly w: number;
  readonly h: number;
}

export interface Size {
  readonly w: number;
  readonly h: number;
}

/** Half-float images are read smoothly. The 32-bit ones are exact, and read one texel at a time. */
export type Format = 'R16F' | 'RG16F' | 'RGBA16F' | 'RG32F' | 'RGBA32F';

/** `blurry` images also keep ever smaller copies of themselves, for reading it blurred. */
export function createTarget(gl: GL, format: Format, { w, h }: Size, blurry = false): Target {
  const filter = format.endsWith('32F') ? gl.NEAREST : gl.LINEAR;
  const levels = blurry ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1;
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texStorage2D(gl.TEXTURE_2D, levels, gl[format], w, h);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, blurry ? gl.LINEAR_MIPMAP_LINEAR : filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const fb = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
  if (status !== gl.FRAMEBUFFER_COMPLETE && !gl.isContextLost()) {
    throw new Error(`Framebuffer incomplete: 0x${status.toString(16)}`);
  }
  return { fb, tex, w, h };
}

/** Brings the smaller copies of a `blurry` image up to date. */
export function soften(gl: GL, { tex }: Target): void {
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.generateMipmap(gl.TEXTURE_2D);
}

export function copyStretched(gl: GL, from: Target, to: Target): void {
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, from.fb);
  gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, to.fb);
  gl.blitFramebuffer(0, 0, from.w, from.h, 0, 0, to.w, to.h, gl.COLOR_BUFFER_BIT, gl.LINEAR);
}

export function deleteTargets(gl: GL, ...targets: readonly Target[]): void {
  for (const { fb, tex } of targets) {
    gl.deleteFramebuffer(fb);
    gl.deleteTexture(tex);
  }
}

/** Two images that take turns: one holds the last result while the next is worked out from it. */
export class Pair {
  private front: Target;
  private back: Target;

  constructor(create: () => Target) {
    this.front = create();
    this.back = create();
  }

  get latest(): Target { return this.front; }
  get both(): readonly Target[] { return [this.front, this.back]; }

  /** `draw` fills `next` from `latest`, which then swap. */
  advance(draw: (next: Target, latest: Target) => void): void {
    draw(this.back, this.front);
    [this.front, this.back] = [this.back, this.front];
  }
}

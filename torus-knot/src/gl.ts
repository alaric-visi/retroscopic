import commonSrc from './shaders/common.glsl?raw';
import { COUNTS, LENGTHS, PARTS } from './shared';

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
precision highp sampler2DShadow;
${Object.entries({ ...COUNTS, ...PARTS }).map(([name, value]) => `const int ${name} = ${value};`).join('\n')}
${Object.entries(LENGTHS).map(([name, value]) => `const float ${name} = float(${value});`).join('\n')}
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

/** Somewhere to draw, as images that can be read afterwards. */
export interface Target extends Size {
  readonly fb: WebGLFramebuffer;
  readonly light?: WebGLTexture;
  readonly depth?: WebGLTexture;
}

const FORMATS = {
  light: { format: 'RG16F', point: 'COLOR_ATTACHMENT0', filter: 'LINEAR' },
  depth: { format: 'DEPTH_COMPONENT24', point: 'DEPTH_ATTACHMENT', filter: 'NEAREST' },
  shadow: { format: 'DEPTH_COMPONENT16', point: 'DEPTH_ATTACHMENT', filter: 'LINEAR' },
} as const;

function attachImage(gl: GL, kind: keyof typeof FORMATS, { w, h }: Size): WebGLTexture {
  const { format, point, filter } = FORMATS[kind];
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl[format], w, h);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl[filter]);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl[filter]);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  if (kind === 'shadow') gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl[point], gl.TEXTURE_2D, tex, 0);
  return tex;
}

function createTarget<T>(gl: GL, attach: () => T): T & { readonly fb: WebGLFramebuffer } {
  const fb = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
  const images = attach();
  requireComplete(gl);
  return { fb, ...images };
}

export const lightTarget = (gl: GL, size: Size) =>
  createTarget(gl, () => ({ ...size, light: attachImage(gl, 'light', size) }));
export type LightTarget = ReturnType<typeof lightTarget>;

/** The finished scene, with how far away everything in it is. */
export const sceneTarget = (gl: GL, size: Size) =>
  createTarget(gl, () => ({ ...size, light: attachImage(gl, 'light', size), depth: attachImage(gl, 'depth', size) }));
export type SceneTarget = ReturnType<typeof sceneTarget>;

/** Depth alone, read by comparing against it. */
export const shadowTarget = (gl: GL, side: number) =>
  createTarget(gl, () => ({ w: side, h: side, depth: attachImage(gl, 'shadow', { w: side, h: side }) }));

function requireComplete(gl: GL): void {
  const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
  if (status !== gl.FRAMEBUFFER_COMPLETE && !gl.isContextLost()) {
    throw new Error(`Framebuffer incomplete: 0x${status.toString(16)}`);
  }
}

export function deleteTargets(gl: GL, ...targets: readonly Target[]): void {
  for (const { fb, light, depth } of targets) {
    gl.deleteFramebuffer(fb);
    gl.deleteTexture(light ?? null);
    gl.deleteTexture(depth ?? null);
  }
}

// ---- the smoothed 3D canvas -----------------------------------------------------

const SMOOTHING_SAMPLES = 4;

/** Where solid shapes are drawn: several samples per pixel, and a depth for each. It cannot be read, only `resolve`d. */
export class SmoothCanvas {
  private readonly fb: WebGLFramebuffer;
  private readonly buffers: readonly WebGLRenderbuffer[];

  constructor(private readonly gl: GL, private readonly size: Size) {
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

  resolve(to: SceneTarget): void {
    const { gl, fb, size: { w, h } } = this;
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fb);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, to.fb);
    gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST);
    // Tells the chip it need not write the samples back to memory.
    gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);
  }

  delete(): void {
    this.gl.deleteFramebuffer(this.fb);
    for (const buffer of this.buffers) this.gl.deleteRenderbuffer(buffer);
  }
}

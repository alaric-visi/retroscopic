import commonSrc from './shaders/common.glsl?raw';

export type GL = WebGL2RenderingContext;

/** Null when the browser lacks WebGL2 or cannot draw into half-float textures. */
export function createContext(canvas: HTMLCanvasElement): GL | null {
  const gl = canvas.getContext('webgl2', {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    powerPreference: 'high-performance',
  });
  return gl?.getExtension('EXT_color_buffer_float') ? gl : null;
}

export interface Program {
  readonly handle: WebGLProgram;
  readonly uniforms: Readonly<Record<string, WebGLUniformLocation>>;
}

function compile(gl: GL, type: number, source: string): WebGLShader {
  const shader = gl.createShader(type);
  if (!shader) throw new Error('Could not create shader');
  gl.shaderSource(shader, `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2DArray;
precision highp sampler3D;
${commonSrc}
#line 1
${source}`);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(shader) ?? '';
    gl.deleteShader(shader);
    throw new Error(`Shader compile failed: ${log}`);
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

/** Something to draw into. */
export interface Surface {
  readonly fb: WebGLFramebuffer;
  readonly w: number;
  readonly h: number;
}

/** Something to read from. */
export interface Picture {
  readonly tex: WebGLTexture;
  readonly kind: GLenum;
}

/** A half-float image that can be drawn into and read from. With layers, one drawing fills them all. */
export interface Target extends Surface, Picture {}

export interface TargetOptions {
  readonly channels: 1 | 2 | 4;
  readonly w: number;
  readonly h: number;
  readonly layers?: number;
  /** What lies past the left and right edges, and past the top and bottom. */
  readonly wrap?: GLenum;
  readonly wrapUp?: GLenum;
  /** Also keep ever smaller copies, so that it stays smooth when seen from far away. */
  readonly mipmaps?: boolean;
}

export function createTarget(gl: GL, { channels, w, h, layers = 0, wrap = gl.CLAMP_TO_EDGE, wrapUp = wrap, mipmaps = false }: TargetOptions): Target {
  const format = { 1: gl.R16F, 2: gl.RG16F, 4: gl.RGBA16F }[channels];
  const levels = mipmaps ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1;
  const kind = layers ? gl.TEXTURE_2D_ARRAY : gl.TEXTURE_2D;
  const tex = gl.createTexture();
  gl.bindTexture(kind, tex);
  if (layers) gl.texStorage3D(kind, levels, format, w, h, layers);
  else gl.texStorage2D(kind, levels, format, w, h);
  gl.texParameteri(kind, gl.TEXTURE_MIN_FILTER, mipmaps ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
  gl.texParameteri(kind, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(kind, gl.TEXTURE_WRAP_S, wrap);
  gl.texParameteri(kind, gl.TEXTURE_WRAP_T, wrapUp);

  const fb = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
  if (layers) {
    const attachments = Array.from({ length: layers }, (_, layer) => gl.COLOR_ATTACHMENT0 + layer);
    attachments.forEach((attachment, layer) => gl.framebufferTextureLayer(gl.FRAMEBUFFER, attachment, tex, 0, layer));
    gl.drawBuffers(attachments);
  } else {
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  }
  checkFramebuffer(gl);
  return { fb, tex, kind, w, h };
}

export function deleteTarget(gl: GL, target: Target): void {
  gl.deleteFramebuffer(target.fb);
  gl.deleteTexture(target.tex);
}

/** A two-channel canvas with depth and several samples per pixel. It has to be copied into a Target to be read. */
export interface Multisampled extends Surface {
  readonly buffers: readonly WebGLRenderbuffer[];
}

export function createMultisampled(gl: GL, w: number, h: number, wantedSamples: number): Multisampled {
  const offered = gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RG16F, gl.SAMPLES) as Int32Array | null;
  const samples = Math.min(wantedSamples, offered?.[0] ?? 0);
  const fb = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
  const attach = (attachment: GLenum, format: GLenum): WebGLRenderbuffer => {
    const buffer = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, buffer);
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, format, w, h);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, attachment, gl.RENDERBUFFER, buffer);
    return buffer;
  };
  const buffers = [attach(gl.COLOR_ATTACHMENT0, gl.RG16F), attach(gl.DEPTH_ATTACHMENT, gl.DEPTH_COMPONENT24)];
  checkFramebuffer(gl);
  return { fb, w, h, buffers };
}

export function deleteMultisampled(gl: GL, { fb, buffers }: Multisampled): void {
  gl.deleteFramebuffer(fb);
  for (const buffer of buffers) gl.deleteRenderbuffer(buffer);
}

function checkFramebuffer(gl: GL): void {
  const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
  if (status !== gl.FRAMEBUFFER_COMPLETE && !gl.isContextLost()) {
    throw new Error(`Framebuffer incomplete: 0x${status.toString(16)}`);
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

  /** `draw` fills `next` from `latest`, which then swap. */
  advance(draw: (next: Target, latest: Target) => void): void {
    draw(this.back, this.front);
    [this.front, this.back] = [this.back, this.front];
  }
}

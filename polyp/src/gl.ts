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

/** A half-float image that can be drawn into and read from. */
export interface Target extends Surface, Picture {}

/** Two such images that one shader fills together. */
export interface DoubleTarget extends Surface {
  readonly first: Picture;
  readonly second: Picture;
}

export function createTarget(gl: GL, channels: 2 | 4, w: number, h: number): Target {
  const picture = createImage(gl, channels, w, h);
  return { ...picture, ...createSurface(gl, [picture], w, h) };
}

export function createDoubleTarget(gl: GL, w: number, h: number): DoubleTarget {
  const first = createImage(gl, 4, w, h);
  const second = createImage(gl, 4, w, h);
  return { first, second, ...createSurface(gl, [first, second], w, h) };
}

function createImage(gl: GL, channels: 2 | 4, w: number, h: number): Picture {
  const picture = createTexture(gl, gl.TEXTURE_2D, gl.CLAMP_TO_EDGE);
  gl.texStorage2D(gl.TEXTURE_2D, 1, channels === 2 ? gl.RG16F : gl.RGBA16F, w, h);
  return picture;
}

function createSurface(gl: GL, pictures: readonly Picture[], w: number, h: number): Surface {
  const fb = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
  const outputs = pictures.map((_, i) => gl.COLOR_ATTACHMENT0 + i);
  pictures.forEach(({ tex }, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, outputs[i], gl.TEXTURE_2D, tex, 0));
  gl.drawBuffers(outputs);
  checkFramebuffer(gl);
  return { fb, w, h };
}

export function deleteTarget(gl: GL, target: Target): void {
  gl.deleteFramebuffer(target.fb);
  gl.deleteTexture(target.tex);
}

export function deleteDoubleTarget(gl: GL, { fb, first, second }: DoubleTarget): void {
  gl.deleteFramebuffer(fb);
  gl.deleteTexture(first.tex);
  gl.deleteTexture(second.tex);
}

/** A block of half-floats, or pairs of them. Each slab is several neighbouring layers, filled by one drawing. */
export interface Volume extends Picture {
  readonly slabs: readonly Surface[];
}

export const SLAB_LAYERS = 8; // must match shaders/slab.glsl

export function createVolume(gl: GL, channels: 1 | 2, w: number, h: number, layers: number): Volume {
  const picture = createTexture(gl, gl.TEXTURE_3D, gl.CLAMP_TO_EDGE);
  gl.texStorage3D(gl.TEXTURE_3D, 1, channels === 1 ? gl.R16F : gl.RG16F, w, h, layers);
  const outputs = Array.from({ length: SLAB_LAYERS }, (_, i) => gl.COLOR_ATTACHMENT0 + i);
  const slabs = Array.from({ length: layers / SLAB_LAYERS }, (_, slab): Surface => {
    const fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    outputs.forEach((output, i) =>
      gl.framebufferTextureLayer(gl.FRAMEBUFFER, output, picture.tex, 0, slab * SLAB_LAYERS + i));
    gl.drawBuffers(outputs);
    checkFramebuffer(gl);
    return { fb, w, h };
  });
  return { ...picture, slabs };
}

/** A repeating cube of two random numbers per cell. Blended while reading, it is smooth noise for the price of a look-up. */
export function createGrain(gl: GL, size: number): Picture {
  const picture = createTexture(gl, gl.TEXTURE_3D, gl.REPEAT);
  const data = new Uint8Array(size ** 3 * 2);
  let seed = 1;
  for (let i = 0; i < data.length; i++) {
    seed = Math.imul(seed, 1664525) + 1013904223 | 0;
    data[i] = (seed >>> 16 ^ seed >>> 24) & 255;
  }
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texStorage3D(gl.TEXTURE_3D, 1, gl.RG8, size, size, size);
  gl.texSubImage3D(gl.TEXTURE_3D, 0, 0, 0, 0, size, size, size, gl.RG, gl.UNSIGNED_BYTE, data);
  return picture;
}

function createTexture(gl: GL, kind: GLenum, wrap: GLenum): Picture {
  const tex = gl.createTexture();
  gl.bindTexture(kind, tex);
  gl.texParameteri(kind, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(kind, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(kind, gl.TEXTURE_WRAP_S, wrap);
  gl.texParameteri(kind, gl.TEXTURE_WRAP_T, wrap);
  gl.texParameteri(kind, gl.TEXTURE_WRAP_R, wrap);
  return { tex, kind };
}

function checkFramebuffer(gl: GL): void {
  const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
  if (status !== gl.FRAMEBUFFER_COMPLETE && !gl.isContextLost()) {
    throw new Error(`Framebuffer incomplete: 0x${status.toString(16)}`);
  }
}

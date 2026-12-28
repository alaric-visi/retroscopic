import { SHADER_CONSTANTS } from './constants';
import commonSrc from './shaders/common.glsl?raw';

export type GL = WebGL2RenderingContext;

const SMOOTHING_SAMPLES = 4;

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

const constantsSrc = Object.entries(SHADER_CONSTANTS)
  .map(([name, value]) => `const float ${name} = ${value.toFixed(4)};`)
  .join('\n');

function compile(gl: GL, type: number, source: string): WebGLShader {
  const shader = gl.createShader(type);
  if (!shader) throw new Error('Could not create shader');
  gl.shaderSource(shader, `#version 300 es\nprecision highp float;\nprecision highp int;\n${constantsSrc}\n${commonSrc}\n#line 1\n${source}`);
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

/** Somewhere to draw. */
export interface Surface {
  readonly fb: WebGLFramebuffer;
  readonly w: number;
  readonly h: number;
}

/** A two-channel half-float picture (ordinary light, and heat) that can be drawn into and read from. */
export interface Target extends Surface {
  readonly tex: WebGLTexture;
}

/** Smooths the edges of whatever is drawn into it, and lets solid things hide each other. Cannot be read from. */
export interface SmoothSurface extends Surface {
  readonly buffers: readonly WebGLRenderbuffer[];
}

function checkFramebuffer(gl: GL): void {
  const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
  if (status !== gl.FRAMEBUFFER_COMPLETE && !gl.isContextLost()) {
    throw new Error(`Framebuffer incomplete: 0x${status.toString(16)}`);
  }
}

export function createTarget(gl: GL, w: number, h: number): Target {
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RG16F, w, h);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const fb = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  checkFramebuffer(gl);
  return { fb, tex, w, h };
}

export function deleteTarget(gl: GL, target: Target): void {
  gl.deleteFramebuffer(target.fb);
  gl.deleteTexture(target.tex);
}

export function createSmoothSurface(gl: GL, w: number, h: number): SmoothSurface {
  const fb = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
  const attach = (format: GLenum, attachment: GLenum): WebGLRenderbuffer => {
    const buffer = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, buffer);
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, SMOOTHING_SAMPLES, format, w, h);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, attachment, gl.RENDERBUFFER, buffer);
    return buffer;
  };
  const buffers = [attach(gl.RG16F, gl.COLOR_ATTACHMENT0), attach(gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT)];
  checkFramebuffer(gl);
  return { fb, w, h, buffers };
}

export function deleteSmoothSurface(gl: GL, surface: SmoothSurface): void {
  gl.deleteFramebuffer(surface.fb);
  for (const buffer of surface.buffers) gl.deleteRenderbuffer(buffer);
}

/** Copies a finished smooth surface into a picture of the same size, and lets go of what it no longer needs. */
export function resolveSurface(gl: GL, from: SmoothSurface, to: Target): void {
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, from.fb);
  gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, to.fb);
  gl.blitFramebuffer(0, 0, from.w, from.h, 0, 0, to.w, to.h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
  gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);
}

/** One entry per copy of a shape. `layout` gives the floats in each attribute, in the order the shader numbers them. */
export interface Copies {
  readonly vao: WebGLVertexArrayObject;
  readonly count: number;
}

/** `repeat` draws each entry several times over. */
export function createCopies(gl: GL, data: Float32Array, layout: readonly number[], repeat = 1): Copies {
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  const floats = layout.reduce((sum, size) => sum + size, 0);
  let offset = 0;
  layout.forEach((size, location) => {
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(location, size, gl.FLOAT, false, floats * 4, offset * 4);
    gl.vertexAttribDivisor(location, repeat);
    offset += size;
  });
  gl.bindVertexArray(null);
  return { vao, count: (data.length / floats) * repeat };
}

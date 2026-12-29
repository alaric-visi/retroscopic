import commonSrc from './shaders/common.glsl?raw';
import { COUNTS } from './counts';
import type { Mesh } from './meshes';

export type GL = WebGL2RenderingContext;

export function createContext(canvas: HTMLCanvasElement): GL | null {
  return canvas.getContext('webgl2', {
    antialias: false, depth: false, stencil: false, alpha: false, powerPreference: 'high-performance',
  });
}

export interface Program {
  readonly handle: WebGLProgram;
  readonly uniforms: Readonly<Record<string, WebGLUniformLocation>>;
}

const countsSrc = Object.entries(COUNTS).map(([name, value]) => `const int ${name} = ${value};`).join('\n');

function compile(gl: GL, type: number, src: string): WebGLShader {
  const shader = gl.createShader(type);
  if (!shader) throw new Error('Could not create shader');
  gl.shaderSource(shader, `#version 300 es\nprecision highp float;\nprecision highp int;\n${countsSrc}\n${commonSrc}\n#line 1\n${src}`);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    throw new Error(`Shader compile failed: ${gl.getShaderInfoLog(shader)}`);
  }
  return shader;
}

export const FRAME_BLOCK_BINDING = 0;

/** Links a program, looks up every active uniform, and hooks up the shared Frame block. */
export function createProgram(gl: GL, vertexSrc: string, fragmentSrc: string): Program {
  const handle = gl.createProgram();
  const shaders = [compile(gl, gl.VERTEX_SHADER, vertexSrc), compile(gl, gl.FRAGMENT_SHADER, fragmentSrc)];
  for (const shader of shaders) gl.attachShader(handle, shader);
  gl.linkProgram(handle);
  if (!gl.getProgramParameter(handle, gl.LINK_STATUS)) {
    throw new Error(`Program link failed: ${gl.getProgramInfoLog(handle)}`);
  }
  for (const shader of shaders) gl.deleteShader(shader);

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

/** Two-channel image format: R = light, G = heat. Half-float where the GPU allows it. */
export interface SignalFormat {
  readonly internal: number;
  readonly type: number;
}

export function signalFormat(gl: GL): SignalFormat {
  return gl.getExtension('EXT_color_buffer_float')
    ? { internal: gl.RG16F, type: gl.HALF_FLOAT }
    : { internal: gl.RG8, type: gl.UNSIGNED_BYTE };
}

export interface Picture {
  readonly tex: WebGLTexture;
}

export interface Target extends Picture {
  readonly fb: WebGLFramebuffer;
  readonly w: number;
  readonly h: number;
}

function assertComplete(gl: GL): void {
  const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
  if (status !== gl.FRAMEBUFFER_COMPLETE && !gl.isContextLost()) {
    throw new Error(`Framebuffer incomplete: 0x${status.toString(16)}`);
  }
}

function createTexture(gl: GL, minFilter: number): WebGLTexture {
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, minFilter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return tex;
}

export function createTarget(gl: GL, format: SignalFormat, w: number, h: number): Target {
  const tex = createTexture(gl, gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, format.internal, w, h, 0, gl.RG, format.type, null);
  const fb = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  assertComplete(gl);
  gl.clearColor(0, 0, 0, 1);
  gl.clear(gl.COLOR_BUFFER_BIT);
  return { fb, tex, w, h };
}

export function deleteTarget(gl: GL, target: Target): void {
  gl.deleteFramebuffer(target.fb);
  gl.deleteTexture(target.tex);
}

/** One brightness per pixel, with smaller copies for small letters. */
export function createLetterTexture(gl: GL, image: HTMLCanvasElement): Picture {
  const tex = createTexture(gl, gl.LINEAR_MIPMAP_LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, image);
  gl.generateMipmap(gl.TEXTURE_2D);
  return { tex };
}

/** Multisampled colour + depth that the 3D scene draws into before being resolved to a Target. */
export interface SceneBuffer {
  readonly fb: WebGLFramebuffer;
  readonly renderbuffers: readonly WebGLRenderbuffer[];
}

const MSAA_SAMPLES = 4;

export function createSceneBuffer(gl: GL, format: SignalFormat, w: number, h: number): SceneBuffer {
  const fb = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
  const attach = (internal: number, attachment: number): WebGLRenderbuffer => {
    const supported: Int32Array | null = gl.getInternalformatParameter(gl.RENDERBUFFER, internal, gl.SAMPLES);
    const samples = Math.min(MSAA_SAMPLES, supported?.[0] ?? 0);
    const buffer = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, buffer);
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, internal, w, h);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, attachment, gl.RENDERBUFFER, buffer);
    return buffer;
  };
  const renderbuffers = [
    attach(format.internal, gl.COLOR_ATTACHMENT0),
    attach(gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT),
  ];
  assertComplete(gl);
  return { fb, renderbuffers };
}

export function deleteSceneBuffer(gl: GL, buffer: SceneBuffer): void {
  gl.deleteFramebuffer(buffer.fb);
  for (const rb of buffer.renderbuffers) gl.deleteRenderbuffer(rb);
}

/** Something the scene draws: a program and the geometry it runs on. */
export interface Part {
  readonly program: Program;
  readonly draw: () => void;
}

/** One mesh drawn `instances` times. The vertex shader tells the copies apart by gl_InstanceID. */
export function meshPart(gl: GL, program: Program, mesh: Mesh, instances: number): Part {
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, mesh.vertices, gl.STATIC_DRAW);
  describeAttributes(gl, mesh.layout, 0);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.indices, gl.STATIC_DRAW);
  const draw = (): void => {
    gl.bindVertexArray(vao);
    gl.drawElementsInstanced(gl.TRIANGLES, mesh.indices.length, gl.UNSIGNED_SHORT, 0, instances);
  };
  return { program, draw };
}

/** Geometry the vertex shader makes up from gl_VertexID and gl_InstanceID alone. */
export function proceduralPart(gl: GL, program: Program, mode: number, vertices: number, instances = 1): Part {
  const vao = gl.createVertexArray();
  const draw = (): void => {
    gl.bindVertexArray(vao);
    gl.drawArraysInstanced(mode, 0, vertices, instances);
  };
  return { program, draw };
}

/** Instances that the page works out afresh for every frame. */
export interface Stream {
  readonly data: Float32Array<ArrayBuffer>;
  readonly count: number;
}

export function streamedPart(gl: GL, program: Program, vertices: number, stream: Stream, layout: readonly number[]): Part {
  const vao = gl.createVertexArray();
  const buffer = gl.createBuffer();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, stream.data.byteLength, gl.DYNAMIC_DRAW);
  const floats = describeAttributes(gl, layout, 1);
  const draw = (): void => {
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, stream.data, 0, stream.count * floats);
    gl.bindVertexArray(vao);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, vertices, stream.count);
  };
  return { program, draw };
}

/** Describes the bound buffer, and returns the number of floats in each entry. */
function describeAttributes(gl: GL, layout: readonly number[], divisor: number): number {
  const floats = layout.reduce((sum, size) => sum + size, 0);
  let offset = 0;
  layout.forEach((size, location) => {
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(
      location, size, gl.FLOAT, false, floats * Float32Array.BYTES_PER_ELEMENT, offset * Float32Array.BYTES_PER_ELEMENT,
    );
    gl.vertexAttribDivisor(location, divisor);
    offset += size;
  });
  return floats;
}

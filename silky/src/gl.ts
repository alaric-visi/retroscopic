import commonSrc from './shaders/common.glsl?raw';
import type { Mesh } from './meshes';
import { COUNTS, LAMP, MEASURES } from './shared';

export type GL = WebGL2RenderingContext;

export function createContext(canvas: HTMLCanvasElement): GL | null {
  return canvas.getContext('webgl2', {
    antialias: false, depth: false, stencil: false, alpha: false, powerPreference: 'high-performance',
  });
}

// ---- programs -----------------------------------------------------------------

export interface Program {
  readonly handle: WebGLProgram;
  readonly uniforms: Readonly<Record<string, WebGLUniformLocation>>;
}

const sharedSrc = [
  ...Object.entries(COUNTS).map(([name, value]) => `const int ${name} = ${value};`),
  ...Object.entries(MEASURES).map(([name, value]) => `const float ${name} = ${value.toFixed(6)};`),
  `const vec3 LAMP = vec3(${LAMP.map(part => part.toFixed(6)).join(', ')});`,
].join('\n');
const headerSrc = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
precision highp sampler2DShadow;
${sharedSrc}
${commonSrc}
#line 1
`;

function compile(gl: GL, type: number, src: string): WebGLShader {
  const shader = gl.createShader(type);
  if (!shader) throw new Error('Could not create shader');
  gl.shaderSource(shader, headerSrc + src);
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

// ---- pictures -----------------------------------------------------------------

/** How the pixels of a picture are stored. */
export interface PixelFormat {
  readonly internal: number;
  readonly layout: number;
  readonly type: number;
}

/** R = light, G = heat. Half-float where the graphics chip allows it. */
export function signalFormat(gl: GL): PixelFormat {
  return gl.getExtension('EXT_color_buffer_float')
    ? { internal: gl.RG16F, layout: gl.RG, type: gl.HALF_FLOAT }
    : { internal: gl.RG8, layout: gl.RG, type: gl.UNSIGNED_BYTE };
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

function createTexture(gl: GL, { internal, layout, type }: PixelFormat, w: number, h: number, filter: number): WebGLTexture {
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D, 0, internal, w, h, 0, layout, type, null);
  return tex;
}

function createFramebuffer(gl: GL, attachment: number, tex: WebGLTexture): WebGLFramebuffer {
  const fb = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, attachment, gl.TEXTURE_2D, tex, 0);
  assertComplete(gl);
  return fb;
}

export function createTarget(gl: GL, format: PixelFormat, w: number, h: number): Target {
  const tex = createTexture(gl, format, w, h, gl.LINEAR);
  const fb = createFramebuffer(gl, gl.COLOR_ATTACHMENT0, tex);
  gl.clearColor(0, 0, 0, 1);
  gl.clear(gl.COLOR_BUFFER_BIT);
  return { fb, tex, w, h };
}

/** A square picture of depths. Shaders read it as a share, 0 to 1, of nearby texels that are further away. */
export function createShadowTarget(gl: GL, size: number): Target {
  const format = { internal: gl.DEPTH_COMPONENT16, layout: gl.DEPTH_COMPONENT, type: gl.UNSIGNED_SHORT };
  const tex = createTexture(gl, format, size, size, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
  return { fb: createFramebuffer(gl, gl.DEPTH_ATTACHMENT, tex), tex, w: size, h: size };
}

export function deleteTarget(gl: GL, target: Target): void {
  gl.deleteFramebuffer(target.fb);
  gl.deleteTexture(target.tex);
}

/** Four numbers per pixel, sent afresh by the page for every frame. */
export interface DataPicture extends Picture {
  readonly upload: (data: Float32Array) => void;
}

export function createDataPicture(gl: GL, w: number, h: number): DataPicture {
  const tex = createTexture(gl, { internal: gl.RGBA32F, layout: gl.RGBA, type: gl.FLOAT }, w, h, gl.NEAREST);
  const upload = (data: Float32Array): void => {
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, gl.RGBA, gl.FLOAT, data);
  };
  return { tex, upload };
}

/** Multisampled colour and depth that the scene is drawn into before being resolved to a Target. */
export interface SceneBuffer {
  readonly fb: WebGLFramebuffer;
  readonly renderbuffers: readonly WebGLRenderbuffer[];
}

const MSAA_SAMPLES = 4;

export function createSceneBuffer(gl: GL, format: PixelFormat, w: number, h: number): SceneBuffer {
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

// ---- geometry -----------------------------------------------------------------

/** Something to draw: a program and the geometry it runs on. */
export interface Part {
  readonly program: Program;
  readonly draw: () => void;
}

/** One mesh drawn `instances` times. The vertex shader tells the copies apart by gl_InstanceID. */
export function meshPart(gl: GL, program: Program, { vertices, indices }: Mesh, instances = 1): Part {
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
  const draw = (): void => {
    gl.bindVertexArray(vao);
    gl.drawElementsInstanced(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0, instances);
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

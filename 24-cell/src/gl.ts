import frameSrc from './shaders/frame.glsl?raw';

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

function compile(gl: GL, type: number, src: string): WebGLShader {
  const shader = gl.createShader(type);
  if (!shader) throw new Error('Could not create shader');
  const stage = type === gl.FRAGMENT_SHADER ? '#define FRAGMENT' : '';
  gl.shaderSource(shader, `#version 300 es\nprecision highp float;\nprecision highp int;\n${stage}\n${frameSrc}\n${src}`);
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

/** Two-channel image format: R = phosphor signal, G = glow. Half-float where the GPU allows it. */
export interface SignalFormat {
  readonly internal: number;
  readonly type: number;
}

export function signalFormat(gl: GL): SignalFormat {
  return gl.getExtension('EXT_color_buffer_float')
    ? { internal: gl.RG16F, type: gl.HALF_FLOAT }
    : { internal: gl.RG8, type: gl.UNSIGNED_BYTE };
}

export interface Target {
  readonly fb: WebGLFramebuffer;
  readonly tex: WebGLTexture;
  readonly w: number;
  readonly h: number;
}

function assertComplete(gl: GL): void {
  const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
  if (status !== gl.FRAMEBUFFER_COMPLETE && !gl.isContextLost()) {
    throw new Error(`Framebuffer incomplete: 0x${status.toString(16)}`);
  }
}

export function createTarget(gl: GL, format: SignalFormat, w: number, h: number): Target {
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, format.internal, w, h, 0, gl.RG, format.type, null);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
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

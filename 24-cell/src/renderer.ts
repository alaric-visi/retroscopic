import fullscreenVert from './shaders/fullscreen.vert.glsl?raw';
import solidVert from './shaders/solid.vert.glsl?raw';
import solidFrag from './shaders/solid.frag.glsl?raw';
import faceVert from './shaders/face.vert.glsl?raw';
import faceFrag from './shaders/face.frag.glsl?raw';
import dustVert from './shaders/dust.vert.glsl?raw';
import dustFrag from './shaders/dust.frag.glsl?raw';
import backdropFrag from './shaders/backdrop.frag.glsl?raw';
import trailFrag from './shaders/trail.frag.glsl?raw';
import bloomFrag from './shaders/bloom.frag.glsl?raw';
import presentFrag from './shaders/present.frag.glsl?raw';

import { orbitCamera } from './camera';
import {
  FACES, FILAMENTS, HUBS, NODES, PROJECTED_FLOATS, STRUCT_SCALE, STRUTS, projectVertices, type Link,
} from './cell24';
import {
  FRAME_BLOCK_BINDING, createProgram, createSceneBuffer, createTarget, deleteSceneBuffer, deleteTarget, signalFormat,
  type GL, type Program, type SceneBuffer, type SignalFormat, type Target,
} from './gl';
import { MAX_CLICKS, type Interaction } from './interaction';
import { FACE_LAYOUT, PART_LAYOUT, faceMesh, filamentMesh, hubMesh, nodeMesh, strutMesh, type Mesh } from './meshes';

const DUST_COUNT = 2600;
const BLOOM_LEVELS = 6;
const TRAIL_DECAY_PER_FRAME = 0.9; // at 60 fps
const LINK_ATTRIBUTE = 3;
const RADIUS_SCALE = 0.42 * STRUCT_SCALE;
const POINTER_REACH = 0.4 * STRUCT_SCALE;
const FRAME_HEADER_FLOATS = 16 + 7 * 4; // the matrix, then seven vec4s

/** Something drawn once per link of the 24-cell. */
interface Instanced {
  readonly vao: WebGLVertexArrayObject;
  readonly indexCount: number;
  readonly instances: number;
}

/** Everything whose size depends on the window. Rebuilt as a unit. */
interface Targets {
  readonly multisampled: SceneBuffer;
  readonly scene: Target;
  readonly bloom: readonly Target[];
  trail: Target;
  previousTrail: Target;
}

export class Renderer {
  private readonly format: SignalFormat;
  private readonly solids: readonly Instanced[];
  private readonly faces: Instanced;
  private readonly emptyVao: WebGLVertexArrayObject;
  private readonly programs: Record<'backdrop' | 'solid' | 'face' | 'dust' | 'trail' | 'bloom' | 'present', Program>;
  private readonly frameData = new Float32Array(FRAME_HEADER_FLOATS + MAX_CLICKS * 4 + PROJECTED_FLOATS);
  private targets: Targets | null = null;

  constructor(private readonly gl: GL) {
    this.format = signalFormat(gl);
    this.programs = {
      backdrop: createProgram(gl, fullscreenVert, backdropFrag),
      solid: createProgram(gl, solidVert, solidFrag),
      face: createProgram(gl, faceVert, faceFrag),
      dust: createProgram(gl, dustVert, dustFrag),
      trail: createProgram(gl, fullscreenVert, trailFrag),
      bloom: createProgram(gl, fullscreenVert, bloomFrag),
      present: createProgram(gl, fullscreenVert, presentFrag),
    };
    this.solids = [
      this.instanced(strutMesh(), PART_LAYOUT, STRUTS),
      this.instanced(hubMesh(), PART_LAYOUT, HUBS),
      this.instanced(filamentMesh(), PART_LAYOUT, FILAMENTS),
      this.instanced(nodeMesh(), PART_LAYOUT, NODES),
    ];
    this.faces = this.instanced(faceMesh(), FACE_LAYOUT, FACES);
    this.emptyVao = gl.createVertexArray();

    gl.bindBufferBase(gl.UNIFORM_BUFFER, FRAME_BLOCK_BINDING, gl.createBuffer());
    gl.bufferData(gl.UNIFORM_BUFFER, this.frameData.byteLength, gl.DYNAMIC_DRAW);
  }

  /** `sceneScale` is the share of display resolution given to the 3D scene. */
  resize(width: number, height: number, sceneScale: number): void {
    const w = Math.max(1, Math.round(width * sceneScale));
    const h = Math.max(1, Math.round(height * sceneScale));
    if (this.targets?.scene.w === w && this.targets.scene.h === h) return;
    this.freeTargets();
    const { gl, format } = this;
    const reduced = (level: number): Target =>
      createTarget(gl, format, Math.max(1, w >> level), Math.max(1, h >> level));
    this.targets = {
      multisampled: createSceneBuffer(gl, format, w, h),
      scene: createTarget(gl, format, w, h),
      trail: reduced(1),
      previousTrail: reduced(1),
      bloom: Array.from({ length: BLOOM_LEVELS }, (_, i) => reduced(i + 1)),
    };
  }

  render(time: number, dt: number, interaction: Interaction): void {
    if (!this.targets) return;
    this.writeFrame(time, interaction, this.targets.scene);
    this.drawScene(this.targets);
    this.drawTrail(this.targets, dt);
    this.drawBloom(this.targets);
    this.present(this.targets);
  }

  // ---- passes ---------------------------------------------------------------

  private drawScene({ multisampled, scene }: Targets): void {
    const { gl, programs } = this;
    gl.bindFramebuffer(gl.FRAMEBUFFER, multisampled.fb);
    gl.viewport(0, 0, scene.w, scene.h);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    this.fullscreen(programs.backdrop);

    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    gl.useProgram(programs.solid.handle);
    for (const part of this.solids) this.drawInstanced(part);
    gl.disable(gl.CULL_FACE);

    gl.depthMask(false);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.useProgram(programs.face.handle);
    this.drawInstanced(this.faces);
    gl.useProgram(programs.dust.handle);
    gl.bindVertexArray(this.emptyVao);
    gl.drawArrays(gl.POINTS, 0, DUST_COUNT);
    gl.disable(gl.BLEND);
    gl.depthMask(true);
    gl.disable(gl.DEPTH_TEST);

    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, scene.fb);
    gl.blitFramebuffer(0, 0, scene.w, scene.h, 0, 0, scene.w, scene.h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    // Lets tile-based GPUs skip writing the multisampled data out to memory.
    gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);
  }

  private drawTrail(targets: Targets, dt: number): void {
    const { gl, programs: { trail } } = this;
    [targets.trail, targets.previousTrail] = [targets.previousTrail, targets.trail];
    gl.useProgram(trail.handle);
    gl.uniform1f(trail.uniforms.uDecay, Math.pow(TRAIL_DECAY_PER_FRAME, dt * 60));
    this.bindTextures(trail, { uScene: targets.scene, uPrevious: targets.previousTrail });
    this.drawInto(targets.trail, trail);
  }

  private drawBloom({ scene, bloom: levels }: Targets): void {
    const { gl, programs: { bloom } } = this;
    const step = (source: Target, destination: Target, extract: number, gain: number): void => {
      gl.useProgram(bloom.handle);
      gl.uniform1f(bloom.uniforms.uExtract, extract);
      gl.uniform1f(bloom.uniforms.uGain, gain);
      this.bindTextures(bloom, { uSource: source });
      this.drawInto(destination, bloom);
    };
    levels.forEach((level, i) => step(i === 0 ? scene : levels[i - 1], level, i === 0 ? 1 : 0, 1));
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    for (let i = levels.length - 1; i > 0; i--) step(levels[i], levels[i - 1], 0, 0.72);
    gl.disable(gl.BLEND);
  }

  private present({ scene, trail, bloom }: Targets): void {
    const { gl, programs: { present } } = this;
    const { width, height } = gl.canvas;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, width, height);
    gl.useProgram(present.handle);
    gl.uniform1f(present.uniforms.uScanPitch, Math.max(2, Math.round((2 * width) / window.innerWidth)));
    this.bindTextures(present, { uScene: scene, uTrail: trail, uBloom: bloom[0] });
    this.fullscreen(present);
  }

  // ---- drawing helpers --------------------------------------------------------

  private bindTextures(program: Program, textures: Record<string, Target>): void {
    const { gl } = this;
    Object.entries(textures).forEach(([name, target], unit) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, target.tex);
      gl.uniform1i(program.uniforms[name], unit);
    });
  }

  private drawInto(target: Target, program: Program): void {
    this.gl.bindFramebuffer(this.gl.FRAMEBUFFER, target.fb);
    this.gl.viewport(0, 0, target.w, target.h);
    this.fullscreen(program);
  }

  private fullscreen(program: Program): void {
    this.gl.useProgram(program.handle);
    this.gl.bindVertexArray(this.emptyVao);
    this.gl.drawArrays(this.gl.TRIANGLES, 0, 3);
  }

  private drawInstanced({ vao, indexCount, instances }: Instanced): void {
    this.gl.bindVertexArray(vao);
    this.gl.drawElementsInstanced(this.gl.TRIANGLES, indexCount, this.gl.UNSIGNED_SHORT, 0, instances);
  }

  // ---- per-frame data ---------------------------------------------------------

  /** Fills the Frame block. The order here must match shaders/frame.glsl. */
  private writeFrame(t: number, { pointer, pointerVelocity, wake, clicks }: Interaction, { w, h }: Target): void {
    const camera = orbitCamera(t, pointer, w, h);
    const light = [Math.sin(t * 0.19) * 3, Math.cos(t * 0.16) * 2 + 1, Math.cos(t * 0.12) * 3];
    const pull = [pointer[0] * 2.4, pointer[1] * 2.4, 0.5 * Math.sin(t * 0.11)].map(v => v * POINTER_REACH);
    const pullStrength = 0.14 * (1 + Math.hypot(...pointerVelocity) * 5);
    const breathe = 1 + 0.04 * Math.sin(t * 0.12) + 0.02 * Math.sin(t * 0.07 + 1.7);
    const radius = (0.035 + 0.012 * wake) * RADIUS_SCALE * breathe;

    const data = this.frameData;
    data.set([
      ...camera.viewProjection,
      ...camera.eye, t,
      ...light, wake,
      ...pull, pullStrength,
      radius, clicks.length, camera.pixelsPerUnit, 0,
      ...camera.rayX, 0,
      ...camera.rayY, 0,
      ...camera.rayZ, 0,
    ]);
    data.set(clicks.flatMap(c => [c.x, c.y, t - c.bornAt, c.energy]), FRAME_HEADER_FLOATS);
    projectVertices(data.subarray(FRAME_HEADER_FLOATS + MAX_CLICKS * 4), t, wake, breathe);
    this.gl.bufferSubData(this.gl.UNIFORM_BUFFER, 0, data);
  }

  // ---- set-up and tear-down -----------------------------------------------------

  /** `layout` lists the float count of each per-vertex attribute, in location order. */
  private instanced({ vertices, indices }: Mesh, layout: readonly number[], links: readonly Link[]): Instanced {
    const { gl } = this;
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);

    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
    const stride = layout.reduce((sum, size) => sum + size, 0) * 4;
    let offset = 0;
    layout.forEach((size, location) => {
      gl.enableVertexAttribArray(location);
      gl.vertexAttribPointer(location, size, gl.FLOAT, false, stride, offset);
      offset += size * 4;
    });

    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(links.flatMap(({ a, b, ref }, i) => [a, b, ref, i])), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(LINK_ATTRIBUTE);
    gl.vertexAttribIPointer(LINK_ATTRIBUTE, 4, gl.UNSIGNED_BYTE, 0, 0);
    gl.vertexAttribDivisor(LINK_ATTRIBUTE, 1);

    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    return { vao, indexCount: indices.length, instances: links.length };
  }

  private freeTargets(): void {
    if (!this.targets) return;
    const { multisampled, scene, trail, previousTrail, bloom } = this.targets;
    deleteSceneBuffer(this.gl, multisampled);
    for (const target of [scene, trail, previousTrail, ...bloom]) deleteTarget(this.gl, target);
    this.targets = null;
  }
}

import bloomFrag from './shaders/bloom.frag.glsl?raw';
import fibreVert from './shaders/fibre.vert.glsl?raw';
import fringeVert from './shaders/fringe.vert.glsl?raw';
import fullscreenVert from './shaders/fullscreen.vert.glsl?raw';
import lampLib from './shaders/lamp.glsl?raw';
import loomVert from './shaders/loom.vert.glsl?raw';
import moteFrag from './shaders/mote.frag.glsl?raw';
import moteVert from './shaders/mote.vert.glsl?raw';
import pearlFrag from './shaders/pearl.frag.glsl?raw';
import pearlVert from './shaders/pearl.vert.glsl?raw';
import presentFrag from './shaders/present.frag.glsl?raw';
import shadowFrag from './shaders/shadow.frag.glsl?raw';
import silkFrag from './shaders/silk.frag.glsl?raw';
import silkVert from './shaders/silk.vert.glsl?raw';
import splineLib from './shaders/spline.glsl?raw';
import strandLib from './shaders/strand.glsl?raw';
import threadFrag from './shaders/thread.frag.glsl?raw';
import trailFrag from './shaders/trail.frag.glsl?raw';

import { driftingCamera, lampView, pixelsPerUnit } from './camera';
import type { Cloth } from './cloth';
import {
  FRAME_BLOCK_BINDING, createDataPicture, createProgram, createSceneBuffer, createShadowTarget, createTarget,
  deleteSceneBuffer, deleteTarget, meshPart, proceduralPart, signalFormat,
  type DataPicture, type GL, type Part, type Picture, type PixelFormat, type Program, type SceneBuffer, type Target,
} from './gl';
import { sheetMesh } from './meshes';
import type { Pulses } from './pulses';
import { COUNTS } from './shared';
import type { Stage } from './stage';

const SHADOW_SIZE = 1024;
const BLOOM_LEVELS = 5;
const BLOOM_SPREAD = 0.72; // how much of each wider level reaches the one above
const TRAIL_DECAY_PER_FRAME = 0.92; // at 60 fps
const { NODES, PEARLS, STRANDS, STRAND_JOINTS, LOOM_THREADS, LOOM_JOINTS, FIBRES, FIBRE_JOINTS, MOTES } = COUNTS;
const FRAME_BLOCK_FLOATS = 16 + 16 + 4 + 4 + 4 + COUNTS.PULSES;

/** What there is to draw this frame. `step` is the time since the last one, in seconds. */
export interface Moment {
  readonly cloth: Cloth;
  readonly pulses: Pulses;
  readonly seconds: number;
  readonly step: number;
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
  private readonly format: PixelFormat;
  private readonly clothPicture: DataPicture;
  private readonly shadow: Target;
  private readonly casters: readonly Part[];
  private readonly solids: readonly Part[];
  private readonly lights: readonly Part[]; // drawn after the solids and added to them
  private readonly passes: Record<'trail' | 'bloom' | 'present', Program>;
  private readonly fullscreenVao: WebGLVertexArrayObject;
  private readonly frameBlock = new Float32Array(FRAME_BLOCK_FLOATS);
  private targets: Targets | null = null;

  constructor(private readonly gl: GL) {
    this.format = signalFormat(gl);
    this.clothPicture = createDataPicture(gl, NODES, NODES * 2);
    this.shadow = createShadowTarget(gl, SHADOW_SIZE);
    this.casters = casterParts(gl);
    this.solids = solidParts(gl);
    this.lights = lightParts(gl);
    this.passes = {
      trail: createProgram(gl, fullscreenVert, trailFrag),
      bloom: createProgram(gl, fullscreenVert, bloomFrag),
      present: createProgram(gl, fullscreenVert, presentFrag),
    };
    this.fullscreenVao = gl.createVertexArray();

    gl.bindBufferBase(gl.UNIFORM_BUFFER, FRAME_BLOCK_BINDING, gl.createBuffer());
    gl.bufferData(gl.UNIFORM_BUFFER, this.frameBlock.byteLength, gl.DYNAMIC_DRAW);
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

  render(moment: Moment, stage: Stage): void {
    if (!this.targets) return;
    this.writeFrameBlock(moment, stage, this.targets.scene.h);
    this.clothPicture.upload(moment.cloth.picture);
    this.drawShadow();
    this.drawScene(this.targets);
    this.drawTrail(this.targets, moment.step);
    this.drawBloom(this.targets);
    this.present(this.targets);
  }

  /** The order here must match the Frame block in shaders/common.glsl. */
  private writeFrameBlock({ cloth, pulses, seconds }: Moment, stage: Stage, pixelsHigh: number): void {
    const camera = driftingCamera(seconds, stage);
    this.frameBlock.set([
      ...camera.viewProjection,
      ...lampView(cloth.middle),
      ...camera.eye, seconds,
      ...cloth.middle, 0,
      stage.halfWidth, stage.halfHeight, pixelsPerUnit(stage, pixelsHigh), 0,
      ...pulses.all,
    ]);
    this.gl.bufferSubData(this.gl.UNIFORM_BUFFER, 0, this.frameBlock);
  }

  // ---- passes ---------------------------------------------------------------

  private drawShadow(): void {
    const { gl, shadow } = this;
    gl.bindFramebuffer(gl.FRAMEBUFFER, shadow.fb);
    gl.viewport(0, 0, shadow.w, shadow.h);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    this.drawParts(this.casters, { uCloth: this.clothPicture });
    gl.disable(gl.DEPTH_TEST);
  }

  private drawScene({ multisampled, scene }: Targets): void {
    const { gl } = this;
    const pictures = { uCloth: this.clothPicture, uShadow: this.shadow };
    gl.bindFramebuffer(gl.FRAMEBUFFER, multisampled.fb);
    gl.viewport(0, 0, scene.w, scene.h);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    gl.enable(gl.DEPTH_TEST);
    this.drawParts(this.solids, pictures);
    gl.depthMask(false);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    this.drawParts(this.lights, pictures);
    gl.disable(gl.BLEND);
    gl.depthMask(true);
    gl.disable(gl.DEPTH_TEST);

    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, scene.fb);
    gl.blitFramebuffer(0, 0, scene.w, scene.h, 0, 0, scene.w, scene.h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    // Lets tile-based GPUs skip writing the multisampled data out to memory.
    gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);
  }

  private drawTrail(targets: Targets, step: number): void {
    const { trail } = this.passes;
    [targets.trail, targets.previousTrail] = [targets.previousTrail, targets.trail];
    this.gl.useProgram(trail.handle);
    this.gl.uniform1f(trail.uniforms.uDecay, Math.pow(TRAIL_DECAY_PER_FRAME, step * 60));
    this.fullscreen(trail, targets.trail, { uScene: targets.scene, uPrevious: targets.previousTrail });
  }

  private drawBloom({ scene, bloom: levels }: Targets): void {
    const { gl, passes: { bloom } } = this;
    const blur = (source: Target, destination: Target, extract: number, gain: number): void => {
      gl.useProgram(bloom.handle);
      gl.uniform1f(bloom.uniforms.uExtract, extract);
      gl.uniform1f(bloom.uniforms.uGain, gain);
      this.fullscreen(bloom, destination, { uSource: source });
    };
    levels.forEach((level, i) => blur(i === 0 ? scene : levels[i - 1], level, i === 0 ? 1 : 0, 1));
    gl.enable(gl.BLEND);
    for (let i = levels.length - 1; i > 0; i--) blur(levels[i], levels[i - 1], 0, BLOOM_SPREAD);
    gl.disable(gl.BLEND);
  }

  private present({ scene, trail, bloom }: Targets): void {
    const { present } = this.passes;
    this.gl.useProgram(present.handle);
    this.gl.uniform2f(present.uniforms.uPageSize, window.innerWidth, window.innerHeight);
    this.fullscreen(present, null, { uScene: scene, uTrail: trail, uBloom: bloom[0] });
  }

  // ---- drawing helpers --------------------------------------------------------

  private drawParts(parts: readonly Part[], pictures: Record<string, Picture>): void {
    for (const { program, draw } of parts) {
      this.bindPictures(program, pictures);
      draw();
    }
  }

  /** Makes `program` current and gives it the pictures it reads, by the names they have in the shader. */
  private bindPictures(program: Program, pictures: Record<string, Picture>): void {
    const { gl } = this;
    gl.useProgram(program.handle);
    Object.entries(pictures).forEach(([name, { tex }], unit) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.uniform1i(program.uniforms[name] ?? null, unit);
    });
  }

  /** Runs a program over every pixel of `destination`, or of the canvas when that is null. */
  private fullscreen(program: Program, destination: Target | null, pictures: Record<string, Picture>): void {
    const { gl } = this;
    this.bindPictures(program, pictures);
    gl.bindFramebuffer(gl.FRAMEBUFFER, destination?.fb ?? null);
    gl.viewport(0, 0, destination?.w ?? gl.canvas.width, destination?.h ?? gl.canvas.height);
    gl.bindVertexArray(this.fullscreenVao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  private freeTargets(): void {
    if (!this.targets) return;
    const { multisampled, scene, trail, previousTrail, bloom } = this.targets;
    deleteSceneBuffer(this.gl, multisampled);
    for (const target of [scene, trail, previousTrail, ...bloom]) deleteTarget(this.gl, target);
    this.targets = null;
  }
}

const FROM_LAMP = '#define FROM_LAMP\n'; // the same shapes, as the lamp sees them

function casterParts(gl: GL): Part[] {
  const caster = (vertexSrc: string): Program => createProgram(gl, FROM_LAMP + splineLib + vertexSrc, shadowFrag);
  return [
    meshPart(gl, caster(silkVert), sheetMesh(128, 128)),
    meshPart(gl, caster(pearlVert), sheetMesh(12, 8), PEARLS * PEARLS),
  ];
}

function solidParts(gl: GL): Part[] {
  return [
    meshPart(gl, createProgram(gl, splineLib + silkVert, lampLib + silkFrag), sheetMesh(240, 240)),
    meshPart(gl, createProgram(gl, splineLib + pearlVert, lampLib + pearlFrag), sheetMesh(24, 14), PEARLS * PEARLS),
    threadPart(gl, splineLib + fringeVert, STRAND_JOINTS, STRANDS * 4),
  ];
}

function lightParts(gl: GL): Part[] {
  return [
    threadPart(gl, loomVert, LOOM_JOINTS, LOOM_THREADS),
    threadPart(gl, fibreVert, FIBRE_JOINTS, FIBRES),
    proceduralPart(gl, createProgram(gl, moteVert, moteFrag), gl.POINTS, MOTES),
  ];
}

/** Ribbons with two vertices at each joint, all worked out in the vertex shader. */
function threadPart(gl: GL, vertexSrc: string, joints: number, count: number): Part {
  const program = createProgram(gl, strandLib + vertexSrc, threadFrag);
  return proceduralPart(gl, program, gl.TRIANGLE_STRIP, joints * 2, count);
}

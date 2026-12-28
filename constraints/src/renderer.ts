import armVert from './shaders/arm.vert.glsl?raw';
import beadVert from './shaders/bead.vert.glsl?raw';
import bloomFrag from './shaders/bloom.frag.glsl?raw';
import cableLib from './shaders/cable.glsl?raw';
import cableVert from './shaders/cable.vert.glsl?raw';
import coronaVert from './shaders/corona.vert.glsl?raw';
import dialFrag from './shaders/dial.frag.glsl?raw';
import dialVert from './shaders/dial.vert.glsl?raw';
import floretVert from './shaders/floret.vert.glsl?raw';
import fullscreenVert from './shaders/fullscreen.vert.glsl?raw';
import hubVert from './shaders/hub.vert.glsl?raw';
import lightFrag from './shaders/light.frag.glsl?raw';
import needleVert from './shaders/needle.vert.glsl?raw';
import presentFrag from './shaders/present.frag.glsl?raw';
import solidFrag from './shaders/solid.frag.glsl?raw';
import solidLib from './shaders/solid.glsl?raw';
import sparkFrag from './shaders/spark.frag.glsl?raw';
import sparkVert from './shaders/spark.vert.glsl?raw';
import trailFrag from './shaders/trail.frag.glsl?raw';
import vortexLib from './shaders/vortex.glsl?raw';

import { driftingCamera } from './camera';
import {
  CABLE_LAYOUT, FLORET_LAYOUT, SHADER_CONSTANTS, VORTEX_LAYOUT, armInstances, beadInstances, cableInstances,
  floretInstances, hubInstances, motionAt,
} from './composition';
import {
  FRAME_BLOCK_BINDING, createProgram, createSceneBuffer, createTarget, deleteSceneBuffer, deleteTarget, meshPart,
  proceduralPart, signalFormat,
  type GL, type Part, type Program, type SceneBuffer, type SignalFormat, type Target,
} from './gl';
import { ballMesh, bladeMesh, cableMesh } from './meshes';

const BLOOM_LEVELS = 5;
const BLOOM_SPREAD = 0.72; // how much of each wider level reaches the one above
const TRAIL_DECAY_PER_FRAME = 0.85; // at 60 fps, as in the original
const FRAME_BLOCK_FLOATS = 16 + 3 * 4; // the matrix, then three vec4s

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
  private readonly solids: readonly Part[];
  private readonly lights: readonly Part[]; // drawn after the solids and added to them
  private readonly passes: Record<'trail' | 'bloom' | 'present', Program>;
  private readonly fullscreenVao: WebGLVertexArrayObject;
  private targets: Targets | null = null;

  constructor(private readonly gl: GL) {
    this.format = signalFormat(gl);
    const arm = solidProgram(gl, vortexLib + armVert);
    this.solids = solidParts(gl, arm);
    this.lights = lightParts(gl, arm);
    this.passes = {
      trail: createProgram(gl, fullscreenVert, trailFrag),
      bloom: createProgram(gl, fullscreenVert, bloomFrag),
      present: createProgram(gl, fullscreenVert, presentFrag),
    };
    this.fullscreenVao = gl.createVertexArray();

    gl.bindBufferBase(gl.UNIFORM_BUFFER, FRAME_BLOCK_BINDING, gl.createBuffer());
    gl.bufferData(gl.UNIFORM_BUFFER, FRAME_BLOCK_FLOATS * Float32Array.BYTES_PER_ELEMENT, gl.DYNAMIC_DRAW);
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
      bloom: Array.from({ length: BLOOM_LEVELS }, (_, i) => reduced(i + 2)),
    };
  }

  /** `step` is the time since the last frame, in seconds. */
  render(seconds: number, step: number): void {
    if (!this.targets) return;
    this.writeFrameBlock(seconds, this.targets.scene);
    this.drawScene(this.targets);
    this.drawTrail(this.targets, step);
    this.drawBloom(this.targets);
    this.present(this.targets);
  }

  /** The order here must match the Frame block in shaders/common.glsl. */
  private writeFrameBlock(seconds: number, { w, h }: Target): void {
    const camera = driftingCamera(seconds, w, h);
    this.gl.bufferSubData(this.gl.UNIFORM_BUFFER, 0, new Float32Array([
      ...camera.viewProjection,
      ...camera.eye, seconds,
      ...motionAt(seconds),
      camera.pixelsPerUnit, 0, 0, 0,
    ]));
  }

  // ---- passes ---------------------------------------------------------------

  private drawScene({ multisampled, scene }: Targets): void {
    const { gl } = this;
    gl.bindFramebuffer(gl.FRAMEBUFFER, multisampled.fb);
    gl.viewport(0, 0, scene.w, scene.h);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    gl.enable(gl.DEPTH_TEST);
    this.drawParts(this.solids);
    gl.depthMask(false);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    this.drawParts(this.lights);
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

  /** Starts from the trail: it already holds the scene at half size, so the costliest steps are saved. */
  private drawBloom({ trail, bloom: levels }: Targets): void {
    const { gl, passes: { bloom } } = this;
    const blur = (source: Target, destination: Target, extract: number, gain: number): void => {
      gl.useProgram(bloom.handle);
      gl.uniform1f(bloom.uniforms.uExtract, extract);
      gl.uniform1f(bloom.uniforms.uGain, gain);
      this.fullscreen(bloom, destination, { uSource: source });
    };
    levels.forEach((level, i) => blur(i === 0 ? trail : levels[i - 1], level, i === 0 ? 1 : 0, 1));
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

  private drawParts(parts: readonly Part[]): void {
    for (const { program, vao, draw } of parts) {
      this.gl.useProgram(program.handle);
      this.gl.bindVertexArray(vao);
      draw();
    }
  }

  /** Runs a program over every pixel of `destination`, or of the canvas when that is null. */
  private fullscreen(program: Program, destination: Target | null, textures: Record<string, Target>): void {
    const { gl } = this;
    gl.useProgram(program.handle);
    Object.entries(textures).forEach(([name, { tex }], unit) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.uniform1i(program.uniforms[name], unit);
    });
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

const solidProgram = (gl: GL, vertexSrc: string): Program => createProgram(gl, solidLib + vertexSrc, solidFrag);

function solidParts(gl: GL, arm: Program): Part[] {
  return [
    meshPart(gl, arm, bladeMesh(48, 4, 44), [0, 1].flatMap(armInstances), VORTEX_LAYOUT),
    meshPart(gl, solidProgram(gl, vortexLib + hubVert), ballMesh(10, 16), hubInstances(), VORTEX_LAYOUT),
    meshPart(gl, solidProgram(gl, cableLib + cableVert), cableMesh(480, 5, 3), cableInstances(), CABLE_LAYOUT),
    meshPart(gl, solidProgram(gl, cableLib + beadVert), ballMesh(8, 12), beadInstances(), CABLE_LAYOUT),
    meshPart(gl, solidProgram(gl, floretVert), ballMesh(6, 8), floretInstances(), FLORET_LAYOUT),
  ];
}

/** Drawn as light: the deepest filaments too, so that they never darken the blades around them. */
function lightParts(gl: GL, arm: Program): Part[] {
  const { NEEDLES, SPARKS, RINGS, DIAL_STEPS, CORONA_HAIRS, RIBBON_ROWS } = SHADER_CONSTANTS;
  const strip = gl.TRIANGLE_STRIP;
  return [
    meshPart(gl, arm, bladeMesh(22, 1, 0), armInstances(2), VORTEX_LAYOUT),
    proceduralPart(gl, createProgram(gl, vortexLib + needleVert, lightFrag), strip, 4, NEEDLES),
    proceduralPart(gl, createProgram(gl, cableLib + dialVert, dialFrag), strip, (DIAL_STEPS + 1) * 2, RINGS),
    proceduralPart(gl, createProgram(gl, coronaVert, lightFrag), strip, RIBBON_ROWS * 2, CORONA_HAIRS),
    proceduralPart(gl, createProgram(gl, vortexLib + sparkVert, sparkFrag), gl.POINTS, SPARKS),
  ];
}

import bloomFrag from './shaders/bloom.frag.glsl?raw';
import copyFrag from './shaders/copy.frag.glsl?raw';
import dustFrag from './shaders/dust.frag.glsl?raw';
import dustVert from './shaders/dust.vert.glsl?raw';
import fullscreenVert from './shaders/fullscreen.vert.glsl?raw';
import latticeLib from './shaders/lattice.glsl?raw';
import presentFrag from './shaders/present.frag.glsl?raw';
import resolveFrag from './shaders/resolve.frag.glsl?raw';
import solidFrag from './shaders/solid.frag.glsl?raw';
import solidVert from './shaders/solid.vert.glsl?raw';
import surfaceLib from './shaders/surface.glsl?raw';

import type { Vec3, View } from './camera';
import { SIGHT } from './constants';
import {
  FRAME_BLOCK_BINDING, createDepth, createMesh, createProgram, createTarget, deleteTarget, type DrawCopies, type GL,
  type Program, type Target,
} from './gl';
import { ballMesh, hubMesh, plainBallMesh, plainStrutMesh, staysMesh, strutMesh } from './meshes';
import { GROUPS, VisibleParts, type Group } from './visible';

const SOLID_SHRINK = 1.6; // each frame draws the lattice this much smaller than the scene it builds up
const JITTER_STEPS = 16; // frames before the sampling pattern repeats
const DUST_MOTES = 7000;
const BLOOM_LEVELS = 6;
const BLOOM_SPREAD = 0.75; // how much of each wider level reaches the one above
const BLOOM_THRESHOLD = 0.45;
const FRAME_BLOCK_FLOATS = 40;

/** Everything whose size depends on the window. Rebuilt as a unit. */
interface Targets {
  readonly solid: Target;
  readonly solidDepth: WebGLRenderbuffer;
  readonly scene: Target;
  readonly bloom: readonly Target[];
  picture: Target;
  previousPicture: Target;
}

export class Renderer {
  private readonly passes: Record<'solid' | 'resolve' | 'copy' | 'dust' | 'bloom' | 'present', Program>;
  private readonly meshes: Record<Group, DrawCopies>;
  private readonly emptyVao: WebGLVertexArrayObject;
  private readonly visible = new VisibleParts();
  private targets: Targets | null = null;
  private lastView: View | null = null; // null when there is no earlier picture to build on
  private frame = 0;

  constructor(private readonly gl: GL) {
    gl.bindBufferBase(gl.UNIFORM_BUFFER, FRAME_BLOCK_BINDING, gl.createBuffer());
    gl.bufferData(gl.UNIFORM_BUFFER, FRAME_BLOCK_FLOATS * Float32Array.BYTES_PER_ELEMENT, gl.DYNAMIC_DRAW);
    this.emptyVao = gl.createVertexArray(); // for shapes that are made up in the shaders

    const pass = (fragmentSrc: string): Program => createProgram(gl, fullscreenVert, fragmentSrc);
    this.passes = {
      solid: createProgram(gl, solidVert, latticeLib + surfaceLib + solidFrag),
      resolve: pass(resolveFrag),
      copy: pass(copyFrag),
      dust: createProgram(gl, dustVert, dustFrag),
      bloom: pass(bloomFrag),
      present: pass(presentFrag),
    };
    this.meshes = createMeshes(gl);
    gl.frontFace(gl.CW); // the view's third axis points forwards, which mirrors every triangle
  }

  /** `sceneScale` is the share of display resolution given to the scene. */
  resize(width: number, height: number, sceneScale: number): void {
    const w = Math.max(1, Math.round(width * sceneScale));
    const h = Math.max(1, Math.round(height * sceneScale));
    if (this.targets?.scene.w === w && this.targets.scene.h === h) return;
    this.freeTargets();
    const target = (channels: 2 | 4, shrink: number): Target =>
      createTarget(this.gl, channels, Math.max(1, Math.ceil(w / shrink)), Math.max(1, Math.ceil(h / shrink)));
    const solid = target(4, SOLID_SHRINK);
    this.targets = {
      solid,
      solidDepth: createDepth(this.gl, solid),
      picture: target(4, 1),
      previousPicture: target(4, 1),
      scene: target(2, 1),
      bloom: Array.from({ length: BLOOM_LEVELS }, (_, i) => target(2, 2 ** (i + 1))),
    };
    this.lastView = null;
  }

  render(seconds: number, view: View): void {
    if (!this.targets) return;
    this.writeFrameBlock(seconds, view, this.targets);
    this.drawSolids(this.targets, view);
    this.blendOverTime(this.targets);
    this.drawDust(this.targets);
    this.drawBloom(this.targets);
    this.present(this.targets);
    this.lastView = view;
    this.frame++;
  }

  /** The order here must match the Frame block in shaders/common.glsl. */
  private writeFrameBlock(seconds: number, view: View, { scene, solid }: Targets): void {
    const last = this.lastView ?? view;
    const columns = ({ axes }: View): number[] => axes.flatMap((column: Vec3) => [...column, 0]);
    const step = this.frame % JITTER_STEPS + 1;
    this.gl.bufferSubData(this.gl.UNIFORM_BUFFER, 0, new Float32Array([
      ...columns(view),
      ...columns(last),
      ...view.eye, seconds,
      ...last.eye, this.frame % 256,
      scene.w, scene.h, (halton(step, 2) - 0.5) / solid.w, (halton(step, 3) - 0.5) / solid.h,
      ...breathing(seconds), this.lastView ? 1 : 0,
    ]));
  }

  // ---- passes ---------------------------------------------------------------

  private drawSolids({ solid, scene }: Targets, view: View): void {
    const { gl } = this;
    this.visible.collect(view, scene.w / scene.h);
    gl.bindFramebuffer(gl.FRAMEBUFFER, solid.fb);
    gl.viewport(0, 0, solid.w, solid.h);
    gl.clearBufferfv(gl.COLOR, 0, [0, 0, SIGHT, 1]);
    gl.clearBufferfv(gl.DEPTH, 0, [1]);
    gl.useProgram(this.passes.solid.handle);
    gl.enable(gl.DEPTH_TEST);
    for (const group of GROUPS) this.meshes[group](this.visible.groups[group]);
    gl.disable(gl.DEPTH_TEST);
    gl.invalidateFramebuffer(gl.FRAMEBUFFER, [gl.DEPTH_ATTACHMENT]); // saves writing it out to memory
  }

  private blendOverTime(targets: Targets): void {
    [targets.picture, targets.previousPicture] = [targets.previousPicture, targets.picture];
    this.fullscreen(this.passes.resolve, targets.picture, { uSolid: targets.solid, uHistory: targets.previousPicture });
  }

  private drawDust({ picture, scene }: Targets): void {
    const { copy, dust } = this.passes;
    this.fullscreen(copy, scene, { uPicture: picture });
    this.adding(() => {
      this.use(dust, { uPicture: picture });
      this.gl.drawArrays(this.gl.POINTS, 0, DUST_MOTES);
    });
  }

  private drawBloom({ scene, bloom: levels }: Targets): void {
    const { gl, passes: { bloom } } = this;
    const blur = (source: Target, destination: Target, threshold: number, gain: number): void => {
      gl.useProgram(bloom.handle);
      gl.uniform1f(bloom.uniforms.uThreshold, threshold);
      gl.uniform1f(bloom.uniforms.uGain, gain);
      this.fullscreen(bloom, destination, { uSource: source });
    };
    levels.forEach((level, i) => blur(i === 0 ? scene : levels[i - 1], level, i === 0 ? BLOOM_THRESHOLD : 0, 1));
    this.adding(() => {
      for (let i = levels.length - 1; i > 0; i--) blur(levels[i], levels[i - 1], 0, BLOOM_SPREAD);
    });
  }

  private present({ scene, bloom }: Targets): void {
    const { present } = this.passes;
    this.gl.useProgram(present.handle);
    this.gl.uniform2f(present.uniforms.uPageSize, window.innerWidth, window.innerHeight);
    this.fullscreen(present, null, { uScene: scene, uBloom: bloom[0] });
  }

  // ---- drawing helpers --------------------------------------------------------

  private use(program: Program, textures: Record<string, Target>): void {
    const { gl } = this;
    gl.useProgram(program.handle);
    gl.bindVertexArray(this.emptyVao);
    Object.entries(textures).forEach(([name, { tex }], unit) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.uniform1i(program.uniforms[name], unit);
    });
  }

  /** Runs a program over every pixel of `destination`, or of the canvas when that is null. */
  private fullscreen(program: Program, destination: Target | null, textures: Record<string, Target> = {}): void {
    const { gl } = this;
    this.use(program, textures);
    gl.bindFramebuffer(gl.FRAMEBUFFER, destination?.fb ?? null);
    gl.viewport(0, 0, destination?.w ?? gl.canvas.width, destination?.h ?? gl.canvas.height);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  /** While `draw` runs, light adds to what is already there. */
  private adding(draw: () => void): void {
    const { gl } = this;
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    draw();
    gl.disable(gl.BLEND);
  }

  private freeTargets(): void {
    if (!this.targets) return;
    const { solid, solidDepth, picture, previousPicture, scene, bloom } = this.targets;
    this.gl.deleteRenderbuffer(solidDepth);
    for (const target of [solid, picture, previousPicture, scene, ...bloom]) deleteTarget(this.gl, target);
    this.targets = null;
  }
}

function createMeshes(gl: GL): Record<Group, DrawCopies> {
  return {
    closeStruts: createMesh(gl, strutMesh(36, true)),
    nearStruts: createMesh(gl, strutMesh(12, true)),
    middleStruts: createMesh(gl, strutMesh(7, false)),
    farStruts: createMesh(gl, plainStrutMesh(6)),
    closeBalls: createMesh(gl, ballMesh(64, true)),
    nearBalls: createMesh(gl, ballMesh(32, true)),
    middleBalls: createMesh(gl, ballMesh(16, false)),
    farBalls: createMesh(gl, plainBallMesh(8)),
    hubs: createMesh(gl, hubMesh()),
    stays: createMesh(gl, staysMesh()),
  };
}

/** Pillar radius, ball radius and how tightly the bright rims hug the edges, all slowly swelling and shrinking. */
function breathing(seconds: number): Vec3 {
  return [
    0.08 + 0.04 * Math.sin(seconds * 0.27 + 1),
    0.22 + 0.08 * Math.sin(seconds * 0.17 + 2),
    3 + 2 * Math.sin(seconds * 0.11),
  ];
}

/** Evenly scattered numbers from 0 to 1 that never clump. */
function halton(index: number, base: number): number {
  let result = 0;
  for (let i = index, share = 1 / base; i > 0; i = Math.floor(i / base), share /= base) result += (i % base) * share;
  return result;
}

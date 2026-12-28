import type { Shape, View } from './crystal';
import { Draw } from './draw';
import {
  FRAME_BLOCK_BINDING, createPair, createProgram, createTarget, deleteTarget, type Channels, type GL, type Pair,
  type Program, type Target,
} from './gl';
import { Liquid } from './liquid';
import bloomFrag from './shaders/bloom.frag.glsl?raw';
import copyFrag from './shaders/copy.frag.glsl?raw';
import crystalFrag from './shaders/crystal.frag.glsl?raw';
import dropletFrag from './shaders/droplet.frag.glsl?raw';
import dropletVert from './shaders/droplet.vert.glsl?raw';
import presentFrag from './shaders/present.frag.glsl?raw';
import resolveFrag from './shaders/resolve.frag.glsl?raw';
import rodFrag from './shaders/rod.frag.glsl?raw';
import rodVert from './shaders/rod.vert.glsl?raw';
import surfaceFrag from './shaders/surface.frag.glsl?raw';

const CRYSTAL_SHRINK = 2; // the costly formula runs for one pixel in four; its slopes fill in the rest
const JITTER_STEPS = 16; // frames before the sampling pattern repeats
const RODS = 26_000;
const DROPLETS = 44;
const BLOOM_LEVELS = 6;
const BLOOM_SPREAD = 0.75; // how much of each wider level reaches the one above
const BLOOM_THRESHOLD = 0.55;
const FRAME_BLOCK_FLOATS = 20;

/** Everything whose size depends on the window. Rebuilt as a unit. */
interface Targets {
  readonly crystal: Target;
  readonly surface: Target;
  readonly picture: Pair;
  readonly scene: Target;
  readonly bloom: readonly Target[];
}

export interface Moment {
  readonly seconds: number;
  readonly shape: Shape;
  readonly view: View;
}

export class Renderer {
  private readonly draw: Draw;
  private readonly liquid: Liquid;
  private readonly passes: Record<'crystal' | 'surface' | 'resolve' | 'copy' | 'rod' | 'droplet' | 'bloom' | 'present', Program>;
  private targets: Targets | null = null;
  private last: Moment | null = null; // null when there is no earlier picture to build on
  private frame = 0;

  constructor(private readonly gl: GL) {
    gl.bindBufferBase(gl.UNIFORM_BUFFER, FRAME_BLOCK_BINDING, gl.createBuffer());
    gl.bufferData(gl.UNIFORM_BUFFER, FRAME_BLOCK_FLOATS * Float32Array.BYTES_PER_ELEMENT, gl.DYNAMIC_DRAW);
    const draw = this.draw = new Draw(gl);
    this.liquid = new Liquid(draw);
    this.passes = {
      crystal: draw.pass(crystalFrag),
      surface: draw.pass(surfaceFrag),
      resolve: draw.pass(resolveFrag),
      copy: draw.pass(copyFrag),
      rod: createProgram(gl, rodVert, rodFrag),
      droplet: createProgram(gl, dropletVert, dropletFrag),
      bloom: draw.pass(bloomFrag),
      present: draw.pass(presentFrag),
    };
  }

  /** `sceneScale` is the share of display resolution given to the scene. */
  resize(width: number, height: number, sceneScale: number): void {
    const w = Math.max(1, Math.round(width * sceneScale));
    const h = Math.max(1, Math.round(height * sceneScale));
    if (this.targets?.scene.w === w && this.targets.scene.h === h) return;
    this.freeTargets();
    const target = (channels: Channels, shrink = 1): Target =>
      createTarget(this.gl, channels, Math.max(1, Math.ceil(w / shrink)), Math.max(1, Math.ceil(h / shrink)));
    this.targets = {
      crystal: target(4, CRYSTAL_SHRINK),
      surface: target(2),
      picture: createPair(() => target(2)),
      scene: target(2),
      bloom: Array.from({ length: BLOOM_LEVELS }, (_, i) => target(2, 2 ** (i + 1))),
    };
    this.last = null;
  }

  /** `detail` runs from 0 to 1 and thins out the molecules on slow machines. */
  render(moment: Moment, step: number, detail: number): void {
    if (!this.targets) return;
    this.writeFrameBlock(moment, this.targets);
    this.liquid.advance(step);
    this.drawCrystal(this.targets);
    this.drawFloating(this.targets, detail);
    this.drawBloom(this.targets);
    this.present(this.targets);
    this.last = moment;
    this.frame++;
  }

  /** The order here must match the Frame block in shaders/common.glsl. */
  private writeFrameBlock(moment: Moment, { scene, crystal }: Targets): void {
    const { seconds, shape, view } = moment;
    const lastView = (this.last ?? moment).view;
    const jitter = this.frame % JITTER_STEPS + 1;
    const scatter = (base: number): number => halton(jitter, base) - 0.5;
    this.gl.bufferSubData(this.gl.UNIFORM_BUFFER, 0, new Float32Array([
      shape.foldX, shape.foldY, shape.shrink, shape.startDepth,
      view.x, view.y, view.height, seconds,
      lastView.x, lastView.y, lastView.height, this.last ? 1 : 0,
      scene.w, scene.h, scatter(5) / scene.w, scatter(7) / scene.h,
      scatter(2) / crystal.w, scatter(3) / crystal.h, shape.toneOffset, shape.toneScale,
    ]));
  }

  // ---- passes ---------------------------------------------------------------

  private drawCrystal({ crystal, surface, picture }: Targets): void {
    const { draw, liquid: { molecules, fingerprint }, passes } = this;
    draw.fill(passes.crystal, crystal, {});
    draw.fill(passes.surface, surface, { uCrystal: crystal, uMolecules: molecules, uFingerprint: fingerprint });
    picture.advance((next, latest) => draw.fill(passes.resolve, next, { uSurface: surface, uHistory: latest }));
  }

  private drawFloating({ crystal, picture: { latest: picture }, scene }: Targets, detail: number): void {
    const { draw, liquid: { molecules }, passes } = this;
    draw.fill(passes.copy, scene, { uPicture: picture });
    draw.blended(() => {
      draw.sprites(passes.rod, Math.round(RODS * detail), { uCrystal: crystal, uMolecules: molecules });
      draw.sprites(passes.droplet, DROPLETS, { uPicture: picture });
    });
  }

  private drawBloom({ scene, bloom: levels }: Targets): void {
    const { draw, passes: { bloom } } = this;
    levels.forEach((level, i) => draw.fill(bloom, level, { uSource: i === 0 ? scene : levels[i - 1] },
      { uThreshold: i === 0 ? BLOOM_THRESHOLD : 0, uGain: 1, uAlpha: 1 }));
    draw.blended(() => {
      for (let i = levels.length - 1; i > 0; i--) {
        draw.fill(bloom, levels[i - 1], { uSource: levels[i] }, { uThreshold: 0, uGain: BLOOM_SPREAD, uAlpha: 0 });
      }
    });
  }

  private present({ scene, bloom }: Targets): void {
    this.draw.fill(this.passes.present, null, { uScene: scene, uBloom: bloom[0] }, { uPageHeight: window.innerHeight });
  }

  private freeTargets(): void {
    if (!this.targets) return;
    const { crystal, surface, picture, scene, bloom } = this.targets;
    for (const target of [crystal, surface, ...picture.both, scene, ...bloom]) deleteTarget(this.gl, target);
    this.targets = null;
  }
}

/** Evenly scattered numbers from 0 to 1. */
function halton(index: number, base: number): number {
  let result = 0;
  for (let f = 1 / base, i = index; i > 0; f /= base, i = Math.floor(i / base)) result += f * (i % base);
  return result;
}

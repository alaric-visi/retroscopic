import type { View } from './camera';
import { Draw } from './draw';
import {
  FRAME_BLOCK_BINDING, SLAB_LAYERS, createDoubleTarget, createGrain, createProgram, createTarget, createVolume,
  deleteDoubleTarget, deleteTarget, type DoubleTarget, type GL, type Picture, type Program, type Target, type Volume,
} from './gl';
import type { Arm, Pose } from './pose';
import bloomFrag from './shaders/bloom.frag.glsl?raw';
import copyFrag from './shaders/copy.frag.glsl?raw';
import fieldFrag from './shaders/field.frag.glsl?raw';
import floorLib from './shaders/floor.glsl?raw';
import glowFrag from './shaders/glow.frag.glsl?raw';
import lookupLib from './shaders/lookup.glsl?raw';
import marchFrag from './shaders/march.frag.glsl?raw';
import moteFrag from './shaders/mote.frag.glsl?raw';
import moteVert from './shaders/mote.vert.glsl?raw';
import presentFrag from './shaders/present.frag.glsl?raw';
import resolveFrag from './shaders/resolve.frag.glsl?raw';
import shapeLib from './shaders/shape.glsl?raw';
import slabLib from './shaders/slab.glsl?raw';
import surfaceLib from './shaders/surface.glsl?raw';
import type { Vec3 } from './vector';

const FIELD = { w: 112, h: 112, layers: 72 }; // the block of distances: across, deep, high
const GLOW = { w: 64, h: 64, layers: 40 };    // the block of light in the air
const FIELD_TURNS = 4; // frames taken to refresh each block; little changes from one frame to the next
const GLOW_TURNS = 4;
const GRAIN_SIZE = 32; // must match shaders/common.glsl
const MARCH_SHRINK = 2.4; // each frame draws this much smaller than the picture it builds up
const JITTER_STEPS = 16;  // frames before the sampling pattern repeats
const MOTES = 6000;
const BLOOM_LEVELS = 6;
const BLOOM_SPREAD = 0.75; // how much of each wider level reaches the one above
const BLOOM_THRESHOLD = 0.5;

/** All that one frame shows. */
export interface Moment {
  readonly seconds: number;
  readonly view: View;
  readonly pose: Pose;
  /** The place on the body under the pointer. */
  readonly finger: Vec3;
  /** Where the main light is. */
  readonly light: Vec3;
}

/** Everything whose size depends on the window. Rebuilt as a unit. */
interface Targets {
  readonly march: DoubleTarget;
  readonly scene: Target;
  readonly bloom: readonly Target[];
  picture: Target;
  previousPicture: Target;
}

/** The passes: distances → light in the air → march → blend over time → specks → bloom → present. */
export class Renderer {
  private readonly draw: Draw;
  private readonly grain: Picture;
  private readonly field: Volume;
  private readonly glow: Volume;
  private readonly passes: Record<'field' | 'glow' | 'march' | 'resolve' | 'copy' | 'motes' | 'bloom' | 'present', Program>;
  private targets: Targets | null = null;
  private lastView: View | null = null; // null when there is no earlier picture to build on
  private lastPose: Pose | null = null;
  private frame = 0;

  constructor(private readonly gl: GL) {
    gl.bindBufferBase(gl.UNIFORM_BUFFER, FRAME_BLOCK_BINDING, gl.createBuffer());
    const draw = this.draw = new Draw(gl);
    this.grain = createGrain(gl, GRAIN_SIZE);
    this.field = createVolume(gl, 1, FIELD.w, FIELD.h, FIELD.layers);
    this.glow = createVolume(gl, 2, GLOW.w, GLOW.h, GLOW.layers);
    this.passes = {
      field: draw.pass(shapeLib + slabLib + fieldFrag),
      glow: draw.pass(lookupLib + slabLib + glowFrag),
      march: draw.pass(shapeLib + lookupLib + floorLib + surfaceLib + marchFrag),
      resolve: draw.pass(resolveFrag),
      copy: draw.pass(copyFrag),
      motes: createProgram(gl, lookupLib + moteVert, moteFrag),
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
    const shrunk = (size: number, shrink: number): number => Math.max(1, Math.ceil(size / shrink));
    const target = (channels: 2 | 4, shrink: number): Target =>
      createTarget(this.gl, channels, shrunk(w, shrink), shrunk(h, shrink));
    this.targets = {
      march: createDoubleTarget(this.gl, shrunk(w, MARCH_SHRINK), shrunk(h, MARCH_SHRINK)),
      picture: target(4, 1),
      previousPicture: target(4, 1),
      scene: target(2, 1),
      bloom: Array.from({ length: BLOOM_LEVELS }, (_, i) => target(2, 2 ** (i + 1))),
    };
    this.lastView = null;
  }

  render(moment: Moment): void {
    if (!this.targets) return;
    this.writeFrameBlock(moment, this.targets);
    this.measureShape();
    this.drawPolyp(this.targets);
    this.drawAir(this.targets);
    this.drawBloom(this.targets);
    this.present(this.targets);
    this.lastView = moment.view;
    this.lastPose = moment.pose;
    this.frame++;
  }

  /** The order here must match the Frame block in shaders/common.glsl. */
  private writeFrameBlock({ seconds, view, pose, finger, light }: Moment, { scene, march }: Targets): void {
    const last = this.lastView ?? view;
    const lastPose = this.lastPose ?? pose;
    const jitter = this.frame % JITTER_STEPS + 1;
    this.gl.bufferData(this.gl.UNIFORM_BUFFER, new Float32Array([
      ...columns(view.axes),
      ...columns(last.axes),
      ...view.eye, seconds,
      ...last.eye, this.frame % 256,
      scene.w, scene.h, (halton(jitter, 2) - 0.5) / march.w, (halton(jitter, 3) - 0.5) / march.h,
      view.field, this.lastView ? 1 : 0, pose.ooze, lastPose.ooze,
      ...light, pose.lumps,
      ...finger, pose.rim,
      ...pose.bubbles.flatMap(({ place, size }) => [...place, size]),
      ...armNumbers(pose.arms),
      ...armNumbers(lastPose.arms),
      pose.clear, 0, 0, 0, // a block is filled up to a whole vec4
    ]), this.gl.DYNAMIC_DRAW);
  }

  // ---- passes ---------------------------------------------------------------

  /** Fills the two blocks: how far everything is from the sculpture, then where light reaches. */
  private measureShape(): void {
    const { passes, field, glow } = this;
    this.refresh(field, FIELD_TURNS, passes.field, {});
    this.refresh(glow, GLOW_TURNS, passes.glow, { uField: field });
  }

  /** Redraws every so many slabs of a block, or all of them the first time. */
  private refresh({ slabs }: Volume, turns: number, program: Program, textures: Record<string, Picture>): void {
    slabs.forEach((slab, i) => {
      if (this.frame > 0 && (i + this.frame) % turns !== 0) return;
      this.draw.fill(program, slab, textures, { uFirstLayer: i * SLAB_LAYERS, uLayers: slabs.length * SLAB_LAYERS });
    });
  }

  private drawPolyp(targets: Targets): void {
    const { draw, passes, field, glow, grain } = this;
    draw.fill(passes.march, targets.march, { uField: field, uGlow: glow, uGrain: grain });
    [targets.picture, targets.previousPicture] = [targets.previousPicture, targets.picture];
    draw.fill(passes.resolve, targets.picture, { uMarch: targets.march.first, uMoved: targets.march.second, uHistory: targets.previousPicture });
  }

  private drawAir({ picture, scene }: Targets): void {
    const { draw, passes, glow } = this;
    draw.fill(passes.copy, scene, { uPicture: picture });
    draw.adding(() => draw.points(passes.motes, MOTES, { uPicture: picture, uGlow: glow }));
  }

  private drawBloom({ scene, bloom: levels }: Targets): void {
    const { draw, passes: { bloom } } = this;
    levels.forEach((level, i) => draw.fill(bloom, level, { uSource: i === 0 ? scene : levels[i - 1] },
      { uThreshold: i === 0 ? BLOOM_THRESHOLD : 0, uGain: 1 }));
    draw.adding(() => {
      for (let i = levels.length - 1; i > 0; i--) {
        draw.fill(bloom, levels[i - 1], { uSource: levels[i] }, { uThreshold: 0, uGain: BLOOM_SPREAD });
      }
    });
  }

  private present({ scene, bloom }: Targets): void {
    this.draw.fill(this.passes.present, null, { uScene: scene, uBloom: bloom[0] },
      { uPageWidth: window.innerWidth, uPageHeight: window.innerHeight });
  }

  private freeTargets(): void {
    if (!this.targets) return;
    const { march, picture, previousPicture, scene, bloom } = this.targets;
    deleteDoubleTarget(this.gl, march);
    for (const target of [picture, previousPicture, scene, ...bloom]) deleteTarget(this.gl, target);
    this.targets = null;
  }
}

/** The way the Frame block in shaders/common.glsl holds tentacles, and a mat3. */
function armNumbers(arms: readonly Arm[]): number[] {
  return arms.flatMap(({ length, lean, bend, phase }) => [length, lean, bend, phase]);
}

function columns(axes: View['axes']): number[] {
  return axes.flatMap(axis => [...axis, 0]);
}

/** Evenly scattered numbers from 0 to 1 that never clump. */
function halton(index: number, base: number): number {
  let result = 0;
  for (let i = index, share = 1 / base; i > 0; i = Math.floor(i / base), share /= base) result += (i % base) * share;
  return result;
}

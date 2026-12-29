import { driftingCamera, floorPoint, mapArea, type Camera, type MapArea } from './camera';
import { Draw } from './draw';
import type { Finger } from './finger';
import { Froth } from './froth';
import {
  FRAME_BLOCK_BINDING, Pair, createTarget, deleteTargets, soften, type GL, type Program, type Size, type Target,
} from './gl';
import { Mould } from './mould';
import bloomFrag from './shaders/bloom.frag.glsl?raw';
import foldsFrag from './shaders/folds.frag.glsl?raw';
import lightLib from './shaders/light.glsl?raw';
import noiseLib from './shaders/noise.glsl?raw';
import presentFrag from './shaders/present.frag.glsl?raw';
import reliefFrag from './shaders/relief.frag.glsl?raw';
import skinFrag from './shaders/skin.frag.glsl?raw';
import slimeFrag from './shaders/slime.frag.glsl?raw';
import thicknessFrag from './shaders/thickness.frag.glsl?raw';
import warpFrag from './shaders/warp.frag.glsl?raw';

const MAP_POINTS = 800_000;
const WARP_SHRINK = 3; // the costly three quarters of the formula runs for one map point in nine
const SKIN_SHRINK = 4;
const BLOOM_LEVELS = 6;
const BLOOM_SPREAD = 0.75; // how much of each wider level reaches the one above
const FRAME_BLOCK_FLOATS = 24;

const FLOW_PACE = 0.15; // as in the original
const FLOW_TURNS_AFTER = 1800; // seconds. The flow then runs backwards for as long, which keeps the numbers small

const TICKS_PER_SECOND = 60; // the simulations run at the same pace on every screen
const MOST_TICKS_OWED = 1.9; // so at most one a frame: catching up would make slow frames slower still
const TICKS_BEFORE_REPEAT = 4096; // keeps the numbers that chance is worked out from small
const WARM_UP_TICKS = 90; // so that the first picture already has veins

export interface Moment {
  readonly seconds: number;
  readonly step: number;
  readonly finger: Finger;
}

/** Everything drawn from above, on the map. */
interface MapTargets {
  readonly warp: Target;
  readonly folds: Target;
  readonly skin: Pair;
  readonly thickness: Target;
  readonly halfway: Target;
  readonly relief: Target;
}

/** Everything drawn as the eye sees it. */
interface ViewTargets {
  readonly scene: Target;
  readonly bloom: readonly Target[];
}

type Pass = 'warp' | 'folds' | 'skin' | 'thickness' | 'relief' | 'slime' | 'bloom' | 'present';

export class Renderer {
  private readonly draw: Draw;
  private readonly mould: Mould;
  private readonly froth: Froth;
  private readonly passes: Record<Pass, Program>;
  private map: MapTargets | null = null;
  private view: ViewTargets | null = null;
  private area: MapArea = mapArea(1);
  private aspect = 1;
  private detail = 1;
  private tick = 0;
  private owed = 0; // simulation steps still to take, as a fraction

  constructor(private readonly gl: GL) {
    gl.bindBufferBase(gl.UNIFORM_BUFFER, FRAME_BLOCK_BINDING, gl.createBuffer());
    gl.bufferData(gl.UNIFORM_BUFFER, FRAME_BLOCK_FLOATS * Float32Array.BYTES_PER_ELEMENT, gl.DYNAMIC_DRAW);
    const draw = this.draw = new Draw(gl);
    this.mould = new Mould(draw);
    this.froth = new Froth(draw);
    this.passes = {
      warp: draw.pass(noiseLib + warpFrag),
      folds: draw.pass(noiseLib + foldsFrag),
      skin: draw.pass(skinFrag),
      thickness: draw.pass(thicknessFrag),
      relief: draw.pass(reliefFrag),
      slime: draw.pass(lightLib + slimeFrag),
      bloom: draw.pass(bloomFrag),
      present: draw.pass(presentFrag),
    };
  }

  /** `sceneScale` is the share of display resolution given to the scene, and `detail` that given to the map. */
  resize(width: number, height: number, sceneScale: number, detail: number): void {
    const scene = { w: Math.max(1, Math.round(width * sceneScale)), h: Math.max(1, Math.round(height * sceneScale)) };
    if (this.view?.scene.w !== scene.w || this.view.scene.h !== scene.h) this.rebuildView(scene);
    const aspect = width / height;
    if (!this.map || this.aspect !== aspect || this.detail !== detail) this.rebuildMap(aspect, detail);
  }

  render({ seconds, step, finger }: Moment): void {
    const { map, view } = this;
    if (!map || !view) return;
    const camera = driftingCamera(seconds, this.aspect);
    this.writeFrameBlock(camera, seconds, finger, view.scene);
    this.drawFolds(map);
    this.simulate(map, step);
    this.drawRelief(map);
    this.drawScene(map, view);
    this.drawBloom(view);
    this.draw.fill(this.passes.present, null, { uScene: view.scene, uBloom: view.bloom[0] });
  }

  /** The order here must match the Frame block in shaders/common.glsl. */
  private writeFrameBlock(camera: Camera, seconds: number, finger: Finger, scene: Size): void {
    const { eye, forward, right, up } = camera;
    const { x, y, width, height } = this.area;
    const pixelAtOneUnit = 2 * Math.hypot(...up) / scene.h;
    this.gl.bufferSubData(this.gl.UNIFORM_BUFFER, 0, new Float32Array([
      ...eye, seconds,
      ...forward, flowAt(seconds),
      ...right, pixelAtOneUnit,
      ...up, 0,
      x, y, width, height,
      ...floorPoint(camera, finger.across, finger.upward), finger.depth, 0,
    ]));
  }

  // ---- on the map ---------------------------------------------------------------

  private drawFolds({ warp, folds }: MapTargets): void {
    this.draw.fill(this.passes.warp, warp, {});
    this.draw.fill(this.passes.folds, folds, { uWarp: warp });
    soften(this.gl, folds);
  }

  private simulate({ folds, skin, relief }: MapTargets, step: number): void {
    this.owed = this.tick === 0 ? WARM_UP_TICKS : Math.min(this.owed + step * TICKS_PER_SECOND, MOST_TICKS_OWED);
    for (; this.owed >= 0.999; this.owed--) {
      const tick = this.tick === 0 ? 0 : 1 + this.tick % TICKS_BEFORE_REPEAT; // 0 only ever means the first
      this.mould.advance(tick, folds, this.detail);
      this.froth.advance(tick, relief);
      skin.advance((next, latest) => {
        this.draw.fill(this.passes.skin, next, { uSkin: latest });
        this.froth.drawPops();
      });
      this.tick++;
    }
    this.mould.soften();
  }

  private drawRelief({ folds, skin, thickness, halfway, relief }: MapTargets): void {
    const { draw, passes } = this;
    draw.fill(passes.thickness, thickness, { uFolds: folds, uTrail: this.mould.trail, uSkin: skin.latest });
    this.froth.drawMenisci();
    draw.fill(passes.relief, halfway, { uSource: thickness }, { uUpwards: 0 });
    draw.fill(passes.relief, relief, { uSource: halfway }, { uUpwards: 1 });
    soften(this.gl, relief);
  }

  // ---- as the eye sees it ---------------------------------------------------------

  private drawScene({ relief, folds }: MapTargets, { scene }: ViewTargets): void {
    this.draw.fill(this.passes.slime, scene, { uRelief: relief, uFolds: folds, uTrail: this.mould.trail });
    this.froth.drawFilms(relief);
  }

  private drawBloom({ scene, bloom: levels }: ViewTargets): void {
    const blur = (source: Target, destination: Target, extract: number, gain: number): void =>
      this.draw.fill(this.passes.bloom, destination, { uSource: source }, { uExtract: extract, uGain: gain });
    levels.forEach((level, i) => blur(i === 0 ? scene : levels[i - 1], level, i === 0 ? 1 : 0, 1));
    this.draw.blended(() => {
      for (let i = levels.length - 1; i > 0; i--) blur(levels[i], levels[i - 1], 0, BLOOM_SPREAD);
    });
  }

  // ---- sizes ----------------------------------------------------------------------

  private rebuildView(size: Size): void {
    const { gl } = this;
    if (this.view) deleteTargets(gl, this.view.scene, ...this.view.bloom);
    this.view = {
      scene: createTarget(gl, 'RGBA16F', size),
      bloom: Array.from({ length: BLOOM_LEVELS }, (_, i) => createTarget(gl, 'RGBA16F', shrunk(size, 2 ** (i + 1)))),
    };
  }

  private rebuildMap(aspect: number, detail: number): void {
    const { gl } = this;
    if (this.map) {
      const { warp, folds, skin, thickness, halfway, relief } = this.map;
      deleteTargets(gl, warp, folds, ...skin.both, thickness, halfway, relief);
    }
    this.aspect = aspect;
    this.detail = detail;
    this.area = mapArea(aspect);
    const pointsPerUnit = Math.sqrt(MAP_POINTS * detail / (this.area.width * this.area.height));
    const size = { w: Math.round(this.area.width * pointsPerUnit), h: Math.round(this.area.height * pointsPerUnit) };
    this.map = {
      warp: createTarget(gl, 'RGBA16F', shrunk(size, WARP_SHRINK)),
      folds: createTarget(gl, 'RGBA16F', size, true),
      skin: new Pair(() => createTarget(gl, 'RG16F', shrunk(size, SKIN_SHRINK))),
      thickness: createTarget(gl, 'R16F', size),
      halfway: createTarget(gl, 'RG32F', size),
      relief: createTarget(gl, 'RGBA16F', size, true),
    };
    this.mould.resize(size);
  }
}

const shrunk = ({ w, h }: Size, by: number): Size => ({ w: Math.max(1, Math.ceil(w / by)), h: Math.max(1, Math.ceil(h / by)) });

function flowAt(seconds: number): number {
  const round = seconds % (2 * FLOW_TURNS_AFTER);
  return FLOW_PACE * Math.min(round, 2 * FLOW_TURNS_AFTER - round);
}

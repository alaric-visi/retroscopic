import { Casting } from './casting';
import { Draw } from './draw';
import { buildModels } from './firefly';
import {
  FRAME_BLOCK_BINDING, Pair, SmoothCanvas, createProgram, createTarget, deleteTargets, type GL, type Program, type Size, type Target,
} from './gl';
import { Mesh } from './mesh';
import { screenMatrix, type View } from './orbit';
import afterglowFrag from './shaders/afterglow.frag.glsl?raw';
import airLib from './shaders/air.glsl?raw';
import backdropFrag from './shaders/backdrop.frag.glsl?raw';
import bloomFrag from './shaders/bloom.frag.glsl?raw';
import fireflyFrag from './shaders/firefly.frag.glsl?raw';
import fireflyVert from './shaders/firefly.vert.glsl?raw';
import haloFrag from './shaders/halo.frag.glsl?raw';
import haloVert from './shaders/halo.vert.glsl?raw';
import hazeFrag from './shaders/haze.frag.glsl?raw';
import lightLib from './shaders/light.glsl?raw';
import poseFrag from './shaders/pose.frag.glsl?raw';
import presentFrag from './shaders/present.frag.glsl?raw';
import speckFrag from './shaders/speck.frag.glsl?raw';
import surfaceLib from './shaders/surface.glsl?raw';
import wingFrag from './shaders/wing.frag.glsl?raw';
import { COUNTS, FIREFLIES } from './shared';
import { Swarm } from './swarm';
import type { Vec3 } from './vector';
import { paintWing } from './wing';

const HAZE_SHRINK = 6;
const BLOOM_LEVELS = 6;
const BLOOM_SPREAD = 0.8; // how much of each wider level reaches the one above
const AFTERGLOW_SECONDS = 0.16;
const FRAME_BLOCK_FLOATS = 52;

const STEPS_PER_SECOND = 60; // the swarm flies at the same pace on every screen
const MOST_STEPS_OWED = 2.9; // so at most two a frame: catching up would make slow frames slower still

export interface Alarm {
  readonly place: Vec3;
  readonly age: number; // seconds
}

export interface Moment {
  readonly seconds: number;
  readonly elapsed: number;
  readonly view: View;
  readonly alarms: readonly Alarm[];
  readonly shades: readonly [number, number];
}

/** Everything whose size follows the window. */
interface Canvases {
  readonly smooth: SmoothCanvas;
  readonly scene: Target;
  readonly haze: Target;
  readonly bright: Target;
  readonly bloom: readonly Target[];
  readonly afterglow: Pair;
}

type Pass = 'pose' | 'haze' | 'backdrop' | 'closeUp' | 'plain' | 'speck' | 'wing' | 'halo' | 'bloom' | 'afterglow' | 'present';

export class Renderer {
  private readonly draw: Draw;
  private readonly swarm: Swarm;
  private readonly casting: Casting;
  private readonly poses: Target;
  private readonly meshes: readonly Mesh[];
  private readonly wing: WebGLTexture;
  private readonly passes: Readonly<Record<Pass, Program>>;
  private canvases: Canvases | null = null;
  private owed = 1; // steps of the swarm still to take, as a fraction

  constructor(private readonly gl: GL) {
    gl.bindBufferBase(gl.UNIFORM_BUFFER, FRAME_BLOCK_BINDING, gl.createBuffer());
    gl.bufferData(gl.UNIFORM_BUFFER, FRAME_BLOCK_FLOATS * Float32Array.BYTES_PER_ELEMENT, gl.DYNAMIC_DRAW);
    const draw = this.draw = new Draw(gl);
    this.swarm = new Swarm(draw);
    this.casting = new Casting(gl, this.swarm.startingPlaces);
    this.poses = createTarget(gl, ['RGBA32F', 'RGBA16F', 'RGBA16F', 'RGBA16F'], { w: COUNTS.SIDE, h: COUNTS.SIDE });
    this.meshes = buildModels().map((model, i) => new Mesh(gl, model, this.casting.roles[i].who.byteLength));
    this.wing = paintWing(gl);
    const looks = lightLib + surfaceLib;
    this.passes = {
      pose: draw.pass(airLib + poseFrag),
      haze: draw.pass(airLib + hazeFrag),
      backdrop: draw.pass(backdropFrag),
      closeUp: createProgram(gl, fireflyVert, `#define FINE\n${looks}${fireflyFrag}`),
      plain: createProgram(gl, fireflyVert, looks + fireflyFrag),
      wing: createProgram(gl, fireflyVert, looks + wingFrag),
      speck: createProgram(gl, `#define SPECK\n${looks}${fireflyVert}`, speckFrag),
      halo: createProgram(gl, haloVert, haloFrag),
      bloom: draw.pass(bloomFrag),
      afterglow: draw.pass(afterglowFrag),
      present: draw.pass(presentFrag),
    };
  }

  /** `sceneScale` is the share of display resolution given to the scene. */
  resize(width: number, height: number, sceneScale: number): void {
    const size = { w: Math.max(1, Math.round(width * sceneScale)), h: Math.max(1, Math.round(height * sceneScale)) };
    const now = this.canvases?.scene;
    if (now?.w === size.w && now.h === size.h) return;
    if (this.canvases) deleteCanvases(this.gl, this.canvases);
    this.canvases = createCanvases(this.gl, size);
  }

  /** `detail` is the share of the better models to allow, and `dot` how many display pixels make one page pixel. */
  render(moment: Moment, detail: number, dot: number): void {
    const { canvases, swarm, casting } = this;
    if (!canvases) return;
    this.owed = Math.min(this.owed + moment.elapsed * STEPS_PER_SECOND, MOST_STEPS_OWED);
    const steps = Math.floor(this.owed);
    this.owed -= steps;
    const pixels = canvases.scene.h / 2 / Math.hypot(...moment.view.up);
    this.writeFrameBlock(moment, pixels);

    for (let i = 0; i < steps; i++) swarm.step();
    casting.follow(swarm.latest);
    casting.choose(moment.view, pixels, detail);
    this.draw.fill(this.passes.pose, this.poses, swarm.images);
    this.drawScene(canvases);
    this.drawLight(canvases, moment.elapsed);
    this.draw.fill(this.passes.present, null, {
      uScene: canvases.scene.images[0], uBloom: canvases.bloom[0].images[0], uAfterglow: canvases.afterglow.latest.images[0],
    }, { uDot: dot });
  }

  /** The order here must match the Frame block in shaders/common.glsl. */
  private writeFrameBlock({ view, seconds, alarms, shades }: Moment, pixels: number): void {
    const { eye, forward, right, up } = view;
    this.gl.bufferSubData(this.gl.UNIFORM_BUFFER, 0, new Float32Array([
      ...screenMatrix(view),
      ...eye, seconds,
      ...forward, pixels,
      ...right, this.owed,
      ...up, 0,
      ...Array.from({ length: COUNTS.ALARMS }, (_, i) => alarms[i] ? [...alarms[i].place, alarms[i].age] : [0, 0, 0, -1]).flat(),
      ...shades, 0, 0,
    ]));
  }

  private drawScene({ smooth, scene, haze }: Canvases): void {
    const { gl, draw, passes, meshes, casting: { roles } } = this;
    const [uPlace, uTurn, uLight, uAir] = this.poses.images;
    const looks = { uPlace, uTurn, uLight, uAir, uWing: this.wing };
    const solids = [passes.closeUp, passes.plain, passes.speck];
    const wings = [passes.wing, passes.speck, passes.speck];
    draw.fill(passes.haze, haze, { uGlow: this.swarm.images.uGlow });
    meshes.forEach((mesh, i) => mesh.cast(roles[i]));

    smooth.begin();
    draw.cover(passes.backdrop, { uHaze: haze.images[0] });
    gl.enable(gl.DEPTH_TEST);
    meshes.forEach((mesh, i) => {
      draw.use(solids[i], looks, {}, mesh.vertices);
      mesh.drawSolids();
    });
    gl.depthMask(false); // what is see-through hides nothing
    draw.blended(() => {
      meshes.forEach((mesh, i) => {
        draw.use(wings[i], looks, {}, mesh.vertices);
        mesh.drawWings();
      });
      draw.points(passes.halo, FIREFLIES, 1, looks);
    });
    gl.depthMask(true);
    gl.disable(gl.DEPTH_TEST);
    smooth.resolve(scene);
  }

  private drawLight({ scene, bright, bloom: levels, afterglow }: Canvases, elapsed: number): void {
    const { draw, passes } = this;
    const blur = (source: Target, destination: Target, extract: number, gain: number): void =>
      draw.fill(passes.bloom, destination, { uSource: source.images[0] }, { uExtract: extract, uGain: gain });
    blur(scene, bright, 1, 1);
    afterglow.advance((next, latest) =>
      draw.fill(passes.afterglow, next, { uBright: bright.images[0], uAfterglow: latest.images[0] },
        { uFade: Math.exp(-elapsed / AFTERGLOW_SECONDS) }));
    levels.forEach((level, i) => blur(i === 0 ? bright : levels[i - 1], level, 0, 1));
    draw.blended(() => {
      for (let i = levels.length - 1; i > 0; i--) blur(levels[i], levels[i - 1], 0, BLOOM_SPREAD);
    });
  }
}

const shrunk = ({ w, h }: Size, by: number): Size => ({ w: Math.max(1, Math.ceil(w / by)), h: Math.max(1, Math.ceil(h / by)) });

function createCanvases(gl: GL, size: Size): Canvases {
  const image = (shrink: number): Target => createTarget(gl, ['RG16F'], shrunk(size, shrink));
  return {
    smooth: new SmoothCanvas(gl, size),
    scene: image(1),
    haze: image(HAZE_SHRINK),
    bright: image(2),
    bloom: Array.from({ length: BLOOM_LEVELS }, (_, i) => image(2 ** (i + 2))),
    afterglow: new Pair(() => image(2)),
  };
}

function deleteCanvases(gl: GL, { smooth, scene, haze, bright, bloom, afterglow }: Canvases): void {
  smooth.delete();
  deleteTargets(gl, scene, haze, bright, ...bloom, afterglow.latest, afterglow.previous);
}

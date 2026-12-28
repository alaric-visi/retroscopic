import bloomFrag from './shaders/bloom.frag.glsl?raw';
import copyFrag from './shaders/copy.frag.glsl?raw';
import fullscreenVert from './shaders/fullscreen.vert.glsl?raw';
import guideFrag from './shaders/guide.frag.glsl?raw';
import islandFrag from './shaders/island.frag.glsl?raw';
import islandVert from './shaders/island.vert.glsl?raw';
import marchFrag from './shaders/march.frag.glsl?raw';
import presentFrag from './shaders/present.frag.glsl?raw';
import resolveFrag from './shaders/resolve.frag.glsl?raw';
import seedFrag from './shaders/seed.frag.glsl?raw';
import seededStarVert from './shaders/seeded-star.vert.glsl?raw';
import skyStarVert from './shaders/sky-star.vert.glsl?raw';
import starFrag from './shaders/star.frag.glsl?raw';
import starLib from './shaders/star.glsl?raw';

import type { Orientation } from './camera';
import {
  FRAME_BLOCK_BINDING, createProgram, createTarget, createVolume, deleteTarget, type GL, type Program, type Target,
  type Texture,
} from './gl';

const SEED_GRID = 256; // squared, this is the number of stars inside the gas
const GUIDE_SIZE = 128; // blocks along each side of the map that steers the rays
const SKY_STARS = 14_000;
const ISLAND_GALAXIES = 260;
const MARCH_SHRINK = 2; // the gas is worked out at a half of the scene's width and height
const JITTER_STEPS = 16; // frames before the sampling pattern repeats
const BLOOM_LEVELS = 6;
const BLOOM_SPREAD = 0.8; // how much of each wider level reaches the one above
const BLOOM_THRESHOLD = 0.25;
const FADE_DELAY = 0.5; // seconds
const FADE_SPEED = 0.3; // per second
const FRAME_BLOCK_FLOATS = 32;

/** The program that draws the galaxy, and what was worked out from it once. */
interface Galaxy {
  readonly march: Program;
  readonly guide: Texture;
  readonly seeds: Target;
}

/** Everything whose size depends on the window. Rebuilt as a unit. */
interface Targets {
  readonly march: Target;
  readonly scene: Target;
  readonly bloom: readonly Target[];
  gas: Target;
  previousGas: Target;
}

interface Points {
  readonly program: Program;
  readonly count: number;
}

export class Renderer {
  private readonly passes: Record<'resolve' | 'copy' | 'bloom' | 'present', Program>;
  private readonly points: readonly Points[];
  private galaxy: Galaxy;
  private targets: Targets | null = null;
  private lastView: Orientation | null = null;
  private frame = 0;

  constructor(private readonly gl: GL, galaxySrc: string) {
    gl.bindBufferBase(gl.UNIFORM_BUFFER, FRAME_BLOCK_BINDING, gl.createBuffer());
    gl.bufferData(gl.UNIFORM_BUFFER, FRAME_BLOCK_FLOATS * Float32Array.BYTES_PER_ELEMENT, gl.DYNAMIC_DRAW);
    gl.bindVertexArray(gl.createVertexArray()); // every shape is made up in the shaders, so one empty one will do

    const pass = (fragmentSrc: string): Program => createProgram(gl, fullscreenVert, fragmentSrc);
    this.passes = {
      resolve: pass(resolveFrag),
      copy: pass(copyFrag),
      bloom: pass(bloomFrag),
      present: pass(presentFrag),
    };
    this.points = [
      { program: createProgram(gl, starLib + islandVert, islandFrag), count: ISLAND_GALAXIES },
      { program: createProgram(gl, starLib + skyStarVert, starFrag), count: SKY_STARS },
      { program: createProgram(gl, starLib + seededStarVert, starFrag), count: SEED_GRID * SEED_GRID },
    ];
    this.galaxy = this.createGalaxy(galaxySrc);
  }

  /** Swaps in an edited galaxy. If it does not compile this throws, and the current one carries on. */
  setGalaxy(source: string): void {
    const next = this.createGalaxy(source);
    this.gl.deleteProgram(this.galaxy.march.handle);
    this.gl.deleteTexture(this.galaxy.guide.tex);
    deleteTarget(this.gl, this.galaxy.seeds);
    this.galaxy = next;
  }

  /** `sceneScale` is the share of display resolution given to the scene. */
  resize(width: number, height: number, sceneScale: number): void {
    const w = Math.max(1, Math.round(width * sceneScale));
    const h = Math.max(1, Math.round(height * sceneScale));
    if (this.targets?.scene.w === w && this.targets.scene.h === h) return;
    this.freeTargets();
    const target = (channels: 2 | 4, shrink: number): Target =>
      createTarget(this.gl, channels, Math.max(1, Math.ceil(w / shrink)), Math.max(1, Math.ceil(h / shrink)));
    this.targets = {
      march: target(4, MARCH_SHRINK),
      gas: target(4, 1),
      previousGas: target(4, 1),
      scene: target(2, 1),
      bloom: Array.from({ length: BLOOM_LEVELS }, (_, i) => target(2, 2 ** (i + 1))),
    };
  }

  render(seconds: number, view: Orientation): void {
    if (!this.targets) return;
    this.writeFrameBlock(seconds, view, this.targets);
    this.drawGas(this.targets);
    this.drawStars(this.targets);
    this.drawBloom(this.targets);
    this.present(this.targets);
    this.lastView = view;
    this.frame++;
  }

  /** The order here must match the Frame block in shaders/common.glsl. */
  private writeFrameBlock(seconds: number, view: Orientation, { scene, march }: Targets): void {
    const step = this.frame % JITTER_STEPS + 1;
    const columns = (orientation: Orientation): number[] => orientation.flatMap(column => [...column, 0]);
    this.gl.bufferSubData(this.gl.UNIFORM_BUFFER, 0, new Float32Array([
      ...columns(view),
      ...columns(this.lastView ?? view),
      scene.w, scene.h, (halton(step, 2) - 0.5) / march.w, (halton(step, 3) - 0.5) / march.h,
      seconds, this.frame % 256, Math.min(Math.max((seconds - FADE_DELAY) * FADE_SPEED, 0), 1), 0,
    ]));
  }

  // ---- passes ---------------------------------------------------------------

  private drawGas(targets: Targets): void {
    [targets.gas, targets.previousGas] = [targets.previousGas, targets.gas];
    this.fullscreen(this.galaxy.march, targets.march, { uGuide: this.galaxy.guide });
    this.fullscreen(this.passes.resolve, targets.gas, { uMarch: targets.march, uHistory: targets.previousGas });
  }

  private drawStars({ gas, scene }: Targets): void {
    const { gl } = this;
    this.fullscreen(this.passes.copy, scene, { uGas: gas });
    this.adding(() => {
      for (const { program, count } of this.points) {
        this.use(program, { uGas: gas, uSeeds: this.galaxy.seeds });
        gl.drawArrays(gl.POINTS, 0, count);
      }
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

  private use(program: Program, textures: Record<string, Texture>): void {
    const { gl } = this;
    gl.useProgram(program.handle);
    Object.entries(textures).forEach(([name, { tex, shape }], unit) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(shape, tex);
      gl.uniform1i(program.uniforms[name] ?? null, unit);
    });
  }

  /** Runs a program over every pixel of `destination`, or of the canvas when that is null. */
  private fullscreen(program: Program, destination: Target | null, textures: Record<string, Texture> = {}): void {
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

  // ---- building and freeing -----------------------------------------------------

  private createGalaxy(source: string): Galaxy {
    const { gl } = this;
    const program = (mainSrc: string): Program => createProgram(gl, fullscreenVert, `${source}\n${mainSrc}`);
    const [march, mapper, seeder] = [marchFrag, guideFrag, seedFrag].map(program);

    gl.useProgram(mapper.handle);
    gl.uniform1f(mapper.uniforms.uBlock, 1.5 / GUIDE_SIZE);
    const guide = createVolume(gl, GUIDE_SIZE, depth => {
      gl.uniform1f(mapper.uniforms.uLayer, depth);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    });
    const seeds = createTarget(gl, 4, SEED_GRID, SEED_GRID);
    this.fullscreen(seeder, seeds);
    for (const { handle } of [mapper, seeder]) gl.deleteProgram(handle);
    return { march, guide, seeds };
  }

  private freeTargets(): void {
    if (!this.targets) return;
    const { march, gas, previousGas, scene, bloom } = this.targets;
    for (const target of [march, gas, previousGas, scene, ...bloom]) deleteTarget(this.gl, target);
    this.targets = null;
  }
}

/** Evenly scattered numbers from 0 to 1 that never clump. */
function halton(index: number, base: number): number {
  let result = 0;
  for (let i = index, share = 1 / base; i > 0; i = Math.floor(i / base), share /= base) result += (i % base) * share;
  return result;
}

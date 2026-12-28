import { bakeBillows } from './billows';
import type { Camera } from './camera';
import { Draw } from './draw';
import {
  FRAME_BLOCK_BINDING, createMultisampled, createProgram, createTarget, deleteMultisampled, deleteTarget,
  type GL, type Multisampled, type Picture, type Program, type Target,
} from './gl';
import bloomFrag from './shaders/bloom.frag.glsl?raw';
import heavensFrag from './shaders/heavens.frag.glsl?raw';
import presentFrag from './shaders/present.frag.glsl?raw';
import seaFrag from './shaders/sea.frag.glsl?raw';
import seaVert from './shaders/sea.vert.glsl?raw';
import skyFrag from './shaders/sky.frag.glsl?raw';
import skyVert from './shaders/sky.vert.glsl?raw';
import spindriftFrag from './shaders/spindrift.frag.glsl?raw';
import spindriftVert from './shaders/spindrift.vert.glsl?raw';
import swell from './shaders/swell.glsl?raw';
import { Waves } from './waves';

const FOCAL_LENGTH = 1 / Math.tan((55 / 2) * Math.PI / 180); // in half screen heights, for a 55° view
const SAMPLES = 4;
const HEAVENS = { w: 3072, h: 768 }; // the width must match shaders/sea.frag.glsl
const HEAVENS_SLICES = 64; // the clouds drift so slowly that about once a second is plenty
const SEA_ROWS = 340; // finer than this costs time and makes no visible difference
const SEA_COLUMNS = 200;
const SPINDRIFT = 12_000;
const BLOOM_LEVELS = 6;
const BLOOM_SPREAD = 0.72; // how much of each wider level reaches the one above
const BLOOM_THRESHOLD = 0.8;
const FRAME_BLOCK_FLOATS = 20;

/** Everything whose size depends on the window. Rebuilt as a unit. */
interface Targets {
  readonly canvas: Multisampled;
  readonly scene: Target;
  readonly bloom: readonly Target[];
}

/** The passes: waves → heavens → sea, sky and spindrift → bloom → present. */
export class Renderer {
  private readonly draw: Draw;
  private readonly waves: Waves;
  private readonly billows: Picture;
  private readonly heavens: Target;
  private readonly passes: Record<'heavens' | 'sea' | 'sky' | 'spindrift' | 'bloom' | 'present', Program>;
  private targets: Targets | null = null;
  private frame = 0;

  constructor(private readonly gl: GL) {
    gl.bindBufferBase(gl.UNIFORM_BUFFER, FRAME_BLOCK_BINDING, gl.createBuffer());
    gl.bufferData(gl.UNIFORM_BUFFER, FRAME_BLOCK_FLOATS * Float32Array.BYTES_PER_ELEMENT, gl.DYNAMIC_DRAW);
    const draw = this.draw = new Draw(gl);
    this.waves = new Waves(draw);
    this.billows = bakeBillows(draw);
    this.heavens = createTarget(gl, { channels: 2, ...HEAVENS, wrap: gl.REPEAT, wrapUp: gl.CLAMP_TO_EDGE, mipmaps: true });
    this.passes = {
      heavens: draw.pass(heavensFrag),
      sea: createProgram(gl, swell + seaVert, swell + seaFrag),
      sky: createProgram(gl, skyVert, skyFrag),
      spindrift: createProgram(gl, swell + spindriftVert, spindriftFrag),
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
    const target = (level: number): Target =>
      createTarget(this.gl, { channels: 2, w: Math.max(1, w >> level), h: Math.max(1, h >> level) });
    this.targets = {
      canvas: createMultisampled(this.gl, w, h, SAMPLES),
      scene: target(0),
      bloom: Array.from({ length: BLOOM_LEVELS }, (_, i) => target(i + 1)),
    };
  }

  /** `step` is the time since the last frame. `detail` runs from 0 to 1 and thins out the shapes on slow machines. */
  render(seconds: number, step: number, camera: Camera, detail: number): void {
    if (!this.targets) return;
    this.writeFrameBlock(seconds, camera, this.targets.scene);
    this.waves.advance(step);
    this.drawHeavens();
    this.drawScene(this.targets, detail);
    this.drawBloom(this.targets);
    this.present(this.targets);
    this.frame++;
  }

  /** The order here must match the Frame block in shaders/common.glsl. */
  private writeFrameBlock(seconds: number, { eye, right, up, forward }: Camera, { w, h }: Target): void {
    this.gl.bufferSubData(this.gl.UNIFORM_BUFFER, 0, new Float32Array([
      ...right, seconds,
      ...up, w / h,
      ...forward, FOCAL_LENGTH,
      ...eye, 0,
      w, h, 0, 0,
    ]));
  }

  // ---- passes ---------------------------------------------------------------

  /** Repaints one slice of the sky a frame, and all of it the first time. */
  private drawHeavens(): void {
    const { gl, draw, billows, heavens, passes, frame } = this;
    const slice = frame % HEAVENS_SLICES;
    if (frame > 0) {
      const width = heavens.w / HEAVENS_SLICES;
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(slice * width, 0, width, heavens.h);
    }
    draw.fill(passes.heavens, heavens, { uBillows: billows });
    gl.disable(gl.SCISSOR_TEST);
    if (slice === 0) draw.shrinkCopies(heavens);
  }

  private drawScene({ canvas, scene }: Targets, detail: number): void {
    const { gl, draw, billows, heavens, passes, waves } = this;
    const water = { uMovement: waves.movement, uRipples: waves.detail, uBillows: billows };
    const rows = Math.round(SEA_ROWS * detail);
    draw.into(canvas);
    gl.clear(gl.DEPTH_BUFFER_BIT); // the sea and sky cover every pixel between them
    draw.inDepth(() => {
      draw.strips(passes.sea, 2 * (SEA_COLUMNS + 1), rows, { ...water, uHeavens: heavens }, { uRows: rows, uColumns: SEA_COLUMNS });
      draw.strips(passes.sky, 3, 1, { uHeavens: heavens });
      draw.adding(() => draw.strips(passes.spindrift, 4, Math.round(SPINDRIFT * detail), water));
    });
    this.resolve(canvas, scene);
  }

  /** Averages the samples of each pixel. The depth is finished with, so it need not be written back to memory. */
  private resolve({ fb, w, h }: Multisampled, scene: Target): void {
    const { gl } = this;
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fb);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, scene.fb);
    gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);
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
    this.draw.fill(this.passes.present, null, { uScene: scene, uBloom: bloom[0] }, { uPageHeight: window.innerHeight });
  }

  private freeTargets(): void {
    if (!this.targets) return;
    const { canvas, scene, bloom } = this.targets;
    deleteMultisampled(this.gl, canvas);
    for (const target of [scene, ...bloom]) deleteTarget(this.gl, target);
    this.targets = null;
  }
}

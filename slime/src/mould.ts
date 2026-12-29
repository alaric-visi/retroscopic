import type { Draw } from './draw';
import { Pair, copyStretched, createProgram, createTarget, deleteTargets, soften, type Program, type Size, type Target } from './gl';
import cellFrag from './shaders/cell.frag.glsl?raw';
import cellVert from './shaders/cell.vert.glsl?raw';
import cellsFrag from './shaders/cells.frag.glsl?raw';
import trailFrag from './shaders/trail.frag.glsl?raw';
import { COUNTS } from './shared';

const { CELLS } = COUNTS;

/** Slime mould: cells that follow each other's trails until the trails become a network of veins. */
export class Mould {
  private readonly cells: Pair;
  private readonly crawl: Program;
  private readonly leave: Program;
  private readonly fade: Program;
  private trails: Pair | null = null;

  constructor(private readonly draw: Draw) {
    this.cells = new Pair(() => createTarget(draw.gl, 'RGBA32F', { w: CELLS, h: CELLS }));
    this.crawl = draw.pass(cellsFrag);
    this.leave = createProgram(draw.gl, cellVert, cellFrag);
    this.fade = draw.pass(trailFrag);
  }

  /** r = the veins, g = the lights that run along them. */
  get trail(): Target {
    return this.sizedTrails.latest;
  }

  /** The cells keep their places on a map of a new size, and the veins are stretched to match. */
  resize(map: Size): void {
    const { gl } = this.draw;
    const old = this.trails;
    this.trails = new Pair(() => createTarget(gl, 'RG16F', map, true));
    if (!old) return;
    copyStretched(gl, old.latest, this.trails.latest);
    deleteTargets(gl, ...old.both);
  }

  /** `share` of the cells, from 0 to 1, leave a trail. */
  advance(tick: number, folds: Target, share: number): void {
    const { draw } = this;
    this.cells.advance((next, latest) =>
      draw.fill(this.crawl, next, { uCells: latest, uTrail: this.trail, uFolds: folds }, { uTick: tick }));
    this.sizedTrails.advance((next, latest) => {
      draw.fill(this.fade, next, { uTrail: latest });
      draw.points(this.leave, Math.round(CELLS * CELLS * share), { uCells: this.cells.latest });
    });
  }

  /** Blurred copies of the veins, for seeing them deep in the slime. */
  soften(): void {
    soften(this.draw.gl, this.trail);
  }

  private get sizedTrails(): Pair {
    if (!this.trails) throw new Error('Mould has no size yet');
    return this.trails;
  }
}

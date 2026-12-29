import type { Draw } from './draw';
import { Pair, createProgram, createTarget, type Program, type Target } from './gl';
import crowdFrag from './shaders/crowd.frag.glsl?raw';
import crowdVert from './shaders/crowd.vert.glsl?raw';
import flyFrag from './shaders/fly.frag.glsl?raw';
import glowFrag from './shaders/glow.frag.glsl?raw';
import noiseLib from './shaders/noise.glsl?raw';
import { COUNTS, FIREFLIES } from './shared';

const { SIDE, GRID, GRID_ACROSS } = COUNTS;
const RADIUS = 150;
const SMALLEST = 0.1;
const SWIRL_PER_STEP = 0.4 / 60; // radians. As in the original, on a 60 Hz screen

/** Where the fireflies are and what they are up to, and the light that hangs between them. Lives on the graphics chip. */
export class Swarm {
  /** As they were at the start: x, y, z and size of each. */
  readonly startingPlaces = startingPlaces();
  private readonly flight: Pair;
  private readonly glow: Pair;
  private readonly crowd: Target;
  private readonly programs: { readonly fly: Program; readonly crowd: Program; readonly glow: Program };
  private swirl = 0;

  constructor(private readonly draw: Draw) {
    const { gl } = draw;
    const still = new Float32Array(FIREFLIES * 4);
    const moods = Float32Array.from({ length: FIREFLIES * 4 }, (_, i) => i % 4 === 0 ? Math.random() : 0);
    const grid = { w: GRID * GRID_ACROSS, h: GRID * GRID / GRID_ACROSS };
    this.flight = new Pair(() => createTarget(gl, ['RGBA32F', 'RGBA32F', 'RGBA16F'], { w: SIDE, h: SIDE },
      [this.startingPlaces, still, moods]));
    this.glow = new Pair(() => createTarget(gl, ['RGBA16F'], grid));
    this.crowd = createTarget(gl, ['RG16F'], grid);
    this.programs = {
      fly: draw.pass(noiseLib + flyFrag),
      crowd: createProgram(gl, crowdVert, crowdFrag),
      glow: draw.pass(glowFrag),
    };
  }

  /** Images of the last step and the one before, for drawing the swarm anywhere in between. */
  get images(): Readonly<Record<'uPlaces' | 'uPaces' | 'uMoods' | 'uPlacesBefore' | 'uPacesBefore' | 'uGlow', WebGLTexture>> {
    const [uPlaces, uPaces, uMoods] = this.flight.latest.images;
    const [uPlacesBefore, uPacesBefore] = this.flight.previous.images;
    return { uPlaces, uPaces, uMoods, uPlacesBefore, uPacesBefore, uGlow: this.glow.latest.images[0] };
  }

  /** The image to read places back from. */
  get latest(): Target { return this.flight.latest; }

  step(): void {
    const { draw, programs, flight, glow, crowd } = this;
    this.swirl = (this.swirl + SWIRL_PER_STEP) % (2 * Math.PI);
    const { uGlow } = this.images;
    flight.advance((next, { images: [uPlaces, uPaces, uMoods] }) =>
      draw.fill(programs.fly, next, { uPlaces, uPaces, uMoods, uGlow }, { uSwirl: this.swirl }));
    this.gather(crowd);
    glow.advance((next, { images }) =>
      draw.fill(programs.glow, next, { uCrowd: crowd.images[0], uGlow: images[0] }));
  }

  private gather(crowd: Target): void {
    const { draw, draw: { gl }, programs } = this;
    const { uPlaces, uMoods } = this.images;
    gl.bindFramebuffer(gl.FRAMEBUFFER, crowd.fb);
    gl.viewport(0, 0, crowd.w, crowd.h);
    gl.clear(gl.COLOR_BUFFER_BIT);
    draw.blended(() => draw.points(programs.crowd, FIREFLIES, 3, { uPlaces, uMoods }));
  }
}

/** Scattered along lines through the middle, so they start thickest there, as in the original. */
function startingPlaces(): Float32Array {
  const places = new Float32Array(FIREFLIES * 4);
  const spread = (): number => Math.random() - 0.5;
  for (let i = 0; i < places.length; i += 4) {
    const [x, y, z] = [spread(), spread(), spread()];
    const scale = spread() * 2 * RADIUS / (Math.hypot(x, y, z) || 1);
    places.set([x * scale, y * scale, z * scale, SMALLEST + Math.random() * (1 - SMALLEST)], i);
  }
  return places;
}

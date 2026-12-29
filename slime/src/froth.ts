import type { Draw } from './draw';
import { Pair, createProgram, createTarget, type Program, type Target } from './gl';
import bubbleFrag from './shaders/bubble.frag.glsl?raw';
import bubbleVert from './shaders/bubble.vert.glsl?raw';
import bubblesFrag from './shaders/bubbles.frag.glsl?raw';
import lightLib from './shaders/light.glsl?raw';
import meniscusFrag from './shaders/meniscus.frag.glsl?raw';
import popFrag from './shaders/pop.frag.glsl?raw';
import ringVert from './shaders/ring.vert.glsl?raw';
import { COUNTS } from './shared';

const { BUBBLES } = COUNTS;

/** Bubbles that sit on the slime. The draw methods add to whichever target was filled last. */
export class Froth {
  private readonly bubbles: Pair;
  private readonly jostle: Program;
  private readonly film: Program;
  private readonly meniscus: Program;
  private readonly pop: Program;

  constructor(private readonly draw: Draw) {
    this.bubbles = new Pair(() => createTarget(draw.gl, 'RGBA32F', { w: BUBBLES, h: 1 }));
    this.jostle = draw.pass(bubblesFrag);
    this.film = createProgram(draw.gl, bubbleVert, lightLib + bubbleFrag);
    this.meniscus = createProgram(draw.gl, ringVert, meniscusFrag);
    this.pop = createProgram(draw.gl, ringVert, popFrag);
  }

  advance(tick: number, relief: Target): void {
    this.bubbles.advance((next, latest) =>
      this.draw.fill(this.jostle, next, { uBubbles: latest, uRelief: relief }, { uTick: tick }));
  }

  drawFilms(relief: Target): void {
    this.draw.sprites(this.film, BUBBLES, { uBubbles: this.bubbles.latest, uRelief: relief });
  }

  /** Slime climbing the sides of the bubbles. */
  drawMenisci(): void {
    this.draw.sprites(this.meniscus, BUBBLES, { uBubbles: this.bubbles.latest });
  }

  /** The kick that popping bubbles give the skin. */
  drawPops(): void {
    this.draw.sprites(this.pop, BUBBLES, { uBubbles: this.bubbles.latest });
  }
}

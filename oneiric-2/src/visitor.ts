import { placeUnder, type View } from './camera';
import type { Vec3 } from './vector';

type Point = [number, number];

/** A click, spreading outwards. */
export interface Ripple {
  readonly place: Vec3;
  age: number;
}

export const MAX_RIPPLES = 8; // must match shaders/common.glsl
const RIPPLE_LIFE = 5.5; // seconds; must match shaders/common.glsl
const SPRING = Math.sqrt(38); // how eagerly the smoothed pointer follows the real one
const MOVE_INTEREST = 0.0008;
const CLICK_INTEREST = 0.06;
const FORGETTING = 0.06; // share of the interest lost each second

/** What the person watching is doing, and how awake that has made the sculpture. */
export class Visitor {
  /** From -1 to 1 across the window and up it, trailing smoothly behind the real pointer. */
  readonly pointer: Point = [0, 0];
  readonly ripples: Ripple[] = [];
  /** How fast the pointer is moving. */
  stir = 0;
  /** From 0 to 1. Grows with play and fades slowly, so the piece remembers its visitor for a while. */
  wakefulness = 0.05;

  private target: Point = [0, 0];
  private readonly speed: Point = [0, 0];
  private readonly clicks: Point[] = []; // waiting for the next frame, when the view is known
  private interest = 0;

  constructor(canvas: HTMLCanvasElement) {
    canvas.addEventListener('pointermove', event => {
      this.target = positionOf(event);
      this.interest += MOVE_INTEREST;
    });
    canvas.addEventListener('pointerdown', event => {
      this.target = positionOf(event);
      this.clicks.push(this.target);
      this.interest += CLICK_INTEREST;
    });
  }

  advance(step: number): void {
    this.follow(0, step);
    this.follow(1, step);
    this.stir += (Math.hypot(...this.speed) * 0.02 - this.stir) * towards(17, step);

    this.interest *= 1 - towards(FORGETTING, step);
    const awake = Math.min(0.15 + this.interest * 1.4, 1);
    this.wakefulness += (awake - this.wakefulness) * towards(0.5, step);

    for (const ripple of this.ripples) ripple.age += step;
    while (this.ripples.length > 0 && this.ripples[0].age > RIPPLE_LIFE) this.ripples.shift();
  }

  /** Turns fresh clicks into ripples on the sculpture. */
  land(view: View, aspect: number): void {
    for (const click of this.clicks) this.ripples.push({ place: placeUnder(view, click, aspect), age: 0 });
    this.clicks.length = 0;
    if (this.ripples.length > MAX_RIPPLES) this.ripples.splice(0, this.ripples.length - MAX_RIPPLES);
  }

  /** A spring damped just enough never to overshoot, solved exactly so that it feels the same at any frame rate. */
  private follow(axis: 0 | 1, step: number): void {
    const behind = this.pointer[axis] - this.target[axis];
    const drift = (this.speed[axis] + SPRING * behind) * step;
    const fade = Math.exp(-SPRING * step);
    this.pointer[axis] = this.target[axis] + (behind + drift) * fade;
    this.speed[axis] = (this.speed[axis] - SPRING * drift) * fade;
  }
}

/** How far to move towards a goal in one step, so that the pace is the same at any frame rate. */
function towards(perSecond: number, step: number): number {
  return 1 - Math.exp(-perSecond * step);
}

function positionOf({ clientX, clientY }: PointerEvent): Point {
  return [(clientX / window.innerWidth) * 2 - 1, 1 - (clientY / window.innerHeight) * 2];
}

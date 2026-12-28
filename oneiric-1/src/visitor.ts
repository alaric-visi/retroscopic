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
  private readonly clicks: Point[] = []; // waiting for the next frame, when the view is known
  private interest = 0;

  constructor(canvas: HTMLCanvasElement, onFirstClick: () => void) {
    canvas.addEventListener('pointermove', event => {
      this.target = positionOf(event);
      this.interest += MOVE_INTEREST;
    });
    canvas.addEventListener('pointerdown', event => {
      this.target = positionOf(event);
      this.clicks.push(this.target);
      this.interest += CLICK_INTEREST;
    });
    canvas.addEventListener('pointerdown', onFirstClick, { once: true });
  }

  advance(step: number): void {
    const [x, y] = this.pointer;
    const follow = Math.min(step * 4, 1);
    this.pointer[0] += (this.target[0] - x) * follow;
    this.pointer[1] += (this.target[1] - y) * follow;
    const speed = Math.hypot(this.pointer[0] - x, this.pointer[1] - y) / Math.max(step, 1e-4);
    this.stir += (speed * 0.02 - this.stir) * towards(13, step);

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
}

/** How far to move towards a goal in one step, so that the pace is the same at any frame rate. */
function towards(perSecond: number, step: number): number {
  return 1 - Math.exp(-perSecond * step);
}

function positionOf({ clientX, clientY }: PointerEvent): Point {
  return [(clientX / window.innerWidth) * 2 - 1, 1 - (clientY / window.innerHeight) * 2];
}

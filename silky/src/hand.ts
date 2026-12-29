import type { Stage } from './stage';

const CROSSING_SECONDS = 6;
const BOBBING_SECONDS = 2;
const IDLE_SECONDS = 1.5; // the pointer must rest this long before the hand wanders again

export interface Point {
  readonly x: number;
  readonly y: number;
}

/** What the silk follows: the pointer, or a path of its own when the pointer rests. */
export class Hand {
  private wandering = 0; // seconds since it last set off by itself
  private idle = 0;
  private pointer: Point | null = null;

  /** Moves on by `step` seconds. True each time the hand sets off across the stage. */
  advance(step: number): boolean {
    if (this.pointer) {
      this.idle += step;
      if (this.idle < IDLE_SECONDS) return false;
      this.pointer = null;
      this.wandering = 0;
    }
    const before = this.wandering;
    this.wandering += step;
    return Math.ceil(before / CROSSING_SECONDS) < Math.ceil(this.wandering / CROSSING_SECONDS);
  }

  follow(pointer: Point): void {
    this.pointer = pointer;
    this.idle = 0;
  }

  at({ halfWidth, halfHeight }: Stage): Point {
    const t = this.wandering;
    return this.pointer ?? {
      x: halfWidth * (0.38 * sweep(t / CROSSING_SECONDS, easeInOutExpo) + 0.2 * Math.sin(t * 0.7)),
      y: -halfHeight * (0.26 * sweep(t / BOBBING_SECONDS, easeInOutQuad) + 0.13 * Math.cos(t * 0.12)),
    };
  }
}

/** Goes from -1 to 1 in one turn and back again in the next. */
function sweep(turns: number, ease: (t: number) => number): number {
  const leg = Math.floor(turns);
  const position = ease(turns - leg) * 2 - 1;
  return leg % 2 === 0 ? position : -position;
}

function easeInOutExpo(t: number): number {
  if (t === 0 || t === 1) return t;
  return t < 0.5 ? 0.5 * 2 ** (20 * t - 10) : 1 - 0.5 * 2 ** (10 - 20 * t);
}

const easeInOutQuad = (t: number): number => (t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) ** 2);

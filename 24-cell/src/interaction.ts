/** Pointer, clicks and the slow "wakefulness" that builds as someone plays with the piece. */
const SPRING_STIFFNESS = 38;
const SPRING_DAMPING = 2 * Math.sqrt(SPRING_STIFFNESS); // critically damped
const CLICK_FADE_PER_SECOND = 0.18;
export const MAX_CLICKS = 8;

export interface Click {
  readonly x: number;
  readonly y: number;
  readonly bornAt: number;
  readonly energy: number;
}

export class Interaction {
  private target = [0, 0];
  private readonly velocity = [0, 0];
  private score = 0;
  private time = 0;

  readonly pointer = [0, 0];
  readonly pointerVelocity = [0, 0];
  clicks: readonly Click[] = [];
  wake = 0.05;

  constructor(source: HTMLElement) {
    source.addEventListener('pointermove', e => {
      this.target = toNdc(e);
      this.score += 0.0008;
    }, { passive: true });
    source.addEventListener('pointerdown', e => {
      const [x, y] = toNdc(e);
      this.clicks = [...this.clicks, { x, y, bornAt: this.time, energy: 1 }].slice(-MAX_CLICKS);
      this.score += 0.06;
    }, { passive: true });
  }

  /** `dt` is in seconds. Per-frame rates are expressed at 60 fps and rescaled, so 120 Hz screens match. */
  update(time: number, dt: number): void {
    this.time = time;
    const frames = dt * 60;
    const smoothing = 1 - Math.pow(0.75, frames);
    for (const axis of [0, 1]) {
      const pull = SPRING_STIFFNESS * (this.target[axis] - this.pointer[axis]);
      this.velocity[axis] += (pull - SPRING_DAMPING * this.velocity[axis]) * dt;
      this.pointer[axis] += this.velocity[axis] * dt;
      this.pointerVelocity[axis] += (this.velocity[axis] * 0.02 - this.pointerVelocity[axis]) * smoothing;
    }
    this.clicks = this.clicks
      .map(c => ({ ...c, energy: c.energy - dt * CLICK_FADE_PER_SECOND }))
      .filter(c => c.energy > 0);

    this.score *= Math.pow(0.999, frames);
    const targetWake = Math.min(0.15 + this.score * 1.4, 1);
    this.wake += (targetWake - this.wake) * Math.min(dt * 0.5, 1);
  }
}

function toNdc(e: PointerEvent): [number, number] {
  return [(e.clientX / window.innerWidth) * 2 - 1, 1 - (e.clientY / window.innerHeight) * 2];
}

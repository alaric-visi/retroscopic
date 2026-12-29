/** What the pointer does to the slime: resting on it leaves a shallow dent, and pressing leaves a deep one. */
const REST_DEPTH = 0.35;
const EASE_PER_SECOND = 9;
const IDLE_SECONDS = 2.5; // a pointer left lying about stops pressing

export class Finger {
  /** Place in the picture, from -1 to 1 each way. */
  across = 0;
  upward = 0;
  /** From 0 to 1, how hard it presses. */
  depth = 0;
  private pressed = false;
  private idle = Infinity;

  move({ clientX, clientY }: PointerEvent): void {
    this.across = (clientX / window.innerWidth) * 2 - 1;
    this.upward = 1 - (clientY / window.innerHeight) * 2;
    this.idle = 0;
  }

  press(event: PointerEvent): void {
    this.move(event);
    this.pressed = true;
  }

  release(): void {
    this.pressed = false;
  }

  /** The pointer has left the window, or a touch has ended. */
  leave(): void {
    this.pressed = false;
    this.idle = Infinity;
  }

  advance(step: number): void {
    this.idle += step;
    const resting = this.idle < IDLE_SECONDS ? REST_DEPTH : 0;
    const goal = this.pressed ? 1 : resting;
    this.depth += (goal - this.depth) * (1 - Math.exp(-EASE_PER_SECOND * step));
  }
}

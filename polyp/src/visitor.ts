export type Point = [number, number];

const DRAG_TURN = 0.006; // radians per CSS pixel
const SLOW_TURN = 0.132; // radians per second, while nobody is dragging
const LOWEST = -0.17;    // keeps the camera above the sea floor
const HIGHEST = 1.1;
const LIGHT_PACE = 4.8;  // how eagerly each follows the pointer
const FINGER_PACE = 2.1;

/** What the person watching is doing: where they point, and which way they have turned the view. */
export class Visitor {
  /** Both run from -1 to 1 across the window and up it, trailing behind the pointer. */
  readonly light: Point = [0, 0];
  readonly finger: Point = [0, 0];
  yaw = 0.4;
  pitch = 0.28;

  private pointer: Point | null = null; // null until it first moves
  private grip: Point | null = null;    // where the current drag last was, in CSS pixels

  constructor(canvas: HTMLCanvasElement) {
    canvas.addEventListener('pointerdown', event => {
      canvas.setPointerCapture(event.pointerId);
      this.pointer = positionOf(event);
      this.grip = [event.clientX, event.clientY];
    });
    canvas.addEventListener('pointermove', event => {
      this.pointer = positionOf(event);
      if (this.grip) this.turn(event, this.grip);
    });
    for (const end of ['pointerup', 'pointercancel'] as const) canvas.addEventListener(end, () => { this.grip = null; });
  }

  advance(seconds: number, step: number): void {
    if (!this.grip) this.yaw += SLOW_TURN * step;
    // Until someone points at the piece, the light wanders by itself.
    const goal = this.pointer ?? [Math.sin(seconds * 0.31) * 0.8, Math.sin(seconds * 0.21 + 1.4) * 0.7];
    follow(this.light, goal, LIGHT_PACE, step);
    follow(this.finger, goal, FINGER_PACE, step);
  }

  private turn({ clientX, clientY }: PointerEvent, [lastX, lastY]: Point): void {
    this.yaw += (clientX - lastX) * DRAG_TURN;
    this.pitch = Math.min(Math.max(this.pitch + (clientY - lastY) * DRAG_TURN, LOWEST), HIGHEST);
    this.grip = [clientX, clientY];
  }
}

/** Closes part of the distance to a goal, so that the pace is the same at any frame rate. */
function follow(point: Point, goal: Readonly<Point>, pace: number, step: number): void {
  const share = 1 - Math.exp(-pace * step);
  point[0] += (goal[0] - point[0]) * share;
  point[1] += (goal[1] - point[1]) * share;
}

function positionOf({ clientX, clientY }: PointerEvent): Point {
  return [(clientX / window.innerWidth) * 2 - 1, 1 - (clientY / window.innerHeight) * 2];
}

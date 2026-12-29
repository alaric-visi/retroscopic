import { add, cross, dot, scaled, type Vec3 } from './vector';

const FIELD = Math.tan(25 * Math.PI / 180); // half the picture's height, one unit from the eye
const NEAR = 0.5;
const FAR = 2000;
const START_DISTANCE = 200;
const CLOSEST = 4;
const FURTHEST = 900;
const STEEPEST = 1.5; // radians up or down
const TURN_PER_PICTURE = 2 * Math.PI; // dragging the height of the window goes once round, as in the original
const ZOOM_PER_PIXEL = 0.0006;
const CATCH_UP = 7; // per second. The view eases after the hand
const IDLE_TURN = 0.022; // radians a second
const TAP_SLOP = 6; // page pixels a finger may slip and still be tapping

/** What the eye sees, and from where. */
export interface View {
  readonly eye: Vec3;
  readonly forward: Vec3;
  /** From the middle of the picture to its right and top edges, one unit in front of the eye. */
  readonly right: Vec3;
  readonly up: Vec3;
}

interface Pose {
  readonly yaw: number;
  readonly pitch: number;
  readonly distance: number;
  readonly target: Vec3;
}

interface Point {
  readonly x: number;
  readonly y: number;
}

/** Drag to turn, scroll or pinch to zoom, right-drag or two fingers to slide. Turns slowly when left alone. */
export class Orbit {
  private pose: Pose = { yaw: 0, pitch: 0, distance: START_DISTANCE, target: [0, 0, 0] };
  private wanted = this.pose;
  private readonly touching = new Map<number, Point>();
  private slipped = 0;

  /** `onTap` gets a point of the picture, from -1 to 1 each way. */
  constructor(private readonly element: HTMLElement, private readonly onTap: (x: number, y: number) => void) {
    element.addEventListener('pointerdown', event => this.press(event));
    element.addEventListener('pointermove', event => this.drag(event));
    element.addEventListener('pointerup', event => this.release(event));
    element.addEventListener('pointercancel', event => { this.touching.delete(event.pointerId); });
    element.addEventListener('contextmenu', event => event.preventDefault());
    element.addEventListener('wheel', event => {
      event.preventDefault();
      const pixels = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? event.deltaY * 33 : event.deltaY;
      this.zoom(Math.exp(pixels * ZOOM_PER_PIXEL));
    }, { passive: false });
  }

  advance(seconds: number): void {
    if (this.touching.size === 0) this.wanted = { ...this.wanted, yaw: this.wanted.yaw + IDLE_TURN * seconds };
    const { pose, wanted } = this;
    const part = 1 - Math.exp(-CATCH_UP * seconds);
    const eased = (from: number, to: number): number => from + (to - from) * part;
    this.pose = {
      yaw: eased(pose.yaw, wanted.yaw),
      pitch: eased(pose.pitch, wanted.pitch),
      distance: eased(pose.distance, wanted.distance),
      target: add(scaled(pose.target, 1 - part), scaled(wanted.target, part)),
    };
  }

  view(aspect: number): View {
    const { yaw, pitch, distance, target } = this.pose;
    const outward: Vec3 = [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)];
    const right: Vec3 = [Math.cos(yaw), 0, -Math.sin(yaw)];
    return {
      eye: add(target, scaled(outward, distance)),
      forward: scaled(outward, -1),
      right: scaled(right, FIELD * aspect),
      up: scaled(cross(outward, right), FIELD),
    };
  }

  // ---- hands ----------------------------------------------------------------------

  private press({ pointerId, clientX: x, clientY: y }: PointerEvent): void {
    this.element.setPointerCapture(pointerId);
    if (this.touching.size === 0) this.slipped = 0;
    this.touching.set(pointerId, { x, y });
    if (this.touching.size > 1) this.slipped = Infinity; // two fingers never tap
  }

  private drag(event: PointerEvent): void {
    const was = this.touching.get(event.pointerId);
    if (!was) return;
    const now = { x: event.clientX, y: event.clientY };
    const [dx, dy] = [now.x - was.x, now.y - was.y];
    this.slipped += Math.hypot(dx, dy);
    const other = [...this.touching].find(([id]) => id !== event.pointerId)?.[1];
    this.touching.set(event.pointerId, now);
    if (other) {
      this.zoom(apart(was, other) / Math.max(apart(now, other), 1));
      this.slide(dx / 2, dy / 2);
    } else if (event.buttons & 2 || event.shiftKey) {
      this.slide(dx, dy);
    } else {
      this.turn(dx, dy);
    }
  }

  private release(event: PointerEvent): void {
    if (!this.touching.delete(event.pointerId) || event.button !== 0 || this.slipped >= TAP_SLOP) return;
    const { clientWidth, clientHeight } = this.element;
    this.onTap(event.clientX / clientWidth * 2 - 1, 1 - event.clientY / clientHeight * 2);
  }

  private turn(dx: number, dy: number): void {
    const perPixel = TURN_PER_PICTURE / this.element.clientHeight;
    const pitch = this.wanted.pitch + dy * perPixel;
    this.wanted = {
      ...this.wanted,
      yaw: this.wanted.yaw - dx * perPixel,
      pitch: Math.max(-STEEPEST, Math.min(STEEPEST, pitch)),
    };
  }

  private zoom(by: number): void {
    this.wanted = { ...this.wanted, distance: Math.max(CLOSEST, Math.min(FURTHEST, this.wanted.distance * by)) };
  }

  /** Moves what the view turns about, so that it follows the hand. */
  private slide(dx: number, dy: number): void {
    const { right, up } = this.view(1);
    const perPixel = 2 * this.pose.distance / this.element.clientHeight;
    const target = add(this.wanted.target, add(scaled(right, -dx * perPixel), scaled(up, dy * perPixel)));
    this.wanted = { ...this.wanted, target };
  }
}

const apart = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y);

/** Takes a point relative to the eye to the screen. In columns, as WebGL likes it. */
export function screenMatrix({ forward: f, right, up }: View): number[] {
  const x = scaled(right, 1 / dot(right, right));
  const y = scaled(up, 1 / dot(up, up));
  const squash = (FAR + NEAR) / (FAR - NEAR);
  return [0, 1, 2].flatMap(i => [x[i], y[i], f[i] * squash, f[i]]).concat(0, 0, -2 * FAR * NEAR / (FAR - NEAR), 0);
}

/** The point nearest the middle of the swarm, on the line of sight through a point of the picture. */
export function pointUnder({ eye, forward, right, up }: View, x: number, y: number): Vec3 {
  const ray = add(forward, add(scaled(right, x), scaled(up, y)));
  const along = Math.max(-dot(eye, ray) / dot(ray, ray), 10);
  return add(eye, scaled(ray, along));
}

import { LENGTHS } from './shared';
import { cross, dot, normalized, scaled, type Vec3 } from './vector';

const DISTANCE = 13;
const YAW_PACE = 0.08; // radians a second, as in the original
const CLOSE_LENS = Math.tan(Math.PI / 6) / 3; // half the picture's height, one unit from the eye: the original's lens
const WIDE_LENS = CLOSE_LENS * 1.95;
const LENS_SECONDS = 64; // from close to wide and back
const LENS_START = 0.2; // of the way through that
const STEEPEST = 1.35; // radians up or down
const TURN_PER_PICTURE = Math.PI;
const ZOOM_PER_PIXEL = 0.0008;
const ZOOM_LIMITS = [0.3, 1.8] as const;
const CATCH_UP = 7; // per second. The view eases after the hand

/** What the eye sees, and from where. */
export interface View {
  readonly eye: Vec3;
  readonly forward: Vec3;
  /** From the middle of the picture to its right and top edges, one unit in front of the eye. */
  readonly right: Vec3;
  readonly up: Vec3;
}

/** What the hand has added to the camera's own path. */
interface Nudge {
  readonly yaw: number;
  readonly pitch: number;
  readonly zoom: number;
}

/** Which way the camera's own path has turned. The lamps turn with it, so shapes are always edged with light. */
const pathYaw = (seconds: number): number => seconds * YAW_PACE;

/** Follows the original's path. Drag to look from elsewhere; scroll or pinch to zoom. */
export class Camera {
  private nudge: Nudge = { yaw: 0, pitch: 0, zoom: 1 };
  private wanted = this.nudge;
  private readonly touching = new Map<number, readonly [number, number]>();

  constructor(private readonly element: HTMLElement) {
    element.addEventListener('pointerdown', ({ pointerId, clientX, clientY }) => {
      element.setPointerCapture(pointerId);
      this.touching.set(pointerId, [clientX, clientY]);
    });
    element.addEventListener('pointermove', event => this.drag(event));
    for (const over of ['pointerup', 'pointercancel'] as const) {
      element.addEventListener(over, ({ pointerId }) => { this.touching.delete(pointerId); });
    }
    element.addEventListener('wheel', event => {
      event.preventDefault();
      const pixels = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? event.deltaY * 33 : event.deltaY;
      this.zoom(Math.exp(pixels * ZOOM_PER_PIXEL));
    }, { passive: false });
  }

  advance(elapsed: number): void {
    const part = 1 - Math.exp(-CATCH_UP * elapsed);
    const eased = (key: keyof Nudge): number => this.nudge[key] + (this.wanted[key] - this.nudge[key]) * part;
    this.nudge = { yaw: eased('yaw'), pitch: eased('pitch'), zoom: eased('zoom') };
  }

  view(seconds: number, aspect: number): View {
    const { yaw: turn, pitch: tilt, zoom } = this.nudge;
    const path = pathYaw(seconds);
    const yaw = path + turn;
    const pathHeight = Math.sin(path * 0.4) * 3 + 3;
    const pitch = clamp(Math.atan2(pathHeight, DISTANCE) + tilt, -STEEPEST, STEEPEST);
    const outward: Vec3 = [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)];
    const right: Vec3 = [Math.cos(yaw), 0, -Math.sin(yaw)];
    const wide = 0.5 - 0.5 * Math.cos((seconds / LENS_SECONDS + LENS_START) * 2 * Math.PI);
    const lens = (CLOSE_LENS + (WIDE_LENS - CLOSE_LENS) * wide) * zoom;
    return {
      eye: scaled(outward, Math.hypot(DISTANCE, pathHeight)),
      forward: scaled(outward, -1),
      right: scaled(right, lens * aspect),
      up: scaled(cross(outward, right), lens),
    };
  }

  private drag({ pointerId, clientX, clientY }: PointerEvent): void {
    const was = this.touching.get(pointerId);
    if (!was) return;
    const now = [clientX, clientY] as const;
    this.touching.set(pointerId, now);
    const other = [...this.touching].find(([id]) => id !== pointerId)?.[1];
    if (other) {
      this.zoom(apart(was, other) / Math.max(apart(now, other), 1));
      return;
    }
    const perPixel = TURN_PER_PICTURE / this.element.clientHeight;
    this.wanted = {
      ...this.wanted,
      yaw: this.wanted.yaw - (now[0] - was[0]) * perPixel,
      pitch: clamp(this.wanted.pitch + (now[1] - was[1]) * perPixel, -STEEPEST, STEEPEST),
    };
  }

  private zoom(by: number): void {
    this.wanted = { ...this.wanted, zoom: clamp(this.wanted.zoom * by, ...ZOOM_LIMITS) };
  }
}

const clamp = (x: number, low: number, high: number): number => Math.max(low, Math.min(high, x));
const apart = (a: readonly [number, number], b: readonly [number, number]): number => Math.hypot(a[0] - b[0], a[1] - b[1]);

// ---- matrices, in columns as WebGL likes them ---------------------------------------------

/** Rows that turn a point into x, y, z and w, as a matrix. */
const fromRows = (rows: readonly (readonly [Vec3, number])[]): number[] =>
  [0, 1, 2].flatMap(i => rows.map(([way]) => way[i])).concat(rows.map(([, shift]) => shift));

export function screenMatrix({ eye, forward, right, up }: View): number[] {
  const row = (way: Vec3, shift = 0): readonly [Vec3, number] => [way, shift - dot(way, eye)];
  const { NEAR, FAR } = LENGTHS;
  const squash = (FAR + NEAR) / (FAR - NEAR);
  return fromRows([
    row(scaled(right, 1 / dot(right, right))),
    row(scaled(up, 1 / dot(up, up))),
    row(scaled(forward, squash), -2 * FAR * NEAR / (FAR - NEAR)),
    row(forward),
  ]);
}

/** Straight down the light's rays, covering everything within `reach` of the middle. */
export function shadowMatrix(toLight: Vec3, reach: number): number[] {
  const side = normalized(cross([0, 1, 0], toLight));
  const up = cross(toLight, side);
  return fromRows([
    [scaled(side, 1 / reach), 0], [scaled(up, 1 / reach), 0], [scaled(toLight, -1 / reach), 0], [[0, 0, 0], 1],
  ]);
}

/** The lamp stands behind the piece, above and to the left. */
export function keyLight(seconds: number): Vec3 {
  const yaw = pathYaw(seconds) + 3.95;
  return normalized([Math.sin(yaw), 0.95, Math.cos(yaw)]);
}

export const placeMatrix = (axes: readonly Vec3[], at: Vec3): number[] =>
  [...axes, at].flatMap((column, i) => [...column, i === 3 ? 1 : 0]);

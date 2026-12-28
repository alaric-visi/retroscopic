export type Vec3 = readonly [x: number, y: number, z: number];

export interface View {
  readonly eye: Vec3;
  /** Three columns: where the camera's right, up and forward directions point in the world. */
  readonly axes: readonly [Vec3, Vec3, Vec3];
}

const RADIANS_PER_PIXEL = 0.005;
const SPIN_KEPT = 0.92; // per frame at 60 fps, once let go
const STILL = 0.006; // radians per second; slower than this counts as stopped
const REST_BEFORE_DRIFT = 0.5; // seconds

const DRIFT_PITCH_SPEED = 0.13; // radians per second, through a slow nod
const DRIFT_PITCH_REACH = 0.55;
const DRIFT_YAW_SPEED = 0.09;

const NEAREST = 2.5;
const FARTHEST = 20;
const START_DISTANCE = 8;
const ZOOM_KEPT = 0.88; // per frame at 60 fps
const WHEEL_ZOOM = 0.00036; // share of the distance, per wheel unit
const PINCH_ZOOM = 0.018; // distance per pixel

interface Point { readonly x: number; readonly y: number }

/** Drifts round the middle of the lattice. Drag to turn, scroll or pinch to zoom; both glide to a stop. */
export class Camera {
  private pitch = 0;
  private yaw = 0;
  private pitchSpeed = 0; // radians per second
  private yawSpeed = 0;
  private distance = START_DISTANCE;
  private zoomSpeed = 0; // distance per frame at 60 fps

  private driftTime = 0; // stands still while someone is steering
  private rested = REST_BEFORE_DRIFT;

  private readonly pointers = new Map<number, Point>();
  private dragged: Point = { x: 0, y: 0 }; // pixels since the last frame

  constructor(element: HTMLElement) {
    element.addEventListener('pointerdown', event => {
      if (event.button !== 0 || event.ctrlKey) return; // these open a menu, which would swallow the release
      element.setPointerCapture(event.pointerId);
      this.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    });
    element.addEventListener('pointermove', event => this.follow(event));
    for (const ending of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
      element.addEventListener(ending, event => this.pointers.delete(event.pointerId));
    }
    element.addEventListener('wheel', event => {
      event.preventDefault();
      this.zoomSpeed += event.deltaY * WHEEL_ZOOM * this.distance;
    }, { passive: false });
  }

  /** Moves on by `step` seconds. */
  move(seconds: number, step: number): View {
    this.turn(step);
    this.zoom(step);
    const breathing = Math.sin(seconds * 0.07) * 0.6;
    return lookThroughCentre(
      this.pitch + Math.sin(this.driftTime * DRIFT_PITCH_SPEED) * DRIFT_PITCH_REACH,
      this.yaw + this.driftTime * DRIFT_YAW_SPEED,
      this.distance - breathing,
    );
  }

  /** One finger or the mouse turns the view; two fingers zoom. */
  private follow({ pointerId, clientX: x, clientY: y }: PointerEvent): void {
    const before = this.pointers.get(pointerId);
    if (!before) return;
    const spreadBefore = this.spread();
    this.pointers.set(pointerId, { x, y });
    if (this.pointers.size === 1) {
      this.dragged = { x: this.dragged.x + x - before.x, y: this.dragged.y + y - before.y };
    } else if (this.pointers.size === 2) {
      this.zoomSpeed += (spreadBefore - this.spread()) * PINCH_ZOOM;
    }
  }

  /** How far apart the first two fingers are, in pixels. */
  private spread(): number {
    const [a, b] = [...this.pointers.values()];
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  }

  private turn(step: number): void {
    const { x, y } = this.dragged; // may hold the end of a flick that has already let go
    if (this.pointers.size > 0 || x !== 0 || y !== 0) {
      this.rested = 0;
      if (step > 0) {
        this.pitchSpeed = y * RADIANS_PER_PIXEL / step;
        this.yawSpeed = x * RADIANS_PER_PIXEL / step;
      }
    } else {
      const kept = Math.pow(SPIN_KEPT, step * 60);
      this.pitchSpeed *= kept;
      this.yawSpeed *= kept;
      if (Math.abs(this.pitchSpeed) + Math.abs(this.yawSpeed) < STILL) this.rested += step;
      if (this.rested >= REST_BEFORE_DRIFT) this.driftTime += step;
    }
    this.dragged = { x: 0, y: 0 };
    this.pitch += this.pitchSpeed * step;
    this.yaw += this.yawSpeed * step;
  }

  private zoom(step: number): void {
    const frames = step * 60;
    this.distance = Math.min(Math.max(this.distance + this.zoomSpeed * frames, NEAREST), FARTHEST);
    this.zoomSpeed *= Math.pow(ZOOM_KEPT, frames);
  }
}

/** Stands `distance` away from the middle of the lattice and looks towards it. */
function lookThroughCentre(pitch: number, yaw: number, distance: number): View {
  const [sp, cp, sy, cy] = [Math.sin(pitch), Math.cos(pitch), Math.sin(yaw), Math.cos(yaw)];
  const forward: Vec3 = [-cp * sy, sp, cp * cy];
  return {
    eye: [-forward[0] * distance, -forward[1] * distance, -forward[2] * distance],
    axes: [[cy, 0, sy], [sp * sy, cp, -sp * cy], forward],
  };
}

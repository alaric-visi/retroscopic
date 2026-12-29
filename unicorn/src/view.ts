import { PerspectiveCamera } from 'three';
import { SUN_DIRECTION, clamp, mix, smoothstep } from './shared';

type Mutable<T> = { -readonly [K in keyof T]: T[K] };

interface Shot {
  readonly yaw: number;
  readonly pitch: number;
  readonly distance: number;
  /** Height and forward position of the point the camera looks at. */
  readonly height: number;
  readonly forward: number;
}

const SHOTS: readonly Shot[] = [
  { yaw: -1.25, pitch: 0.12, distance: 7.6, height: 1.35, forward: 0.35 },  // side, with the sea and the sun beyond
  { yaw: -0.55, pitch: 0.02, distance: 6.3, height: 1.6, forward: 0.5 },    // low, from in front
  { yaw: -1.62, pitch: -0.02, distance: 4.1, height: 0.6, forward: 0.1 },   // hooves in the water
  { yaw: -2.25, pitch: 0.46, distance: 10.5, height: 1.0, forward: 0.4 },   // high and wide
  { yaw: -2.75, pitch: 0.16, distance: 6.8, height: 1.6, forward: 0.2 },    // chasing, with the sun behind us
  { yaw: -0.98, pitch: 0.1, distance: 2.9, height: 2.3, forward: 1.55 },    // head and horn
];
const SHOT_SECONDS = 7.5;
const IDLE_SECONDS = 14; // after the last touch, before the camera moves by itself again
const PITCH_LIMITS = [-0.12, 1.25] as const, DISTANCE_LIMITS = [2.6, 22] as const;
const LOWEST = 0.28; // metres above the sand

/** The camera: cuts between shots by gliding, until someone drags, scrolls or pinches. */
export class View {
  readonly camera = new PerspectiveCamera(40, 1, 0.1, 1200);
  private shot = 0;
  private shotTime = 0;
  private idleTime = 0;
  private automatic = true;
  private readonly wanted: Mutable<Shot> = { ...SHOTS[0] };
  private readonly now: Mutable<Shot> = { ...SHOTS[0] };
  private readonly pointers = new Map<number, { x: number; y: number }>();

  constructor(private readonly surface: HTMLElement) {
    surface.addEventListener('pointerdown', event => {
      surface.setPointerCapture(event.pointerId);
      this.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      this.takeOver();
    });
    surface.addEventListener('pointermove', event => this.drag(event));
    for (const type of ['pointerup', 'pointercancel'] as const) {
      surface.addEventListener(type, event => this.pointers.delete(event.pointerId));
    }
    surface.addEventListener('wheel', event => {
      event.preventDefault();
      this.takeOver();
      this.zoom(Math.exp(event.deltaY * 0.0012));
    }, { passive: false });
  }

  fit(width: number, height: number): void {
    const aspect = width / height;
    this.camera.aspect = aspect;
    this.camera.fov = aspect < 0.8 ? 55 : 40;
    this.camera.updateProjectionMatrix();
  }

  update(dt: number, time: number): void {
    if (this.automatic) this.shotTime += dt;
    else this.idleTime += dt;
    if (this.shotTime > SHOT_SECONDS || this.idleTime > IDLE_SECONDS) this.nextShot();

    const { now, wanted, camera } = this;
    const ease = 1 - Math.exp(-dt * (this.automatic ? 0.9 : 7));
    for (const key of Object.keys(now) as (keyof Shot)[]) now[key] = mix(now[key], wanted[key], ease);

    const yaw = now.yaw + (this.automatic ? Math.sin(time * 0.13) * 0.12 : 0);
    const pitch = clamp(now.pitch, ...PITCH_LIMITS);
    const distance = now.distance * (camera.aspect < 0.8 ? 1.45 : 1);
    camera.position.set(
      Math.sin(yaw) * Math.cos(pitch) * distance,
      Math.max(LOWEST, now.height + Math.sin(pitch) * distance),
      now.forward + Math.cos(yaw) * Math.cos(pitch) * distance,
    );
    camera.lookAt(0, now.height, now.forward);
    camera.updateMatrixWorld();
  }

  /** The iris closes when the camera faces the sun, so the picture never burns out. */
  get iris(): number {
    const e = this.camera.matrixWorld.elements;
    const towardsSun = -(e[8] * SUN_DIRECTION.x + e[9] * SUN_DIRECTION.y + e[10] * SUN_DIRECTION.z);
    return mix(1.3, 0.44, smoothstep(-0.2, 0.95, towardsSun)) * mix(0.78, 1, smoothstep(-0.9, -0.1, towardsSun));
  }

  private nextShot(): void {
    this.shot = (this.shot + 1) % SHOTS.length;
    Object.assign(this.wanted, SHOTS[this.shot]);
    this.automatic = true;
    this.shotTime = this.idleTime = 0;
  }

  private takeOver(): void {
    this.automatic = false;
    this.shotTime = this.idleTime = 0;
  }

  private drag({ pointerId, clientX: x, clientY: y }: PointerEvent): void {
    const before = this.pointers.get(pointerId);
    if (!before) return;
    this.idleTime = 0;
    const other = [...this.pointers].find(([id]) => id !== pointerId)?.[1];
    if (other) {
      const gap = (p: { x: number; y: number }): number => Math.max(1, Math.hypot(p.x - other.x, p.y - other.y));
      this.zoom(gap(before) / gap({ x, y }));
    } else {
      this.wanted.yaw -= (x - before.x) * 0.006;
      this.wanted.pitch = clamp(this.wanted.pitch + (y - before.y) * 0.005, ...PITCH_LIMITS);
    }
    this.pointers.set(pointerId, { x, y });
  }

  private zoom(factor: number): void {
    this.wanted.distance = clamp(this.wanted.distance * factor, ...DISTANCE_LIMITS);
  }
}


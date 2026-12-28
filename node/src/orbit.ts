import { MathUtils, type PerspectiveCamera } from 'three';

const MIN_RADIUS = 180;
const MAX_RADIUS = 1440;
const TURN_PER_PIXEL = 0.0045;
const ZOOM_PER_NOTCH = 0.12;
const IDLE_TURN = 0.06;        // radians per second
const TAP_SLOP = 5;            // pixels a finger may slip and still be tapping

/** Drag to turn, wheel to zoom, turns by itself when left alone. */
export class Orbit {
  radius = 630;
  private theta = 0;
  private phi = Math.PI / 2.35;
  private drag: { x: number; y: number; travelled: number } | null = null;

  constructor(element: HTMLElement, onTap: (x: number, y: number) => void) {
    element.addEventListener('pointerdown', ({ isPrimary, pointerId, clientX: x, clientY: y }) => {
      if (!isPrimary) return;
      element.setPointerCapture(pointerId);
      this.drag = { x, y, travelled: 0 };
    });
    element.addEventListener('pointermove', event => {
      if (event.isPrimary) this.dragTo(event.clientX, event.clientY);
    });
    element.addEventListener('pointerup', event => {
      if (!event.isPrimary) return;
      if (this.drag && this.drag.travelled < TAP_SLOP) onTap(event.clientX, event.clientY);
      this.drag = null;
    });
    element.addEventListener('pointercancel', () => { this.drag = null; });
    element.addEventListener('wheel', event => {
      event.preventDefault();
      this.radius = MathUtils.clamp(this.radius + event.deltaY * ZOOM_PER_NOTCH, MIN_RADIUS, MAX_RADIUS);
    }, { passive: false });
  }

  update(dt: number, camera: PerspectiveCamera): void {
    if (!this.drag) this.theta += IDLE_TURN * dt;
    camera.position.setFromSphericalCoords(this.radius, this.phi, this.theta);
    camera.lookAt(0, 0, 0);
  }

  private dragTo(x: number, y: number): void {
    const { drag } = this;
    if (!drag) return;
    const dx = x - drag.x, dy = y - drag.y;
    this.theta -= dx * TURN_PER_PIXEL;
    this.phi = MathUtils.clamp(this.phi - dy * TURN_PER_PIXEL, 0.25, Math.PI - 0.25);
    this.drag = { x, y, travelled: drag.travelled + Math.hypot(dx, dy) };
  }
}

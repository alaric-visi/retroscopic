import type { Vec2 } from './renderer';

export class PointerHandler {
  #scale: number;
  #active = false;
  #pointers = new Map<number, Vec2>();
  #lastCoords: Vec2 = [0, 0];
  #moves: Vec2 = [0, 0];

  constructor(element: HTMLCanvasElement, scale: number) {
    this.#scale = scale;

    const map = (x: number, y: number): Vec2 => [x * this.#scale, element.height - y * this.#scale];
    const release = (e: PointerEvent) => {
      if (this.count === 1) this.#lastCoords = this.first;
      this.#pointers.delete(e.pointerId);
      this.#active = this.#pointers.size > 0;
    };

    element.addEventListener('pointerdown', (e) => {
      this.#active = true;
      this.#pointers.set(e.pointerId, map(e.clientX, e.clientY));
    });
    element.addEventListener('pointerup', release);
    element.addEventListener('pointerleave', release);
    element.addEventListener('pointermove', (e) => {
      if (!this.#active) return;
      this.#lastCoords = [e.clientX, e.clientY];
      this.#pointers.set(e.pointerId, map(e.clientX, e.clientY));
      this.#moves = [this.#moves[0] + e.movementX, this.#moves[1] + e.movementY];
    });
  }

  updateScale(scale: number) { this.#scale = scale; }

  reset() {
    this.#pointers.clear();
    this.#active = false;
    this.#moves = [0, 0];
  }

  get count() { return this.#pointers.size; }
  get move() { return this.#moves; }
  get coords(): number[] { return this.#pointers.size > 0 ? Array.from(this.#pointers.values()).flat() : [0, 0]; }
  get first(): Vec2 { return this.#pointers.values().next().value || this.#lastCoords; }
}

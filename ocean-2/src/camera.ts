export type Vec3 = readonly [number, number, number];

export interface Camera {
  readonly eye: Vec3;
  readonly right: Vec3;
  readonly up: Vec3;
  readonly forward: Vec3;
}

const RADIUS = 110; // metres from the point it circles
const TARGET_HEIGHT = 10;
const START = { around: 0.3, tilt: 1.33 }; // facing the sun, with the whole of it in view
const HIGHEST = 0.1; // tilt from straight up
const LOWEST = Math.PI * 0.48;
const TURN_PER_PIXEL = 0.005;
const COASTING = 0.25; // seconds for the turn to fade to a third after letting go

/** Circles a point on the sea. Dragging turns it; left alone, it sways a little. */
export class OrbitCamera {
  private around = START.around;
  private tilt = START.tilt;
  private speed = { around: 0, tilt: 0 }; // radians a second, after letting go
  private dragged = { around: 0, tilt: 0 }; // since the last frame
  private held: number | null = null;

  constructor(element: HTMLElement) {
    element.addEventListener('pointerdown', ({ pointerId, isPrimary }) => {
      if (!isPrimary) return;
      this.held = pointerId;
      element.setPointerCapture(pointerId);
      element.classList.add('turned');
    });
    element.addEventListener('pointermove', ({ pointerId, movementX, movementY }) => {
      if (pointerId !== this.held) return;
      this.dragged.around -= movementX * TURN_PER_PIXEL;
      this.dragged.tilt += movementY * TURN_PER_PIXEL;
    });
    element.addEventListener('lostpointercapture', () => { this.held = null; });
  }

  /** `elapsed` is the real time since the last call, for dragging. `seconds` is the time in the piece, for the sway. */
  advance(elapsed: number, seconds: number): Camera {
    const { speed, dragged } = this;
    if (this.held !== null && elapsed > 0) {
      const settle = 1 - Math.exp(-elapsed / 0.05);
      speed.around += (dragged.around / elapsed - speed.around) * settle;
      speed.tilt += (dragged.tilt / elapsed - speed.tilt) * settle;
      this.turn(dragged.around, dragged.tilt);
    } else {
      this.turn(dragged.around + speed.around * elapsed, dragged.tilt + speed.tilt * elapsed);
      const kept = Math.exp(-elapsed / COASTING);
      speed.around *= kept;
      speed.tilt *= kept;
    }
    dragged.around = dragged.tilt = 0;
    return orbit(this.around + 0.05 * Math.sin(seconds * 0.09), this.tilt + 0.008 * Math.sin(seconds * 0.23));
  }

  private turn(around: number, tilt: number): void {
    this.around += around;
    this.tilt = Math.min(LOWEST, Math.max(HIGHEST, this.tilt + tilt));
  }
}

function orbit(around: number, tilt: number): Camera {
  const [sin, cos] = [Math.sin(around), Math.cos(around)];
  const out = RADIUS * Math.sin(tilt);
  const height = RADIUS * Math.cos(tilt);
  const pitch = Math.atan2(TARGET_HEIGHT - height, out);
  const [climb, level] = [Math.sin(pitch), Math.cos(pitch)];
  return {
    eye: [out * sin, height, out * cos],
    right: [cos, 0, -sin],
    up: [sin * climb, level, cos * climb],
    forward: [-sin * level, climb, -cos * level],
  };
}

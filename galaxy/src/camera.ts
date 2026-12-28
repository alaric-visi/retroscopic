/** Three columns: where the camera's right, up and forward directions point in the world. */
export type Orientation = readonly [Vec3, Vec3, Vec3];
type Vec3 = readonly [x: number, y: number, z: number];

const PITCH_SPEED = -0.05; // radians per second
const YAW_SPEED = 0.025;
const FULL_TURN = 6.3; // dragging across the shorter side of the window goes all the way round

/** Circles the galaxy slowly; dragging turns the view further. */
export class OrbitCamera {
  private pitch = 0;
  private yaw = 0;

  constructor(element: HTMLElement) {
    element.addEventListener('pointermove', ({ buttons, movementX, movementY }) => {
      if (!buttons) return;
      const turnPerPixel = FULL_TURN / Math.min(window.innerWidth, window.innerHeight);
      this.pitch += movementY * turnPerPixel;
      this.yaw -= movementX * turnPerPixel;
    });
  }

  orientationAt(seconds: number): Orientation {
    return orientation(this.pitch + seconds * PITCH_SPEED, this.yaw + seconds * YAW_SPEED);
  }
}

export function orientation(pitch: number, yaw: number): Orientation {
  const [sp, cp, sy, cy] = [Math.sin(pitch), Math.cos(pitch), Math.sin(yaw), Math.cos(yaw)];
  return [
    [cy, 0, sy],
    [-sp * sy, cp, sp * cy],
    [-cp * sy, -sp, cp * cy],
  ];
}

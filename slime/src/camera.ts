/**
 * Where the slime is seen from. The world is measured in the original's units: the slime lies
 * flat in x and y, z is up, and the shorter side of the window shows about 2.2 units.
 */
export type Vec3 = readonly [number, number, number];

const HALF_VIEW = 1.1; // of the shorter side, in the middle of the picture
const DISTANCE = 4.2;
const TILT = 0.5; // radians away from looking straight down
const SWAY = 0.05; // radians, a slow drift from side to side
const TILT_SWAY = 0.03;
const TALLEST_VIEW = 2.2; // times HALF_VIEW. Beyond that a tilted camera would look towards the horizon
const MAP_MARGIN = 1.06;

export interface Camera {
  readonly eye: Vec3;
  readonly forward: Vec3;
  /** From the middle of the picture to its right and top edges, one unit in front of the eye. */
  readonly right: Vec3;
  readonly up: Vec3;
}

/** The rectangle of the world that the simulations cover. */
export interface MapArea {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

const scaled = (v: Vec3, by: number): Vec3 => [v[0] * by, v[1] * by, v[2] * by];

function cameraFrom(tilt: number, turn: number, aspect: number): Camera {
  const [sinTilt, cosTilt, sinTurn, cosTurn] = [Math.sin(tilt), Math.cos(tilt), Math.sin(turn), Math.cos(turn)];
  const forward: Vec3 = [-sinTurn * sinTilt, cosTurn * sinTilt, -cosTilt];
  const right: Vec3 = [cosTurn, sinTurn, 0];
  const up: Vec3 = [-sinTurn * cosTilt, cosTurn * cosTilt, sinTilt];
  const upward = Math.min(TALLEST_VIEW, Math.max(1, 1 / aspect)) * HALF_VIEW / DISTANCE;
  return {
    eye: scaled(forward, -DISTANCE),
    forward,
    right: scaled(right, upward * aspect),
    up: scaled(up, upward),
  };
}

export function driftingCamera(seconds: number, aspect: number): Camera {
  return cameraFrom(TILT + TILT_SWAY * Math.sin(seconds * 0.071), SWAY * Math.sin(seconds * 0.093), aspect);
}

/** Where the slime's floor is seen, for a point of the picture from -1 to 1 each way. */
export function floorPoint({ eye, forward, right, up }: Camera, across: number, upward: number): readonly [number, number] {
  const ray = forward.map((f, i) => f + right[i] * across + up[i] * upward);
  const distance = eye[2] / Math.max(-ray[2], 0.05);
  return [eye[0] + ray[0] * distance, eye[1] + ray[1] * distance];
}

/** Big enough for the whole picture wherever the camera drifts, so it only changes with the window's shape. */
export function mapArea(aspect: number): MapArea {
  const signs = [-1, 1];
  const corners = signs.flatMap(turn => signs.flatMap(tilt => {
    const camera = cameraFrom(TILT + tilt * TILT_SWAY, turn * SWAY, aspect);
    return signs.flatMap(x => signs.map(y => floorPoint(camera, x, y)));
  }));
  const xs = corners.map(([x]) => x);
  const ys = corners.map(([, y]) => y);
  const [left, right, bottom, top] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  return {
    x: (left + right) / 2,
    y: (bottom + top) / 2,
    width: (right - left) * MAP_MARGIN,
    height: (top - bottom) * MAP_MARGIN,
  };
}

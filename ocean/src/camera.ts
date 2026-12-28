export type Vec3 = readonly [number, number, number];

export interface Camera {
  readonly eye: Vec3;
  readonly right: Vec3;
  readonly up: Vec3;
  readonly forward: Vec3;
}

const EYE_HEIGHT = 3.5;
const SPEED = 1.5; // units a second
const PITCH = -0.10;

/** Skims forward over the sea, swaying like something afloat. Depends only on the time. */
export function cameraAt(seconds: number): Camera {
  const yaw = 0.13 * Math.sin(seconds * 0.11);
  const pitch = PITCH + 0.022 * Math.sin(seconds * 0.37);
  const roll = 0.035 * Math.sin(seconds * 0.45);
  const [sinYaw, cosYaw] = [Math.sin(yaw), Math.cos(yaw)];
  const [sinPitch, cosPitch] = [Math.sin(pitch), Math.cos(pitch)];
  const forward: Vec3 = [sinYaw * cosPitch, sinPitch, -cosYaw * cosPitch];
  const level: Vec3 = [cosYaw, 0, sinYaw];
  const upright: Vec3 = [-sinYaw * sinPitch, cosPitch, cosYaw * sinPitch];
  return {
    eye: [1.4 * Math.sin(seconds * 0.083), EYE_HEIGHT + 0.18 * Math.sin(seconds * 0.52), -SPEED * seconds],
    right: blend(level, Math.cos(roll), upright, Math.sin(roll)),
    up: blend(upright, Math.cos(roll), level, -Math.sin(roll)),
    forward,
  };
}

const blend = (a: Vec3, s: number, b: Vec3, t: number): Vec3 => [a[0] * s + b[0] * t, a[1] * s + b[1] * t, a[2] * s + b[2] * t];

import { Quaternion, Vector3 } from 'three';

/** Every direction is equally likely. */
export function anyDirection(): Vector3 {
  return new Vector3().setFromSphericalCoords(1, Math.acos(1 - 2 * Math.random()), Math.random() * Math.PI * 2);
}

export const anyTurn = (): Quaternion => new Quaternion().setFromAxisAngle(anyDirection(), Math.random() * Math.PI * 2);

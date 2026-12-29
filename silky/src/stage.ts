/** The part of the world that the window shows, measured at the depth where the silk hangs. */
export interface Stage {
  readonly halfWidth: number;
  readonly halfHeight: number;
}

const HALF_HEIGHT = 450;
const LEAST_HALF_WIDTH = 480; // so that the silk fits in a tall window

export function stageFor(width: number, height: number): Stage {
  const halfHeight = Math.max(HALF_HEIGHT, LEAST_HALF_WIDTH * (height / width));
  return { halfWidth: halfHeight * (width / height), halfHeight };
}

/**
 * The space everything stands in: the original's pixels in a 1440×900 window, with the origin in the
 * middle and y pointing up. A tall window gets a tall stage, and the words stand in a column.
 */
const LONG_SIDE = 1440;
const SHORT_SIDE = 900;

export interface Stage {
  readonly halfWidth: number;
  readonly halfHeight: number;
}

export function stageFor(width: number, height: number): Stage {
  const [wide, tall] = width >= height ? [LONG_SIDE, SHORT_SIDE] : [SHORT_SIDE, LONG_SIDE];
  const unitsPerPixel = Math.max(wide / width, tall / height);
  return { halfWidth: (width * unitsPerPixel) / 2, halfHeight: (height * unitsPerPixel) / 2 };
}

/** Numbers the page and the shaders both need. gl.ts writes them into every shader. */
export const COUNTS = {
  SIDE: 256, // fireflies, along each side of the square images that hold them
  GRID: 40, // cells of the light grid, along each side of the cube
  GRID_ACROSS: 8, // slices of the cube laid side by side in its image
  ALARMS: 4, // clicks still spreading at once
} as const;

export const FIREFLIES = COUNTS.SIDE ** 2;

/** What a corner of the model belongs to. The shaders colour and move each part differently. */
export const PARTS = {
  BODY: 0, SHIELD: 1, CASE: 2, EYE: 3, LIMB: 4, WING: 5,
} as const;

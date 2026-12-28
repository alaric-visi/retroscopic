/** Numbers that both the TypeScript and the shaders need. gl.ts writes them into every shader. */

/** What a surface is made of. */
export const PART = {
  TUBE: 0, SLEEVE: 1, FITTING: 2, CABLE: 3, HUB: 4, SHELL: 5, OUTER_RING: 6, INNER_RING: 7, STAY: 8,
} as const;
export type Part = (typeof PART)[keyof typeof PART];

export const CELL = 2; // between one hub and the next
export const FIELD = 1.2; // half the height of the view, one unit in front of the lens
export const SIGHT = 22; // how far the camera sees

/** In place of an axis (0, 1 or 2): this copy swells and shrinks with the balls, not the pillars. */
export const BALL_COPY = 3;

export const SHADER_CONSTANTS: Readonly<Record<string, number>> = { ...PART, CELL, FIELD, SIGHT, BALL_COPY };

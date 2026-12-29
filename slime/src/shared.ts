/** Numbers the page and the shaders both need. gl.ts writes them into every shader. */
export const COUNTS = {
  CELLS: 400, // slime mould cells, along each side of the square image that holds them
  BUBBLES: 384,
} as const;

import type { Vec3 } from './vector';

/** Every character the piece can write, in the order they are stored in the atlas. */
const CHARACTERS = ' ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.-+◊[]';
const FONT = "'Courier New', Courier, monospace";
const COLUMNS = 8;
const CELL_WIDTH = 64;
const CELL_HEIGHT = 96;
const FONT_SIZE = 76;

export const ATLAS_ROWS = Math.ceil(CHARACTERS.length / COLUMNS);
export const ATLAS_COLUMNS = COLUMNS;
const ADVANCE = 0.62; // width of a letter over its size
export const GLYPH_LAYOUT = [3, 4, 3] as const; // see glyph.vert.glsl
export const GLYPH_FLOATS = GLYPH_LAYOUT.reduce((sum, size) => sum + size, 0);

export function drawAtlas(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = COLUMNS * CELL_WIDTH;
  canvas.height = ATLAS_ROWS * CELL_HEIGHT;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Could not draw the letters');
  context.font = `bold ${FONT_SIZE}px ${FONT}`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillStyle = '#fff';
  [...CHARACTERS].forEach((character, i) => {
    const column = i % COLUMNS;
    const row = Math.floor(i / COLUMNS);
    context.fillText(character, (column + 0.5) * CELL_WIDTH, (row + 0.5) * CELL_HEIGHT);
  });
  return canvas;
}

export interface Line {
  readonly text: string;
  readonly at: Vec3;
  readonly size: number;
  readonly light: number;
  readonly heat: number;
  readonly drop?: number; // how far below `at` the line sits, on the screen
  readonly relief?: number; // depth of the letters
}

/** Collects one frame's text as instances for glyph.vert.glsl. */
export class Lettering {
  readonly data: Float32Array<ArrayBuffer>;
  count = 0;

  constructor(private readonly capacity: number) {
    this.data = new Float32Array(capacity * GLYPH_FLOATS);
  }

  clear(): void {
    this.count = 0;
  }

  /** Writes a line centred on a point in space, facing the eye. */
  write({ text, at, size, light, heat, drop = 0, relief = 0 }: Line): void {
    if (light < 0.01) return;
    [...text].forEach((character, i) => {
      const index = CHARACTERS.indexOf(character);
      if (index <= 0 || this.count === this.capacity) return;
      const across = (i - (text.length - 1) / 2) * size * ADVANCE;
      this.data.set([...at, across, -drop, size, index, light, heat, relief], this.count++ * GLYPH_FLOATS);
    });
  }
}

/** The line as it looks `seconds` into being decoded: settled on the left, still guessing on the right. */
export function decoding(text: string, seconds: number): string {
  const settled = seconds * 28;
  return [...text].map((character, i) => {
    if (i < settled || character === ' ') return character;
    return i > settled + 9 ? ' ' : CHARACTERS[1 + (Math.floor(seconds * 24) * 7 + i * 13) % 36];
  }).join('');
}

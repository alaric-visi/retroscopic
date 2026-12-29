import type { GL } from './gl';

const LENGTH = 512;
const WIDTH = 256;

/** Lengthwise veins: where each leaves the hinge and reaches the edge, from the leading edge (0) to the trailing (1). */
const VEINS = [
  { leaves: 0.22, reaches: 0.10, end: 0.97 },
  { leaves: 0.25, reaches: 0.24, end: 0.97 },
  { leaves: 0.28, reaches: 0.42, end: 0.95 },
  { leaves: 0.32, reaches: 0.63, end: 0.88 },
  { leaves: 0.36, reaches: 0.84, end: 0.72 },
  { leaves: 0.40, reaches: 0.96, end: 0.46 },
] as const;

type Pen = CanvasRenderingContext2D;

/** The trailing edge bulges, and the tip is round. */
function outline(pen: Pen): void {
  pen.beginPath();
  pen.moveTo(0, WIDTH * 0.20);
  pen.bezierCurveTo(LENGTH * 0.30, WIDTH * 0.02, LENGTH * 0.75, WIDTH * 0.01, LENGTH * 0.93, WIDTH * 0.16);
  pen.bezierCurveTo(LENGTH * 1.02, WIDTH * 0.30, LENGTH * 0.98, WIDTH * 0.62, LENGTH * 0.80, WIDTH * 0.80);
  pen.bezierCurveTo(LENGTH * 0.58, WIDTH * 1.02, LENGTH * 0.20, WIDTH * 1.04, LENGTH * 0.10, WIDTH * 0.74);
  pen.bezierCurveTo(LENGTH * 0.05, WIDTH * 0.58, LENGTH * 0.03, WIDTH * 0.46, 0, WIDTH * 0.40);
  pen.closePath();
}

function veinAt({ leaves, reaches, end }: typeof VEINS[number], part: number): readonly [number, number] {
  const x = part * end;
  return [x * LENGTH, (leaves + (reaches - leaves) * part ** 1.35 + 0.02 * Math.sin(part * 7 + reaches * 9)) * WIDTH];
}

function drawVeins(pen: Pen): void {
  pen.strokeStyle = '#f00';
  pen.lineCap = 'round';
  const line = (points: readonly (readonly [number, number])[], thick: number): void => {
    pen.lineWidth = thick;
    pen.beginPath();
    for (const [x, y] of points) pen.lineTo(x, y);
    pen.stroke();
  };
  const parts = Array.from({ length: 25 }, (_, i) => i / 24);
  for (const vein of VEINS) line(parts.map(part => veinAt(vein, part)), 4.5);
  // Cross veins make cells between them, closer together towards the tip.
  VEINS.slice(1).forEach((vein, row) => {
    for (let i = 1; i <= 9; i++) {
      const part = (i + (row % 2) * 0.45) / 10.2;
      line([veinAt(VEINS[row], part), veinAt(vein, Math.min(part + 0.03, 1))], 2.2);
    }
  });
  outline(pen);
  pen.lineWidth = 8;
  pen.stroke();
}

/** A picture of a wing: red where there are veins, green wherever there is wing. */
export function paintWing(gl: GL): WebGLTexture {
  const canvas = document.createElement('canvas');
  canvas.width = LENGTH;
  canvas.height = WIDTH;
  const pen = canvas.getContext('2d');
  if (!pen) throw new Error('Could not draw the wing');
  pen.fillStyle = '#000';
  pen.fillRect(0, 0, LENGTH, WIDTH);
  outline(pen);
  pen.fillStyle = '#0f0';
  pen.fill();
  pen.clip();
  pen.globalCompositeOperation = 'lighter'; // keeps the green under the red
  drawVeins(pen);

  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8, gl.RG, gl.UNSIGNED_BYTE, canvas);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return tex;
}

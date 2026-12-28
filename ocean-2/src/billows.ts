import type { Draw } from './draw';
import type { Picture } from './gl';
import billowsFrag from './shaders/billows.frag.glsl?raw';

const SIZE = 128;

/** A block of noise that repeats in every direction. Made once, because it is far cheaper to look up than to work out. */
export function bakeBillows(draw: Draw): Picture {
  const { gl } = draw;
  const kind = gl.TEXTURE_3D;
  const tex = gl.createTexture();
  gl.bindTexture(kind, tex);
  gl.texStorage3D(kind, Math.log2(SIZE) + 1, gl.RGBA8, SIZE, SIZE, SIZE);
  gl.texParameteri(kind, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); // it repeats past its edges by default

  const program = draw.pass(billowsFrag);
  const fb = gl.createFramebuffer();
  for (let layer = 0; layer < SIZE; layer++) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, tex, 0, layer);
    draw.fill(program, { fb, w: SIZE, h: SIZE }, {}, { uDepth: (layer + 0.5) / SIZE });
  }
  gl.deleteFramebuffer(fb);
  gl.deleteProgram(program.handle);

  const billows = { tex, kind };
  draw.shrinkCopies(billows);
  return billows;
}

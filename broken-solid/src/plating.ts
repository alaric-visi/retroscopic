import {
  LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, RGBAFormat, RGFormat, WebGLRenderTarget,
  type PixelFormat, type Texture, type WebGLRenderer,
} from 'three';
import { drawFullscreen } from './fullscreen';
import { material } from './materials';
import fullscreenVert from './shaders/fullscreen.vert.glsl?raw';
import platingFrag from './shaders/plating.frag.glsl?raw';

const SIZE = 2048;

export interface Plating {
  /** Normal xy, height, glow. */
  readonly relief: Texture;
  /** Albedo, gloss. */
  readonly finish: Texture;
}

/** Draws the armour detail once, so each frame only has to look it up. */
export function bakePlating(renderer: WebGLRenderer): Plating {
  const bake = (format: PixelFormat, defines: Record<string, string>): Texture => {
    const target = new WebGLRenderTarget(SIZE, SIZE, {
      format, wrapS: RepeatWrapping, wrapT: RepeatWrapping, magFilter: LinearFilter, minFilter: LinearMipmapLinearFilter,
      generateMipmaps: true, depthBuffer: false, anisotropy: Math.min(8, renderer.capabilities.getMaxAnisotropy()),
    });
    if (format === RGFormat) target.texture.internalFormat = 'RG8';
    const shader = material(fullscreenVert, platingFrag, { uTexel: { value: 1 / SIZE } }, { defines, depthTest: false });
    drawFullscreen(renderer, shader, target);
    shader.dispose();
    return target.texture;
  };
  return { relief: bake(RGBAFormat, {}), finish: bake(RGFormat, { BAKE_FINISH: '' }) };
}

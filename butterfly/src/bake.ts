import {
  ClampToEdgeWrapping, DataTexture, FloatType, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, RGBAFormat,
  UnsignedByteType, Vector2, Vector4, WebGLRenderTarget, type Texture, type WebGLRenderer, type WebGLRenderTargetOptions,
} from 'three';
import { drawFullscreen } from './fullscreen';
import { material, type Uniforms } from './materials';
import fieldFrag from './shaders/bake-field.frag.glsl?raw';
import scalesFrag from './shaders/bake-scales.frag.glsl?raw';
import wingFrag from './shaders/bake-wing.frag.glsl?raw';
import fullscreenVert from './shaders/fullscreen.vert.glsl?raw';
import { outlineCurve, onPlan, veinCurves, wingBounds } from './wing-shape';
import type { Point, WingPlan } from './wings';

const TEXELS_PER_UNIT = 560;
const FIELD_SCALE = 0.5;        // distances are smooth, so half size is plenty
const SCALE_TILE = 1024;
const PATH_POINTS = 64;
const BORDER_WIDTH = 0.13;
const NO_INSET = 9;             // wider than any wing, so it never applies

/** Surface detail drawn once at start-up, so each frame only has to look it up. */
export interface WingArt {
  /** Normal xy, height, glow. */
  readonly relief: Texture;
  /** Brightness, gloss, how much light shines through, scale strength. */
  readonly pattern: Texture;
  /** Maps a pattern position to texture coordinates: offset, then scale. */
  readonly mapping: Vector4;
}

export function bakeWing(renderer: WebGLRenderer, plan: WingPlan): WingArt {
  const { min, size } = wingBounds(plan);
  const texels = size.clone().multiplyScalar(TEXELS_PER_UNIT).round();
  const paths = pathTexture(plan);
  const bounds = { uBounds: { value: new Vector4(min.x, min.y, size.x, size.y) } };

  const field = bake(renderer, texels.clone().multiplyScalar(FIELD_SCALE).round(), fieldFrag, { ...bounds, uPaths: { value: paths } }, {
    type: renderer.extensions.has('EXT_color_buffer_float') ? HalfFloatType : UnsignedByteType,
    minFilter: LinearFilter, generateMipmaps: false,
  });
  const mark = ([x, y]: Point, rx: number, ry: number): Vector4 => {
    const centre = onPlan(plan, x, y);
    return new Vector4(centre.x, centre.y, rx, ry);
  };
  const spots = plan.rows.flatMap(row => row.spots.map(([x, y, rx, ry]) => mark([x, y], rx, ry)));
  const { centre, radius } = plan.eyespot ?? { centre: [0, 0], radius: 0 } as const;
  const uniforms: Uniforms = {
    ...bounds, uField: { value: field.texture }, uSpots: { value: spots }, uEyespot: { value: mark(centre, radius, radius) },
    uInset: { value: plan.fieldShows ? BORDER_WIDTH : NO_INSET },
  };
  const defines = { SPOT_COUNT: spots.length };
  const relief = bake(renderer, texels, wingFrag, uniforms, {}, { ...defines, BAKE_RELIEF: '' });
  const pattern = bake(renderer, texels, wingFrag, uniforms, {}, defines);
  field.dispose();
  paths.dispose();
  return {
    relief: relief.texture, pattern: pattern.texture,
    mapping: new Vector4(-min.x / size.x, -min.y / size.y, 1 / size.x, 1 / size.y),
  };
}

/** One small tile of overlapping scales that repeats without a seam. Normal xy, brightness, height. */
export function bakeScales(renderer: WebGLRenderer): Texture {
  const size = new Vector2(SCALE_TILE, SCALE_TILE);
  return bake(renderer, size, scalesFrag, {}, { wrapS: RepeatWrapping, wrapT: RepeatWrapping }).texture;
}

function bake(
  renderer: WebGLRenderer, { x, y }: Vector2, fragment: string, uniforms: Uniforms,
  options: WebGLRenderTargetOptions, defines: Record<string, unknown> = {},
): WebGLRenderTarget {
  const target = new WebGLRenderTarget(x, y, {
    format: RGBAFormat, wrapS: ClampToEdgeWrapping, wrapT: ClampToEdgeWrapping, magFilter: LinearFilter,
    minFilter: LinearMipmapLinearFilter, generateMipmaps: true, depthBuffer: false,
    anisotropy: Math.min(8, renderer.capabilities.getMaxAnisotropy()), ...options,
  });
  const shader = material(fullscreenVert, fragment, uniforms, { defines, depthTest: false });
  drawFullscreen(renderer, shader, target);
  shader.dispose();
  return target;
}

/** The curves as a texture, one per row: outline, field, highlight, then the veins. */
function pathTexture(plan: WingPlan): DataTexture {
  const closed = [plan.outline, plan.field, plan.highlight].map(outline =>
    outline ? outlineCurve(plan, outline).getSpacedPoints(PATH_POINTS).slice(1) : nowhere());
  const veins = veinCurves(plan, [...plan.veins, ...plan.crossVeins]).map(vein => vein.getSpacedPoints(PATH_POINTS - 1));
  const rows = [...closed, ...veins];
  const texels = rows.flatMap(points => points.flatMap(({ x, y }) => [x, y, 0, 0]));
  return new DataTexture(new Float32Array(texels), PATH_POINTS, rows.length, RGBAFormat, FloatType);
}

/** Stands in for a missing shape: every point is far outside it. */
const nowhere = (): Vector2[] => Array.from({ length: PATH_POINTS }, () => new Vector2(-9, -9));

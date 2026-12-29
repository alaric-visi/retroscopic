import { DataTexture, GLSL3, ShaderMaterial, type IUniform, type ShaderMaterialParameters, type Texture } from 'three';
import common from './shaders/common.glsl?raw';
import lighting from './shaders/lighting.glsl?raw';
import { SUN_DIRECTION, WORLD_LENGTH } from './shared';
import { shoreGlsl } from './shoreline';

export type Uniforms = Record<string, IUniform>;

const empty: Texture = new DataTexture(new Uint8Array(4), 1, 1);

/** Values every shader can see. Setting one here updates them all. */
export const world = {
  uTime: { value: 0 },
  uScroll: { value: 0 },
  uSun: { value: SUN_DIRECTION },
  uNoise: { value: empty },
  uSky: { value: empty },
  uShadow: { value: null as Texture | null },
  uShadowMatrix: { value: null as unknown },
  uMirror: { value: empty },
  uSceneSize: { value: [1, 1] as [number, number] },
  /** Where the horn's light is, and how strong. */
  uHorn: { value: null as unknown },
} satisfies Uniforms;

const shared = `#define WORLD_LENGTH ${WORLD_LENGTH.toFixed(1)}\n${common}\n${shoreGlsl}`;

export function material(vertex: string, fragment: string, uniforms: Uniforms = {}, options: ShaderMaterialParameters = {}): ShaderMaterial {
  return new ShaderMaterial({
    glslVersion: GLSL3,
    vertexShader: `${shared}\n${vertex}`,
    fragmentShader: `${shared}\n${fragment}`,
    uniforms: { ...world, ...uniforms },
    ...options,
  });
}

/** For things that receive sunlight, shadows and reflections. */
export const litMaterial: typeof material = (vertex, fragment, uniforms, options) =>
  material(`${lighting}\n${vertex}`, `${lighting}\n${fragment}`, uniforms, options);

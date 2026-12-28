import { CustomBlending, GLSL3, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, type IUniform, type ShaderMaterialParameters } from 'three';
import common from './shaders/common.glsl?raw';
import lighting from './shaders/lighting.glsl?raw';
import shard from './shaders/shard.glsl?raw';
import shardVert from './shaders/shard.vert.glsl?raw';

export type Uniforms = Record<string, IUniform>;

/** Adds light without hiding anything. */
export const GLOWING: ShaderMaterialParameters = {
  transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneFactor,
};
/** Adds light and hides what is behind it by its alpha. */
export const GLASSY: ShaderMaterialParameters = { ...GLOWING, blendDst: OneMinusSrcAlphaFactor };

/** Uniform objects are shared, not copied, so setting one value updates every material using it. */
export function material(vertex: string, fragment: string, uniforms: Uniforms, options: ShaderMaterialParameters = {}): ShaderMaterial {
  return new ShaderMaterial({
    glslVersion: GLSL3,
    vertexShader: `${common}\n${vertex}`,
    fragmentShader: `${common}\n${fragment}`,
    uniforms,
    ...options,
  });
}

/** For surfaces that belong to one shard: they read its corners and are lit by its lamps. */
export const shardMaterial: typeof material = (vertex, fragment, uniforms, options) =>
  material(`${shard}\n${shardVert}\n${vertex}`, `${lighting}\n${fragment}`, uniforms, options);

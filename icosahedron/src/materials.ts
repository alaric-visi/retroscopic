import { GLSL3, ShaderMaterial, type IUniform, type ShaderMaterialParameters } from 'three';
import common from './shaders/common.glsl?raw';
import detail from './shaders/detail.glsl?raw';
import lighting from './shaders/lighting.glsl?raw';

export type Uniforms = Record<string, IUniform>;

/** Fragment shaders of things that receive light. */
export const lit = (fragment: string): string => `${lighting}\n${fragment}`;

/** Uniform objects are shared, not copied, so setting one value updates every material using it. */
export function material(vertex: string, fragment: string, uniforms: Uniforms, options: ShaderMaterialParameters = {}): ShaderMaterial {
  return new ShaderMaterial({
    glslVersion: GLSL3,
    vertexShader: `${common}\n${vertex}`,
    fragmentShader: `${common}\n${detail}\n${fragment}`,
    uniforms,
    ...options,
  });
}

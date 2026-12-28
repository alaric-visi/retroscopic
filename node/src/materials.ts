import { CustomBlending, GLSL3, OneFactor, ShaderMaterial, type IUniform, type ShaderMaterialParameters } from 'three';
import common from './shaders/common.glsl?raw';

export type Uniforms = Record<string, IUniform>;

/** Adds light without hiding anything. */
export const GLOWING: ShaderMaterialParameters = {
  transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneFactor,
};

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

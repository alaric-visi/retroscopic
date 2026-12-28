import {
  BackSide, BoxGeometry, CubeCamera, LinearFilter, LinearMipmapLinearFilter, Mesh, Scene, WebGLCubeRenderTarget,
  type Texture, type WebGLRenderer,
} from 'three';
import { material } from './materials';
import courtyardFrag from './shaders/courtyard.frag.glsl?raw';
import courtyardVert from './shaders/courtyard.vert.glsl?raw';

const SIZE = 512;

/** Draws the surroundings that glass and metal reflect. Runs once; blurrier mip levels serve rougher surfaces. */
export function bakeCourtyard(renderer: WebGLRenderer): Texture {
  const target = new WebGLCubeRenderTarget(SIZE, {
    generateMipmaps: true, magFilter: LinearFilter, minFilter: LinearMipmapLinearFilter, depthBuffer: false,
  });
  const walls = new Mesh(new BoxGeometry(2, 2, 2), material(courtyardVert, courtyardFrag, {}, { side: BackSide, depthTest: false }));
  const scene = new Scene();
  scene.add(walls);
  new CubeCamera(0.1, 10, target).update(renderer, scene);
  walls.geometry.dispose();
  walls.material.dispose();
  return target.texture;
}

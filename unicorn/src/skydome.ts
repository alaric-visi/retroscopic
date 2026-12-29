import { BackSide, Mesh, SphereGeometry } from 'three';
import { material } from './materials';
import skydomeFrag from './shaders/skydome.frag.glsl?raw';
import skydomeVert from './shaders/skydome.vert.glsl?raw';

/** Drawn last of the solid things, so it only costs the pixels where sky shows. */
export function createSky(): Mesh {
  const sky = new Mesh(new SphereGeometry(1, 48, 24), material(skydomeVert, skydomeFrag, {}, { side: BackSide, depthWrite: false }));
  sky.frustumCulled = false;
  sky.renderOrder = 10;
  return sky;
}

import {
  BufferGeometry, Camera, Float32BufferAttribute, Mesh, type Material, type WebGLRenderer, type WebGLRenderTarget,
} from 'three';

/** One triangle that covers the whole screen. */
export const triangle = new BufferGeometry().setAttribute('position', new Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
const mesh = new Mesh(triangle);
mesh.frustumCulled = false;
const camera = new Camera();

/** Runs a fragment shader over every pixel of `target`, or of the canvas when it is null. */
export function drawFullscreen(renderer: WebGLRenderer, material: Material, target: WebGLRenderTarget | null): void {
  mesh.material = material;
  renderer.setRenderTarget(target);
  renderer.render(mesh, camera);
}

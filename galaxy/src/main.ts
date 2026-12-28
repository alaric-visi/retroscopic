import { OrbitCamera } from './camera';
import { createContext } from './gl';
import { Quality, displayRatio } from './quality';
import { Renderer } from './renderer';
import galaxySource from './shaders/galaxy.glsl?raw';

const LONGEST_STEP_MS = 50; // a hidden tab resumes where it left off

const canvas = element('canvas', HTMLCanvasElement);
const status = element('webgl-status', HTMLElement);

function element<T extends HTMLElement>(id: string, type: new () => T): T {
  const found = document.getElementById(id);
  if (!(found instanceof type)) throw new Error(`#${id} is missing`);
  return found;
}

function fail(message: string): void {
  status.textContent = message;
  status.className = 'error';
}

function start(): void {
  const gl = createContext(canvas);
  if (!gl) {
    fail('❌ WebGL2 with half-float textures is required');
    return;
  }
  try {
    const renderer = new Renderer(gl, galaxySource);
    run(gl, renderer);
    status.remove();
  } catch (error) {
    console.error(error);
    fail('⚠️ The shaders did not compile on this graphics chip');
  }
}

function run(gl: WebGL2RenderingContext, renderer: Renderer): void {
  const camera = new OrbitCamera(canvas);
  const quality = new Quality();
  let seconds = 0;
  let last = performance.now();

  const frame = (): void => {
    if (gl.isContextLost()) return;
    const now = performance.now();
    const elapsed = now - last;
    last = now;
    seconds += Math.min(elapsed, LONGEST_STEP_MS) / 1000;

    quality.record(elapsed);
    fitToWindow();
    renderer.resize(canvas.width, canvas.height, quality.sceneScale(canvas.width, canvas.height));
    renderer.render(seconds, camera.orientationAt(seconds));
    requestAnimationFrame(frame);
  };

  // A GPU reset (more likely when memory is tight) would otherwise leave a dead canvas.
  canvas.addEventListener('webglcontextlost', event => event.preventDefault());
  canvas.addEventListener('webglcontextrestored', () => location.reload());
  requestAnimationFrame(frame);
}

function fitToWindow(): void {
  const cssWidth = Math.max(1, window.innerWidth);
  const cssHeight = Math.max(1, window.innerHeight);
  const ratio = displayRatio(cssWidth, cssHeight, window.devicePixelRatio || 1);
  const width = Math.max(1, Math.floor(cssWidth * ratio));
  const height = Math.max(1, Math.floor(cssHeight * ratio));
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
}

start();

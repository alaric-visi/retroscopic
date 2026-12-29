import { lightOver, placeUnder, viewFrom } from './camera';
import { createContext, type GL } from './gl';
import { Creature } from './pose';
import { Quality, displayRatio } from './quality';
import { Renderer } from './renderer';
import { Visitor } from './visitor';

const LONGEST_STEP_MS = 50; // a hidden tab resumes where it left off
const CALM_PACE = 0.15;     // speed for people who ask their system for less motion

function start(canvas: HTMLCanvasElement): void {
  const gl = createContext(canvas);
  if (!gl) {
    showNotice('This piece needs WebGL2 with half-float textures.');
    return;
  }
  // A GPU reset (more likely when memory is tight) would otherwise leave a dead canvas.
  canvas.addEventListener('webglcontextlost', event => event.preventDefault());
  canvas.addEventListener('webglcontextrestored', () => location.reload());
  try {
    run(canvas, gl, new Renderer(gl));
  } catch (error) {
    if (gl.isContextLost()) return; // the page reloads when it comes back
    console.error(error);
    showNotice('This graphics chip could not run the piece.');
  }
}

function run(canvas: HTMLCanvasElement, gl: GL, renderer: Renderer): void {
  const quality = new Quality();
  const visitor = new Visitor(canvas);
  const creature = new Creature();
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let seconds = 0;
  let last = performance.now();

  const frame = (): void => {
    if (gl.isContextLost()) return;
    const now = performance.now();
    const elapsed = now - last;
    const step = Math.min(elapsed, LONGEST_STEP_MS) / 1000 * (calm.matches ? CALM_PACE : 1);
    last = now;
    seconds += step;

    quality.record(elapsed);
    fitToWindow(canvas);
    renderer.resize(canvas.width, canvas.height, quality.sceneScale(canvas.width, canvas.height));

    visitor.advance(seconds, step);
    const aspect = canvas.width / canvas.height;
    const view = viewFrom(visitor.yaw, visitor.pitch, aspect);
    const finger = placeUnder(view, visitor.finger, aspect);
    const pose = creature.advance(seconds, step, finger);
    renderer.render({ seconds, view, pose, finger, light: lightOver(view, visitor.light) });
    requestAnimationFrame(frame);
  };

  frame(); // the first one runs here, so that start() can report a failure
}

function fitToWindow(canvas: HTMLCanvasElement): void {
  const cssWidth = Math.max(1, window.innerWidth);
  const cssHeight = Math.max(1, window.innerHeight);
  const ratio = displayRatio(cssWidth, cssHeight, window.devicePixelRatio || 1);
  const width = Math.max(1, Math.floor(cssWidth * ratio));
  const height = Math.max(1, Math.floor(cssHeight * ratio));
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
}

function showNotice(message: string): void {
  const notice = document.createElement('p');
  notice.className = 'notice';
  notice.textContent = message;
  document.body.replaceChildren(notice);
}

const canvas = document.getElementById('canvas');
if (!(canvas instanceof HTMLCanvasElement)) throw new Error('#canvas is missing');
start(canvas);

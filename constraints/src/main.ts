import { createContext } from './gl';
import { Quality, displayRatio } from './quality';
import { Renderer } from './renderer';

const LONGEST_STEP_MS = 50; // a hidden tab resumes where it left off

function start(canvas: HTMLCanvasElement): void {
  const gl = createContext(canvas);
  if (!gl) {
    document.body.innerHTML = '<p class="notice">WebGL2 is required for this piece.</p>';
    return;
  }

  const renderer = new Renderer(gl);
  const quality = new Quality();
  let seconds = 0;
  let last = performance.now();

  const frame = (): void => {
    if (gl.isContextLost()) return;
    const now = performance.now();
    const elapsed = now - last;
    const step = Math.min(elapsed, LONGEST_STEP_MS) / 1000;
    last = now;
    seconds += step;

    quality.record(elapsed);
    fitToWindow(canvas);
    renderer.resize(canvas.width, canvas.height, quality.sceneScale(canvas.width, canvas.height));
    renderer.render(seconds, step);
    requestAnimationFrame(frame);
  };

  // A GPU reset (more likely when memory is tight) would otherwise leave a dead canvas.
  canvas.addEventListener('webglcontextlost', event => event.preventDefault());
  canvas.addEventListener('webglcontextrestored', () => location.reload());
  requestAnimationFrame(frame);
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

const canvas = document.getElementById('phiCanvas');
if (!(canvas instanceof HTMLCanvasElement)) throw new Error('Canvas #phiCanvas is missing');
start(canvas);

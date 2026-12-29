import { Finger } from './finger';
import { createContext, type GL } from './gl';
import { Quality, displayRatio } from './quality';
import { Renderer } from './renderer';

const LONGEST_STEP_MS = 50; // a hidden tab resumes where it left off

function start(canvas: HTMLCanvasElement): void {
  const gl = createContext(canvas);
  if (!gl) {
    showNotice('This piece needs WebGL2 with floating-point images.');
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
  const finger = followedFinger(canvas);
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
    finger.advance(step);
    fitToWindow(canvas);
    renderer.resize(canvas.width, canvas.height, quality.sceneScale(canvas.width, canvas.height), quality.detail);
    renderer.render({ seconds, step, finger });
    requestAnimationFrame(frame);
  };

  frame(); // the first one runs here, so that start() can report a failure
}

function followedFinger(canvas: HTMLCanvasElement): Finger {
  const finger = new Finger();
  canvas.addEventListener('pointermove', event => finger.move(event));
  canvas.addEventListener('pointerdown', event => finger.press(event));
  canvas.addEventListener('pointerup', event => event.pointerType === 'mouse' ? finger.release() : finger.leave());
  canvas.addEventListener('pointercancel', () => finger.leave());
  canvas.addEventListener('pointerleave', () => finger.leave());
  return finger;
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

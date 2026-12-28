import { createContext } from './gl';
import { Interaction } from './interaction';
import { Quality, displayRatio } from './quality';
import { Renderer } from './renderer';

const MAX_FRAME_SECONDS = 0.05;

function start(canvas: HTMLCanvasElement): void {
  const gl = createContext(canvas);
  if (!gl) {
    document.body.innerHTML = '<div style="color:#fff;font-family:sans-serif;padding:40px;">WebGL2 is required for this piece.</div>';
    return;
  }

  const renderer = new Renderer(gl);
  const interaction = new Interaction(canvas);
  const quality = new Quality();
  const startedAt = performance.now();
  let last = startedAt;

  const frame = (): void => {
    if (gl.isContextLost()) return;
    const now = performance.now();
    const elapsed = now - last;
    const dt = Math.min(elapsed / 1000, MAX_FRAME_SECONDS);
    const time = (now - startedAt) / 1000;
    last = now;

    quality.record(elapsed);
    interaction.update(time, dt);
    fitToWindow(canvas);
    renderer.resize(canvas.width, canvas.height, quality.sceneScale(canvas.width, canvas.height));
    renderer.render(time, dt, interaction);
    requestAnimationFrame(frame);
  };

  // A GPU reset (more likely when memory is tight) would otherwise leave a dead canvas.
  canvas.addEventListener('webglcontextlost', e => e.preventDefault());
  canvas.addEventListener('webglcontextrestored', () => location.reload());
  requestAnimationFrame(frame);
}

function fitToWindow(canvas: HTMLCanvasElement): void {
  const cssWidth = Math.max(1, window.innerWidth), cssHeight = Math.max(1, window.innerHeight);
  const ratio = displayRatio(cssWidth, cssHeight, window.devicePixelRatio || 1);
  const w = Math.max(1, Math.floor(cssWidth * ratio));
  const h = Math.max(1, Math.floor(cssHeight * ratio));
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;
}

const canvas = document.getElementById('c');
if (!(canvas instanceof HTMLCanvasElement)) throw new Error('Canvas #c is missing');
start(canvas);

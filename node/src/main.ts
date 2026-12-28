import { Vector2, WebGLRenderer } from 'three';
import { Network } from './network';
import { Orbit } from './orbit';
import { Pipeline } from './pipeline';
import { Quality, displayRatio } from './quality';
import { Stage } from './stage';

const LONGEST_STEP_MS = 50; // a hidden tab resumes where it left off
const CALM_PACE = 0.15;     // speed for people who ask their system for less motion
const TAP_BURST = 0.16;     // share of links cut by tapping empty space

function start(container: HTMLElement): void {
  const renderer = createRenderer();
  if (!renderer) {
    container.textContent = 'This piece needs WebGL2.';
    return;
  }
  const canvas = renderer.domElement;
  container.appendChild(canvas);

  const network = new Network();
  const stage = new Stage(network);
  const pipeline = new Pipeline(renderer, stage);
  const quality = new Quality();
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const orbit = new Orbit(canvas, (x, y) => {
    const { innerWidth: width, innerHeight: height } = window;
    const cell = stage.cellAt(new Vector2(x / width * 2 - 1, 1 - y / height * 2), width, height);
    if (cell === null) network.cutSome(TAP_BURST);
    else network.excite(cell);
  });

  const fitToWindow = (): void => {
    const width = Math.max(1, window.innerWidth), height = Math.max(1, window.innerHeight);
    renderer.setPixelRatio(displayRatio(width, height, window.devicePixelRatio || 1));
    renderer.setSize(width, height);
  };
  fitToWindow();
  window.addEventListener('resize', fitToWindow);

  let seconds = 0, last = performance.now();
  renderer.setAnimationLoop(() => {
    const now = performance.now(), elapsed = now - last;
    last = now;
    const step = Math.min(elapsed, LONGEST_STEP_MS) / 1000 * (calm.matches ? CALM_PACE : 1);
    seconds += step;
    quality.record(elapsed);
    const scale = quality.sceneScale(canvas.width, canvas.height);
    pipeline.resize(canvas.width * scale, canvas.height * scale);
    network.update(seconds, step);
    orbit.update(step, stage.camera);
    stage.update(seconds, canvas.width / canvas.height, canvas.height * scale, quality.detail);
    pipeline.render();
  });

  // A GPU reset (more likely when memory is tight) would otherwise leave a dead canvas.
  canvas.addEventListener('webglcontextrestored', () => location.reload());
}

function createRenderer(): WebGLRenderer | null {
  try {
    const renderer = new WebGLRenderer({ antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
    return renderer.capabilities.isWebGL2 ? renderer : null;
  } catch {
    return null; // three throws when the browser has no WebGL at all
  }
}

const container = document.getElementById('container');
if (!container) throw new Error('#container is missing');
start(container);

import { WebGLRenderer } from 'three';
import { bakeCourtyard } from './courtyard';
import { Pipeline } from './pipeline';
import { Quality, displayRatio } from './quality';
import { Stage } from './stage';

const LONGEST_STEP_MS = 50; // a hidden tab resumes where it left off
const CALM_PACE = 0.15;     // speed for people who ask their system for less motion

function start(container: HTMLElement): void {
  const renderer = createRenderer();
  if (!renderer) {
    container.textContent = 'This piece needs WebGL2.';
    return;
  }
  const canvas = renderer.domElement;
  container.appendChild(canvas);

  const stage = new Stage(bakeCourtyard(renderer));
  const pipeline = new Pipeline(renderer, stage);
  const quality = new Quality();
  const calm = matchMedia('(prefers-reduced-motion: reduce)');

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
    seconds += Math.min(elapsed, LONGEST_STEP_MS) / 1000 * (calm.matches ? CALM_PACE : 1);
    quality.record(elapsed);
    const scale = quality.sceneScale(canvas.width, canvas.height);
    pipeline.resize(canvas.width * scale, canvas.height * scale);
    stage.update(seconds, canvas.width / canvas.height, canvas.height * scale);
    pipeline.render(seconds);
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

const container = document.getElementById('stage');
if (!container) throw new Error('#stage is missing');
start(container);

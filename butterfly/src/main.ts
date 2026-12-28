import { WebGLRenderer } from 'three';
import { Pipeline } from './pipeline';
import { Quality, displayRatio } from './quality';
import { Stage } from './stage';

const MAX_FRAME_SECONDS = 0.05;

function start(container: HTMLElement): void {
  const renderer = new WebGLRenderer({ antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
  if (!renderer.capabilities.isWebGL2) {
    container.textContent = 'WebGL2 is required for this piece.';
    return;
  }
  const canvas = renderer.domElement;
  container.appendChild(canvas);

  const pipeline = new Pipeline(renderer);
  const stage = new Stage(renderer);
  const quality = new Quality();

  const pageSize = () => ({ width: Math.max(1, window.innerWidth), height: Math.max(1, window.innerHeight) });
  const fitToWindow = (): void => {
    const { width, height } = pageSize();
    renderer.setPixelRatio(displayRatio(width, height, window.devicePixelRatio || 1));
    renderer.setSize(width, height);
  };
  fitToWindow();
  window.addEventListener('resize', fitToWindow);

  const startedAt = performance.now();
  let last = startedAt;
  renderer.setAnimationLoop(() => {
    const now = performance.now(), elapsed = now - last, time = (now - startedAt) / 1000;
    last = now;
    quality.record(elapsed);
    const scale = quality.sceneScale(canvas.width, canvas.height);
    const { width, height } = pageSize();
    pipeline.resize(canvas.width * scale, canvas.height * scale);
    stage.fit(width, height, canvas.height * scale);
    stage.update(time);
    pipeline.render(stage, time, Math.min(elapsed / 1000, MAX_FRAME_SECONDS));
  });

  // A GPU reset (more likely when memory is tight) would otherwise leave a dead canvas.
  canvas.addEventListener('webglcontextrestored', () => location.reload());
}

const container = document.getElementById('stage');
if (!container) throw new Error('#stage is missing');
start(container);

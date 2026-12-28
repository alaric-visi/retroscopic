import { OrbitCamera } from './camera';
import { Editor } from './editor';
import { createContext } from './gl';
import { Quality, displayRatio } from './quality';
import { Renderer } from './renderer';
import galaxySource from './shaders/galaxy.glsl?raw';

const LONGEST_STEP_MS = 50; // a hidden tab resumes where it left off
const EDIT_DELAY_MS = 1000; // recompile once typing pauses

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
    connectEditor(renderer);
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

/** Ctrl/Cmd+L shows the galaxy's source. Changes appear once typing pauses. */
function connectEditor(renderer: Renderer): void {
  const textarea = element('codeEditor', HTMLTextAreaElement);
  const editor = new Editor(textarea, element('error', HTMLElement), element('indicator', HTMLElement));
  editor.text = galaxySource;

  let timer = 0;
  textarea.addEventListener('input', () => {
    clearTimeout(timer);
    timer = window.setTimeout(() => {
      try {
        renderer.setGalaxy(editor.text);
        editor.clearError();
      } catch (error) {
        editor.setError(`Shader error – still showing the last version that worked.\n${(error as Error).message}`);
      }
    }, EDIT_DELAY_MS);
  });

  window.addEventListener('keydown', (event) => {
    if (event.key !== 'l' || !(event.ctrlKey || event.metaKey)) return;
    event.preventDefault();
    editor.hidden = !editor.hidden;
  });
}

start();

import { Editor } from './editor';
import { PointerHandler } from './pointer-handler';
import { Renderer } from './renderer';
import fallbackSource from './shaders/fallback.frag.glsl?raw';
import mainSource from './shaders/galaxy.frag.glsl?raw';
import { MemoryStore, Store, type ShaderStore } from './store';

let editMode = false;
let resolution = 0.5;
const renderDelay = 1000;
const shaderId = 'oggKrGW-retroscope';

let dpr = Math.max(1, resolution * window.devicePixelRatio);
let frm: number;

const canvas = document.getElementById('canvas') as HTMLCanvasElement;
const codeEditor = document.getElementById('codeEditor') as HTMLTextAreaElement;
const errorEl = document.getElementById('error')!;
const indicator = document.getElementById('indicator')!;
const statusEl = document.getElementById('webgl-status')!;

const renderer = new Renderer(canvas, dpr, fallbackSource);
const pointers = new PointerHandler(canvas, dpr);
const editor = new Editor(codeEditor, errorEl, indicator);
const store = createStore();

function createStore(): ShaderStore {
  try {
    return new Store(window.location.href);
  } catch {
    console.warn('localStorage not available, using in-memory store');
    return new MemoryStore();
  }
}

function setStatus(msg: string, type: '' | 'ok' | 'error' = '') {
  statusEl.textContent = msg;
  statusEl.className = type;
  if (type === 'ok') {
    setTimeout(() => {
      statusEl.classList.add('fade');
      setTimeout(() => { statusEl.style.display = 'none'; }, 500);
    }, 1500);
  }
}

function resize() {
  canvas.width = window.innerWidth * dpr;
  canvas.height = window.innerHeight * dpr;
  renderer.updateScale(dpr);
}

function toggleView(show = !editMode) {
  editMode = show;
  editor.hidden = !editMode;
  if (editMode) editor.focus();
}

function setResolution(scale: number) {
  resolution = scale;
  dpr = Math.max(1, resolution * window.devicePixelRatio);
  pointers.updateScale(dpr);
  resize();
}

function loop(now: number) {
  if (renderer.isReady()) {
    renderer.updateMouse(pointers.first);
    renderer.updatePointerCount(pointers.count);
    renderer.updatePointerCoords(pointers.coords);
    renderer.updateMove(pointers.move);
    renderer.render(now);
  }
  frm = requestAnimationFrame(loop);
}

/** Recompile whatever is in the editor, falling back to the plain gradient if it fails. */
function renderThis() {
  editor.clearError();
  store.putShaderSource(shaderId, editor.text);

  const error = renderer.test(editor.text);
  if (error) {
    editor.setError('Shader error – using fallback.\n' + error);
    renderer.useFallback();
  } else {
    renderer.updateShader(editor.text);
    editor.clearError();
  }
  cancelAnimationFrame(frm);
  loop(0);
}

function debounce(fn: () => void, delay: number) {
  let timer: number | undefined;
  return () => {
    clearTimeout(timer);
    timer = window.setTimeout(fn, delay);
  };
}

function init() {
  resize();

  if (!renderer.gl) {
    setStatus('❌ WebGL2 not supported', 'error');
    return;
  }

  editor.text = mainSource;

  const error = renderer.test(mainSource);
  if (error) {
    console.warn('Main shader failed, using fallback:', error);
    editor.setError('⚠️ Main shader failed – using fallback gradient.\n' + error);
    renderer.updateShader(fallbackSource);
    setStatus('⚠️ Using fallback shader', 'error');
  } else {
    renderer.updateShader(mainSource);
    statusEl.style.display = 'none';
  }

  toggleView(editMode);
  setResolution(resolution);

  canvas.addEventListener('shader-error', (e) => {
    editor.setError((e as CustomEvent<string>).detail);
  });
  codeEditor.addEventListener('input', debounce(renderThis, renderDelay));

  loop(0);

  window.addEventListener('resize', resize);
  window.addEventListener('keydown', (e) => {
    if (e.key === 'l' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      toggleView();
    }
  });
}

window.addEventListener('load', init);

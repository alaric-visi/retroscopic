import vertSrc from './shaders/vertex.glsl?raw';
import fragSrc from './shaders/fragment.glsl?raw';

const canvas = document.getElementById('gl') as HTMLCanvasElement;
function getContext(): WebGLRenderingContext {
  const context = canvas.getContext('webgl');
  if (!context) {
    document.body.innerHTML = '<p style="color:#fff;padding:40px;font-family:sans-serif">WebGL not available in this browser.</p>';
    throw new Error('WebGL is not available');
  }
  return context;
}
const gl = getContext();

function resize() {
  const scale = 0.6; // internal render scale — canvas stays full size on screen, just fewer pixels to raymarch
  canvas.width = Math.round(innerWidth * scale);
  canvas.height = Math.round(innerHeight * scale);
  canvas.style.width = innerWidth + 'px';
  canvas.style.height = innerHeight + 'px';
  gl.viewport(0, 0, canvas.width, canvas.height);
}
window.addEventListener('resize', resize);
resize();

function compile(src: string, type: number): WebGLShader {
  const s = gl.createShader(type)!;
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if(!gl.getShaderParameter(s, gl.COMPILE_STATUS)){
    console.error(gl.getShaderInfoLog(s));
  }
  return s;
}
const prog = gl.createProgram();
gl.attachShader(prog, compile(vertSrc, gl.VERTEX_SHADER));
gl.attachShader(prog, compile(fragSrc, gl.FRAGMENT_SHADER));
gl.linkProgram(prog);
if(!gl.getProgramParameter(prog, gl.LINK_STATUS)){
  console.error(gl.getProgramInfoLog(prog));
}
gl.useProgram(prog);

const buf = gl.createBuffer();
gl.bindBuffer(gl.ARRAY_BUFFER, buf);
gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 3,-1, -1,3]), gl.STATIC_DRAW);
const aPos = gl.getAttribLocation(prog, 'a_pos');
gl.enableVertexAttribArray(aPos);
gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

const U: Record<string, WebGLUniformLocation | null> = {};
['u_res','u_time','u_lightDir','u_mousePoke','u_camRot','u_slimeColor','u_bubbleColor','u_rimColor',
 'u_oozeSpeed','u_noiseAmt','u_fresnelPow','u_translucency','u_bubbleCount'].forEach(name=>{
  U[name] = gl.getUniformLocation(prog, name);
});

type Vec2 = [number, number];
type RGB = [number, number, number];

function hsl2rgb(h: number, s: number, l: number): RGB {
  h = ((h % 1) + 1) % 1;
  const k = (n: number) => (n + h*12) % 12;
  const a = s * Math.min(l, 1-l);
  const f = (n: number) => l - a*Math.max(-1, Math.min(k(n)-3, Math.min(9-k(n), 1)));
  return [f(0), f(8), f(4)];
}

// ---- state ----
let mouseLight: Vec2 = [0,0];
let lightSmooth: Vec2 = [0,0];
let pokeSmooth: Vec2 = [0,0];
let userMoved = false;
let camRot: Vec2 = [0.4, 0.15];
let dragging = false, lastX=0, lastY=0;

canvas.addEventListener('mousemove', (e)=>{
  userMoved = true;
  const nx = (e.clientX / innerWidth)*2 - 1;
  const ny = (e.clientY / innerHeight)*2 - 1;
  mouseLight = [nx, -ny];
  if(dragging){
    camRot[0] += (e.clientX - lastX) * 0.006;
    camRot[1] += (e.clientY - lastY) * 0.006;
    lastX = e.clientX; lastY = e.clientY;
  }
});
canvas.addEventListener('mousedown', (e)=>{ dragging = true; lastX = e.clientX; lastY = e.clientY; });
window.addEventListener('mouseup', ()=>{ dragging = false; });
canvas.addEventListener('touchstart', (e)=>{ dragging=true; lastX=e.touches[0].clientX; lastY=e.touches[0].clientY; }, {passive:true});
canvas.addEventListener('touchmove', (e)=>{
  const t = e.touches[0];
  const nx = (t.clientX/innerWidth)*2-1, ny=(t.clientY/innerHeight)*2-1;
  mouseLight=[nx,-ny];
  camRot[0]+=(t.clientX-lastX)*0.006; camRot[1]+=(t.clientY-lastY)*0.006;
  lastX=t.clientX; lastY=t.clientY;
}, {passive:true});
window.addEventListener('touchend', ()=>{ dragging=false; });

interface Params {
  slime: RGB;
  bubble: RGB;
  rim: RGB;
  ooze: number;
  noiseAmt: number;
  fres: number;
  trans: number;
  bub: number;
}

const params: Params = {
  slime: [0.1, 0.7, 0.5],
  bubble: [1.0, 0.9, 0.4],
  rim: [0.5, 1.0, 0.85],
  ooze: 0.35, noiseAmt: 0.18, fres: 2.4, trans: 1.0, bub: 7
};

// Drives every parameter on its own slow, organic curve so the whole
// shader looks like it's being live-tweaked, without any UI at all.
function animateParams(time: number){
  params.ooze     = 0.25 + 0.30 * (0.5 + 0.5*Math.sin(time*0.17));
  params.noiseAmt = 0.10 + 0.16 * (0.5 + 0.5*Math.sin(time*0.09 + 1.3));
  params.fres     = 1.2  + 3.2  * (0.5 + 0.5*Math.sin(time*0.06 + 2.6));
  params.trans    = 0.5  + 1.1  * (0.5 + 0.5*Math.sin(time*0.11 + 0.4));
  params.bub      = Math.round(2 + 6 * (0.5 + 0.5*Math.sin(time*0.05 + 4.1)));

  // colours cruise slowly through the hue wheel, offset from each other
  // for a vivid, ever-shifting palette
  const hueBase = time * 0.025;
  params.slime  = hsl2rgb(hueBase,        0.70, 0.50 + 0.08*Math.sin(time*0.13));
  params.bubble = hsl2rgb(hueBase + 0.36, 0.85, 0.55 + 0.10*Math.sin(time*0.21 + 1.0));
  params.rim    = hsl2rgb(hueBase + 0.68, 0.75, 0.65 + 0.08*Math.sin(time*0.17 + 2.0));
}

const start = performance.now();
function frame(){
  const time = (performance.now() - start) / 1000;
  if(!dragging) camRot[0] += 0.0022;
  animateParams(time);
  if(!userMoved){
    mouseLight = [Math.sin(time*0.31)*0.8, Math.sin(time*0.21+1.4)*0.7];
  }
  lightSmooth[0] += (mouseLight[0]-lightSmooth[0])*0.08;
  lightSmooth[1] += (mouseLight[1]-lightSmooth[1])*0.08;
  pokeSmooth[0]  += (mouseLight[0]-pokeSmooth[0])*0.035;
  pokeSmooth[1]  += (mouseLight[1]-pokeSmooth[1])*0.035;

  gl.uniform2f(U.u_res, canvas.width, canvas.height);
  gl.uniform1f(U.u_time, time);
  gl.uniform2f(U.u_lightDir, lightSmooth[0], lightSmooth[1]);
  gl.uniform2f(U.u_mousePoke, pokeSmooth[0], pokeSmooth[1]);
  gl.uniform2f(U.u_camRot, camRot[0], camRot[1]);
  gl.uniform3f(U.u_slimeColor, params.slime[0], params.slime[1], params.slime[2]);
  gl.uniform3f(U.u_bubbleColor, params.bubble[0], params.bubble[1], params.bubble[2]);
  gl.uniform3f(U.u_rimColor, params.rim[0], params.rim[1], params.rim[2]);
  gl.uniform1f(U.u_oozeSpeed, params.ooze);
  gl.uniform1f(U.u_noiseAmt, params.noiseAmt);
  gl.uniform1f(U.u_fresnelPow, params.fres);
  gl.uniform1f(U.u_translucency, params.trans);
  gl.uniform1f(U.u_bubbleCount, params.bub);

  gl.drawArrays(gl.TRIANGLES, 0, 3);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

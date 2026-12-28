import * as THREE from 'three';
import { GLSL_COMMON, SHORE, U, sstep } from './shared';

/* ------------------------------------------------------------------ sky */
export function makeSky() {
  const m = new THREE.ShaderMaterial({
    uniforms: U, depthWrite: false, side: THREE.BackSide, fog: false,
    vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position.z = gl_Position.w; }`,
    fragmentShader: GLSL_COMMON + `
    varying vec3 vD;
    void main(){
      vec3 d = normalize(vD); vec3 c = skyCol(d);
      float sd = dot(d, uSun);
      c += vec3(9.,6.2,3.6) * smoothstep(0.99955, 0.99975, sd);            // sun disc
      // stars, high up
      vec2 sp = floor(d.xz/(d.y+.25)*260.);
      float st = step(0.9965, hash(sp)) * smoothstep(0.35, 0.9, d.y);
      c += st * vec3(.9,.9,1.2) * (0.6+0.4*sin(uTime*3.+hash(sp+3.)*40.));
      // cloud band
      if(d.y > 0.0){
        vec2 uv = d.xz/(d.y+0.08);
        uv.x *= 0.35;
        float n = fbm(uv*1.4 + vec2(uTime*0.006, 0.));
        float band = smoothstep(0.0, 0.05, d.y) * smoothstep(0.42, 0.10, d.y);
        float cov = smoothstep(0.52, 0.78, n) * band;
        float lit = pow(max(sd,0.), 4.);
        vec3 cc = mix(lin(vec3(.36,.2,.36)), lin(vec3(1.,.55,.42)), smoothstep(0.55,0.85,n)*0.6 + lit*0.6);
        cc += lin(vec3(1.,.7,.45)) * pow(max(sd,0.), 18.) * 1.6 * smoothstep(0.6,0.75,n);
        c = mix(c, cc, cov*0.9);
      }
      gl_FragColor = vec4(c, 1.);
    }`
  });
  const s = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 24), m);
  s.frustumCulled = false; s.renderOrder = -10;
  return s;
}

/* ------------------------------------------------------------------ sand */
function sandTexture(maxAnisotropy: number) {
  const c = document.createElement('canvas'); c.width = c.height = 1024;
  const x = c.getContext('2d')!;
  x.fillStyle = '#b89c7c'; x.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 90000; i++) {
    const g = 150 + Math.random() * 70;
    x.fillStyle = `rgba(${g + 20},${g},${g - 30},${0.08 + Math.random() * 0.22})`;
    x.fillRect(Math.random() * 1024, Math.random() * 1024, 1.4, 1.4);
  }
  for (let i = 0; i < 9000; i++) {
    x.fillStyle = `rgba(70,55,45,${0.08 + Math.random() * 0.2})`;
    x.fillRect(Math.random() * 1024, Math.random() * 1024, 1.2, 1.2);
  }
  for (let i = 0; i < 70; i++) {                     // swash lines, parallel to the shore
    x.strokeStyle = `rgba(110,90,70,${0.04 + Math.random() * 0.06})`;
    x.lineWidth = 1 + Math.random() * 3;
    const u = Math.random() * 1024;
    x.beginPath(); x.moveTo(u, 0);
    for (let v = 0; v <= 1024; v += 64) x.lineTo(u + Math.sin(v * 0.012 + i) * 14, v);
    x.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = maxAnisotropy;
  return t;
}
export const SAND_SIZE = 700, SAND_REP = 175;
export function makeSand(maxAnisotropy: number) {
  const tex = sandTexture(maxAnisotropy); tex.repeat.set(SAND_REP, SAND_REP);
  const m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95, metalness: 0 });
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP = (modelMatrix*vec4(position,1.)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;\n' + GLSL_COMMON)
      .replace('#include <map_fragment>', `#include <map_fragment>
        float edge = shoreEdge(vWP.z);
        float wet = smoothstep(${(SHORE - 2.4).toFixed(2)}, ${(SHORE - 1.5).toFixed(2)}, vWP.x);
        float film = smoothstep(edge-1.1, edge, vWP.x) * smoothstep(edge+0.15, edge, vWP.x);
        diffuseColor.rgb *= mix(1.0, 0.52, wet);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*vec3(.85,.9,1.05), film*.5);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, 0.32, wet);
        roughnessFactor = mix(roughnessFactor, 0.06, film);`);
  };
  const g = new THREE.PlaneGeometry(SAND_SIZE, SAND_SIZE, 1, 1); g.rotateX(-Math.PI / 2);
  const s = new THREE.Mesh(g, m); s.receiveShadow = true; s.position.x = -100;
  s.userData.tex = tex;
  return s;
}

/* ------------------------------------------------------------------ ocean */
export function makeOcean() {
  const g = new THREE.PlaneGeometry(420, 420, 260, 220); g.rotateX(-Math.PI / 2);
  g.translate(SHORE - 3 + 210, 0, -110);
  const m = new THREE.ShaderMaterial({
    uniforms: U, transparent: true, fog: false,
    vertexShader: GLSL_COMMON + `
    varying vec3 vW; varying vec3 vN; varying float vCrest;
    vec3 gerst(vec2 dir, float L, float A, float spd, vec2 p, inout vec3 T, inout vec3 B){
      float k = 6.2831/L; float f = k*(dot(dir,p) - spd*uTime); float Q = 0.55/(k*A*4.0+0.001);
      float c = cos(f), s = sin(f);
      T += vec3(-Q*dir.x*dir.x*k*A*s, dir.x*k*A*c, -Q*dir.x*dir.y*k*A*s);
      B += vec3(-Q*dir.x*dir.y*k*A*s, dir.y*k*A*c, -Q*dir.y*dir.y*k*A*s);
      return vec3(Q*A*dir.x*c, A*s, Q*A*dir.y*c);
    }
    void main(){
      vec3 p = (modelMatrix*vec4(position,1.)).xyz;
      vec2 q = vec2(p.x, p.z + uScroll);
      float ramp = smoothstep(0.0, 22.0, p.x - ${SHORE.toFixed(2)});
      vec3 T = vec3(1,0,0), B = vec3(0,0,1), d = vec3(0);
      d += gerst(normalize(vec2(-1.,0.22)), 17., .22*ramp, 2.6, q, T, B);
      d += gerst(normalize(vec2(-1.,-.35)), 8.5, .10*ramp, 1.9, q, T, B);
      d += gerst(normalize(vec2(-.8,.6)), 4.3, .05*ramp, 1.3, q, T, B);
      d += gerst(normalize(vec2(-1.,.05)), 2.4, .025*(.3+ramp), 1.0, q, T, B);
      p += d; p.y += 0.035 + ramp*0.34;
      vCrest = d.y; vW = p; vN = normalize(cross(B, T));
      gl_Position = projectionMatrix*viewMatrix*vec4(p,1.);
    }`,
    fragmentShader: GLSL_COMMON + `
    varying vec3 vW; varying vec3 vN; varying float vCrest;
    float h2(vec2 p){ return vnoise(p) + 0.5*vnoise(p*2.3+7.); }
    void main(){
      float edge = shoreEdge(vW.z);
      float d = vW.x - edge;
      if(d < 0.) discard;
      vec2 q = vec2(vW.x, vW.z + uScroll);
      // detail normal
      vec2 qa = q*1.6 + vec2(-uTime*0.6, uTime*0.2), e = vec2(0.06, 0.);
      float n0 = h2(qa), nx = h2(qa+e.xy), nz = h2(qa+e.yx);
      vec3 N = normalize(vN + vec3(n0-nx, 0., n0-nz)*1.6*smoothstep(0.,3.,d));
      vec3 V = normalize(cameraPosition - vW);
      vec3 R = reflect(-V, N); R.y = abs(R.y);
      float fres = 0.02 + 0.98*pow(1.-max(dot(N,V),0.), 5.);
      vec3 deep = lin(vec3(.03,.14,.20)), shal = lin(vec3(.16,.42,.44));
      vec3 body = mix(shal, deep, smoothstep(0.5, 20., d));
      body *= 0.45 + 0.9*uSunCol*max(dot(N, uSun)*0.5+0.5, 0.);
      body += lin(vec3(.25,.5,.45))*max(vCrest,0.)*1.5;                  // light through crests
      vec3 col = mix(body, skyCol(R), clamp(fres,0.,1.));
      float rs = max(dot(R, uSun), 0.);
      col += uSunCol * (pow(rs, 900.)*40. + pow(rs, 90.)*1.4);
      // foam
      float fn = fbm(q*vec2(2.2,1.1) + vec2(-uTime*0.25, 0.));
      float lip = smoothstep(0.55, 0.0, d) * smoothstep(0.25, 0.6, fn + 0.25);
      float band = smoothstep(0.86, 0.98, sin((d - uTime*1.5)*0.75 + fn*2.4)) * smoothstep(11., 3., d) * smoothstep(0.6, 2.0, d);
      float crest = smoothstep(0.16, 0.26, vCrest) * smoothstep(0.45, 0.75, fn);
      float foam = clamp(lip + band*smoothstep(0.35,0.7,fn) + crest*.8, 0., 1.);
      col = mix(col, lin(vec3(1.,.95,.9))*(0.7+0.5*uSunCol), foam);
      float a = mix(0.18, 0.93, smoothstep(0.0, 4.5, d));
      a = max(a, foam*0.95) * smoothstep(0.0, 0.06, d);
      float dist = length(cameraPosition - vW);
      vec3 hz = skyCol(normalize(vec3(-V.x, 0.01, -V.z)));
      col = mix(col, hz, 1. - exp(-dist*0.0085));
      gl_FragColor = vec4(col, a);
    }`
  });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 2;
  return o;
}

/* ------------------------------------------------------------------ dunes, palms, rocks, gulls */
export function duneH(x: number, s: number) {
  const r = sstep(-13, -24, x) * 1.5 + sstep(-30, -65, x) * 3.5;
  return r * (1.0 + 0.55 * Math.sin(s * 0.045) + 0.35 * Math.sin(s * 0.13 + 1.0) + 0.22 * Math.sin(s * 0.31 + x * 0.2));
}
export function makeDunes() {
  const g = new THREE.PlaneGeometry(90, 460, 90, 300); g.rotateX(-Math.PI / 2); g.translate(-12 - 45, 0, -110);
  const m = new THREE.ShaderMaterial({
    uniforms: U, fog: false,
    vertexShader: GLSL_COMMON + `
    varying vec3 vW; varying vec3 vN;
    float H(float x, float s){
      float r = smoothstep(-13.,-24.,x)*1.5 + smoothstep(-30.,-65.,x)*3.5;
      return r*(1.0 + 0.55*sin(s*0.045) + 0.35*sin(s*0.13+1.0) + 0.22*sin(s*0.31 + x*0.2));
    }
    void main(){
      vec3 p = (modelMatrix*vec4(position,1.)).xyz; float s = p.z + uScroll;
      p.y = H(p.x, s) - 0.02;
      float hx = H(p.x+.2, s) - H(p.x-.2, s), hz = H(p.x, s+.2) - H(p.x, s-.2);
      vN = normalize(vec3(-hx/.4, 1., -hz/.4)); vW = p;
      gl_Position = projectionMatrix*viewMatrix*vec4(p,1.);
    }`,
    fragmentShader: GLSL_COMMON + `
    varying vec3 vW; varying vec3 vN;
    void main(){
      float s = vW.z + uScroll;
      float l = max(dot(vN, uSun), 0.);
      vec3 base = lin(vec3(.58,.44,.36));
      float grass = smoothstep(0.55, 0.75, fbm(vec2(vW.x*.6, s*.6))) * smoothstep(-15.,-22.,vW.x);
      base = mix(base, lin(vec3(.25,.27,.15)), grass*.8);
      vec3 col = base*(lin(vec3(.42,.36,.55)) + uSunCol*l*1.6);
      float dist = length(cameraPosition - vW);
      vec3 V = normalize(cameraPosition - vW);
      col = mix(col, skyCol(normalize(vec3(-V.x, 0.01, -V.z))), 1. - exp(-dist*0.011));
      gl_FragColor = vec4(col, 1.);
    }`
  });
  const d = new THREE.Mesh(g, m); d.frustumCulled = false;
  return d;
}

import * as THREE from 'three';

export const TAU = Math.PI * 2;
export const V3 = THREE.Vector3;
export type V3 = THREE.Vector3;
export const PR = Math.min(devicePixelRatio || 1, 1.75);

export const clamp = (v: number, a: number, b: number) => v < a ? a : v > b ? b : v;
export const sstep = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const rand = (a: number, b: number) => a + Math.random() * (b - a);

/* ------------------------------------------------------------------ world constants */
export const SHORE = 0.55;                       // mean water line (x); ocean lies at +x
export const SUN_DIR = new V3(0.34, 0.10, -0.93).normalize();
export const FOG = new THREE.Color(0xf6a77f);
export const U = {                                // shared uniforms
  uTime: { value: 0 }, uScroll: { value: 0 }, uSun: { value: SUN_DIR },
  uFog: { value: FOG }, uSunCol: { value: new THREE.Color(0xffb27a) }
};
export function shoreEdge(z: number, t: number, s: number) {             // keep in sync with GLSL shoreEdge
  const q = z + s;
  return SHORE + 0.95 * Math.sin(t * 0.52) + 0.45 * Math.sin(t * 0.83 + 1.7) +
    0.38 * Math.sin(q * 0.16 + t * 0.35) + 0.18 * Math.sin(q * 0.53 - t * 0.2);
}
export const GLSL_COMMON = `
uniform float uTime; uniform float uScroll; uniform vec3 uSun; uniform vec3 uFog; uniform vec3 uSunCol;
float hash(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float a=.5, s=0.; for(int i=0;i<5;i++){ s+=a*vnoise(p); p=p*2.03+vec2(1.7,9.2); a*=.5; } return s; }
float shoreEdge(float z){ float q = z + uScroll;
  return ${SHORE.toFixed(3)} + 0.95*sin(uTime*0.52) + 0.45*sin(uTime*0.83+1.7) + 0.38*sin(q*0.16 + uTime*0.35) + 0.18*sin(q*0.53 - uTime*0.2); }
vec3 lin(vec3 c){ return pow(c, vec3(2.2)); }
vec3 skyCol(vec3 d){
  float h = d.y;
  vec3 zen = lin(vec3(.06,.07,.24)), mid = lin(vec3(.36,.24,.52)), low = lin(vec3(.96,.48,.40));
  vec3 c = mix(uFog, low, smoothstep(0.0, 0.07, h));
  c = mix(c, mid, smoothstep(0.05, 0.32, h));
  c = mix(c, zen, smoothstep(0.28, 0.85, h));
  if(h < 0.) c = mix(uFog, uFog*0.55, smoothstep(0.,-0.4,h));
  float sd = max(dot(d, uSun), 0.);
  c += lin(vec3(1.,.62,.32)) * (pow(sd, 6.)*0.55 + pow(sd, 48.)*1.1);
  return c;
}`;

const float TAU = 6.2831853;
const float PHI = 1.6180340;
const float SHELL_RADIUS = 4.32;   // both must match stage.ts
const float CAGE_RADIUS = 1.25;

uniform float uTime;
uniform vec4 uRipple;              // the node it started from, how far it has spread (radians)
uniform mat3 uToCage;              // world → the core icosahedron's own axes

float hash11(float x){ return fract(sin(x*127.1 + 3.7)*43758.5453); }

float hash21(vec2 p){
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

float noise(vec3 p){
  vec3 i = floor(p), f = fract(p);
  f = f*f*(3.0 - 2.0*f);
  vec4 z = vec4(0.0, 1.0, 37.0, 38.0) + i.x + i.y*37.0 + i.z*113.0;
  vec4 low = fract(sin(z)*43758.5453), high = fract(sin(z + 113.0)*43758.5453);
  vec4 slab = mix(low, high, f.z);
  vec2 row = mix(slab.xz, slab.yw, f.x);
  return mix(row.x, row.y, f.y);
}

// The wave crossing the shell: 0 at rest, 1 at its crest. `p` is in the shell's own axes.
float ripple(vec3 p){
  float behind = uRipple.w - acos(clamp(dot(normalize(p), uRipple.xyz), -1.0, 1.0));
  float crest = behind > 0.0 ? exp(-behind*3.2) : exp(-behind*behind*90.0);
  return crest * smoothstep(0.0, 0.3, uRipple.w) * smoothstep(3.9, 3.0, uRipple.w);
}

// How much starlight escapes the cage in a direction: 1 through an opening, 0 behind a strut.
// Mirroring into one octant leaves a single face and three half edges to test, which is
// what makes shadows from all 30 edges and 12 hubs affordable without a shadow map.
float cageLight(vec3 world){
  vec3 d = abs(uToCage * normalize(world));
  const vec3 A = vec3(0.5257311, 0.8506508, 0.0), B = A.zxy, C = A.yzx;
  const vec3 AB = vec3(0.8090170, -0.5, 0.3090170), BC = AB.zxy, CA = AB.yzx;
  float edge = min(abs(dot(d, AB)), min(abs(dot(d, BC)), abs(dot(d, CA))));
  if (d.x*PHI < d.y) edge = min(edge, d.z);
  if (d.y*PHI < d.z) edge = min(edge, d.x);
  if (d.z*PHI < d.x) edge = min(edge, d.y);
  float hub = max(dot(d, A), max(dot(d, B), dot(d, C)));
  return smoothstep(0.018, 0.052, edge) * smoothstep(0.9970, 0.9925, hub);
}

float starPulse(){ return 1.0 + 0.22*sin(uTime*3.0); }

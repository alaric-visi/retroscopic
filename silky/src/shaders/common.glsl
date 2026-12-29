// Shared by every shader, after the numbers from shared.ts.
// The block's layout must match writeFrameBlock() in renderer.ts.
layout(std140) uniform Frame {
  mat4 uViewProj;
  mat4 uLampView;       // to the lamp's picture of depths, 0 to 1 on every axis
  vec4 uEye;            // xyz, w = seconds
  vec4 uMiddle;         // xyz of the middle of the silk
  vec4 uStage;          // half width, half height, scene pixels per unit at a distance of one
  vec4 uPulse;          // age of each pulse, in seconds
};
#define uTime uEye.w

const float TAU = 6.28318531;
const vec3 RIM = normalize(vec3(0.85, 0.30, -0.25));    // the way to a second light, behind the silk

float sq(float x){ return x*x; }

float hash11(float n){
  n = fract(n * 0.1031);
  n *= n + 33.33;
  return fract(2.0 * n * n);
}
vec3 hash31(float n){ return vec3(hash11(n), hash11(n + 517.3), hash11(n + 1291.7)); }

float hash21(vec2 p){
  vec3 q = fract(vec3(p.xyx)*0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y)*q.z);
}

float noise(vec2 p){
  vec2 i = floor(p), f = fract(p);
  f = f*f*(3.0 - 2.0*f);
  return mix(mix(hash21(i), hash21(i + vec2(1, 0)), f.x), mix(hash21(i + vec2(0, 1)), hash21(i + vec2(1, 1)), f.x), f.y);
}

// How strongly any pulse is felt at `d`, where 0 is the middle of the silk and 1 its corners.
// It swells in 0.15 seconds and settles in 0.6, as the original did.
float pulseAt(float d){
  float sum = 0.0;
  for (int i = 0; i < PULSES; i++){
    float late = uPulse[i] - d*PULSE_SECONDS_TO_CORNER;
    sum += smoothstep(0.0, 0.15, late)*(1.0 - smoothstep(0.16, 0.76, late));
  }
  return min(sum, 1.5);
}

float fromMiddle(vec2 uv){ return length(uv - 0.5)*1.41421356; }

// Where pearl number `cell` is sewn. The margin leaves room for the hem.
const float MARGIN = 0.065;
vec2 pearlUv(vec2 cell){ return MARGIN + (1.0 - 2.0*MARGIN)*cell/float(PEARLS - 1); }
vec2 pearlCell(vec2 uv){ return (uv - MARGIN)/(1.0 - 2.0*MARGIN)*float(PEARLS - 1); }

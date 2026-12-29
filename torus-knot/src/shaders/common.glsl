// Shared by every shader, after the numbers from shared.ts.
// The block's layout must match writeFrameBlock() in renderer.ts.
layout(std140) uniform Frame {
  mat4 uToScreen;
  mat4 uToShadow;
  vec4 uEye;        // xyz, w = seconds
  vec4 uForward;    // xyz, w = pixels that one unit covers, one unit from the eye
  vec4 uRight;      // from the middle of the picture to its right edge, one unit from the eye
  vec4 uUp;         // the same, to its top edge
  vec4 uKey;        // towards the lamp
  vec4 uFold;       // the original's fold: how far to shift in x, y and z, and the offset
  vec4 uTint;       // the fold's strength, hue, spread of hue, and brightness
  vec4 uLamps[KNOT_LIGHTS];   // points along the knot, w = how bright
};
#define uTime uEye.w

const float TAU = 6.28318531;

float sq(float x){ return x*x; }
// 1 up to `from`, easing down to 0 at `to`. (smoothstep itself is undefined when its edges run backwards.)
float fall(float from, float to, float x){ return 1.0 - smoothstep(from, to, x); }
float hash(uint n){
  n = (n ^ 61u) ^ (n >> 16);
  n *= 9u; n ^= n >> 4; n *= 0x27d4eb2du; n ^= n >> 15;
  return float(n & 0xffffffu)/16777216.0;
}
// An even scatter over neighbouring pixels, for hiding steps.
float dither(vec2 pixel){ return fract(52.9829189*fract(dot(floor(pixel), vec2(0.06711056, 0.00583715)))); }

// Light is two numbers: how bright, and how much of that is warm.
vec2 light(float bright, float warmth){ return vec2(bright, bright*warmth); }

// How brightly the knot glows at a point along it, from 0 to 1 once round.
float glowAt(float part){
  float place = fract(part)*float(KNOT_LIGHTS);
  int i = int(place);
  return mix(uLamps[i % KNOT_LIGHTS].w, uLamps[(i + 1) % KNOT_LIGHTS].w, smoothstep(0.0, 1.0, place - float(i)));
}

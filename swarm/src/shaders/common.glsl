// Shared by every shader, after the numbers from shared.ts.
// The block's layout must match writeFrameBlock() in renderer.ts.
layout(std140) uniform Frame {
  mat4 uToScreen;
  vec4 uEye;            // xyz, w = seconds
  vec4 uForward;        // xyz, w = pixels that one unit covers, one unit from the eye
  vec4 uRight;          // from the middle of the picture to its right edge, one unit from the eye. w = part of a step since the last one
  vec4 uUp;             // the same, to its top edge
  vec4 uAlarms[ALARMS]; // where a click landed, w = seconds since, or below zero for none
  vec4 uShades;         // the two shades the swarm runs between
};
#define uTime uEye.w

const float TAU = 6.28318531;
const float GRID_HALF = 230.0;       // the light grid covers this far from the middle, each way
const float CELL = 2.0*GRID_HALF/float(GRID);
const float ALARM_PACE = 130.0;      // how fast a ring of alarm spreads, in units a second

float sq(float x){ return x*x; }
// 1 up to `from`, easing down to 0 at `to`. (smoothstep itself is undefined when its edges run backwards.)
float fall(float from, float to, float x){ return 1.0 - smoothstep(from, to, x); }
float hash(uint n){
  n = (n ^ 61u) ^ (n >> 16);
  n *= 9u; n ^= n >> 4; n *= 0x27d4eb2du; n ^= n >> 15;
  return float(n & 0xffffffu)/16777216.0;
}

// ---- fireflies, one texel each ----

ivec2 seat(int who){ return ivec2(who % SIDE, who / SIDE); }
int whoAt(vec2 pixel){ return int(pixel.y)*SIDE + int(pixel.x); }
float lengthOf(float size){ return 0.5 + size; }   // half a body length, as in the original

// A lantern fires as its clock comes round to 0.
float flashAt(float clock){ return smoothstep(0.0, 0.03, clock)*exp(-clock*11.0); }

vec3 turned(vec3 v, vec4 q){ return v + 2.0*cross(q.xyz, cross(q.xyz, v) + q.w*v); }

// ---- the light grid: a cube cut into slices, laid out side by side ----

// In cells, kept away from the edge so that nothing reaches into the next slice.
vec3 cellsAt(vec3 p){ return clamp((p/GRID_HALF*0.5 + 0.5)*float(GRID), 1.0, float(GRID) - 1.0); }
vec2 sliceCorner(int slice){ return vec2(slice % GRID_ACROSS, slice / GRID_ACROSS)*float(GRID); }

vec4 readGrid(sampler2D grid, vec3 p){
  vec3 cell = cellsAt(p);
  float z = cell.z - 0.5;
  int slice = min(int(z), GRID - 2);
  vec2 size = vec2(textureSize(grid, 0));
  return mix(textureLod(grid, (sliceCorner(slice) + cell.xy)/size, 0.0),
             textureLod(grid, (sliceCorner(slice + 1) + cell.xy)/size, 0.0), z - float(slice));
}

// ---- the lamp in the middle ----

float lampAt(vec3 p){ return 1.0/(1.0 + dot(p, p)/sq(70.0)); }

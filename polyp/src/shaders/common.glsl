// Shared by every shader. The order of this block must match writeFrameBlock in renderer.ts.
const int BUBBLES = 18;        // this and ARMS must match pose.ts
const int ARMS = 48;
const float GRAIN_SIZE = 32.0; // must match renderer.ts

layout(std140) uniform Frame {
  mat3 uView;       // turns view directions into world directions
  mat3 uLastView;   // the same, one frame ago
  vec3 uEye;
  float uTime;      // seconds
  vec3 uLastEye;
  float uFrame;     // 0 to 255, repeating
  vec2 uSceneSize;  // pixels
  vec2 uJitter;     // where in its cell this frame samples, in uv units
  float uLens;      // half the height of the picture, at a distance of one
  float uHasHistory; // 0 on the first frame after a change of size
  float uOoze;      // the polyp's own clock, which drives its movements
  float uLastOoze;  // the same, one frame ago
  vec3 uKey;        // where the main light is
  float uLumps;     // depth of the slow lumps in the body
  vec3 uFinger;     // the place on the body under the pointer
  float uRim;       // how tightly light gathers along the edges
  vec4 uBubbles[BUBBLES]; // place, size
  vec4 uArms[ARMS];       // length, lean, bend, phase
  vec4 uLastArms[ARMS];   // the same, one frame ago
  float uClear;     // how well light passes through the body
};

const float TAU = 6.2831853;
const float FAR = 60.0;   // the depth given to open water
const float FLOOR = -1.45;
const vec3 ROOM = vec3(2.8, 1.96, 2.8);  // half the size of the space the two blocks cover,
const vec3 MIDDLE = vec3(0.0, 0.44, 0.0); // and its centre

/** Screen position (0 to 1) to a view ray, and back. */
vec3 viewRay(vec2 uv){ return vec3((uv*2.0 - 1.0)*vec2(uSceneSize.x/uSceneSize.y, 1.0)*uLens, 1.0); }
vec2 project(vec3 view){ return view.xy/(view.z*uLens)*vec2(uSceneSize.y/uSceneSize.x, 1.0)*0.5 + 0.5; }

/** How wide one scene pixel is at a distance of one. */
float pixelAngle(){ return 2.0*uLens/uSceneSize.y; }

/** Light is carried between frames squeezed into 0 to 1, so that one very bright sample cannot flicker. */
vec2 squeeze(vec2 light){ return light/(1.0 + light); }
vec2 unsqueeze(vec2 light){ return light/max(1.0 - light, 0.02); }

float hash(vec3 p){
  p = fract(p*0.1031);
  p += dot(p, p.zyx + 31.32);
  return fract((p.x + p.y)*p.z);
}

float smin(float a, float b, float k){
  float h = max(k - abs(a - b), 0.0)/k;
  return min(a, b) - h*h*k*0.25;
}

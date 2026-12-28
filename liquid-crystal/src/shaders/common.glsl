// Shared by every shader. The order of this block must match writeFrameBlock in renderer.ts.
layout(std140) uniform Frame {
  vec4 uFold;       // how far each fold shifts x and y; how much steps shrink per fold; starting depth
  vec3 uView;       // centre and height of the window, in the crystal's own units
  float uTime;      // seconds
  vec3 uLastView;   // the same, one frame ago
  float uHasHistory; // 0 on the first frame after a change of size
  vec2 uSceneSize;  // pixels
  vec2 uJitter;     // where in its pixel this frame samples, in uv units
  vec2 uCrystalJitter; // the same for the crystal, whose pixels are larger
  vec2 uTone;       // offset and scale of the broad light and dark bands
};

const float TAU = 6.2831853;
const float TILE = 3.2; // the liquid repeats after this many crystal units

vec2 windowSize(vec3 view){ return vec2(uSceneSize.x/uSceneSize.y, 1.0)*view.z; }

/** Screen position (0 to 1) to a place on the crystal, and back. */
vec2 placeAt(vec2 uv, vec3 view){ return view.xy + (uv - 0.5)*windowSize(view); }
vec2 screenAt(vec2 place, vec3 view){ return (place - view.xy)/windowSize(view) + 0.5; }

/** Light is carried between frames squeezed into 0 to 1, so that one very bright sample cannot flicker. */
vec2 squeeze(vec2 light){ return light/(1.0 + light); }
vec2 unsqueeze(vec2 light){ return light/max(1.0 - light, 0.02); }

/** Which way the polariser is turned, as a doubled angle. */
vec2 polariser(){ float a = uTime*0.11; return vec2(cos(a), sin(a)); }

/** How much light molecules lying this way let through crossed polarisers. */
float brush(vec2 lie){
  vec2 p = polariser();
  float across = lie.x*p.y - lie.y*p.x;
  return across*across;
}

/** Turns a doubled angle back into a direction. */
vec2 direction(vec2 doubled){
  float a = 0.5*atan(doubled.y, doubled.x + 1e-6);
  return vec2(cos(a), sin(a));
}

/** The lamp circles slowly, low over the crystal. */
vec3 lamp(){ float a = uTime*0.07 + 2.2; return normalize(vec3(cos(a), sin(a), 0.75)); }

float hash(vec2 p){
  vec3 q = fract(vec3(p.xyx)*0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y)*q.z);
}
vec3 hash3(float n){ return vec3(hash(vec2(n, 1.7)), hash(vec2(n, 41.3)), hash(vec2(n, 93.1))); }

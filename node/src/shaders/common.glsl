const float TAU = 6.2831853;
const float SHEATH = 8.0;          // length of one segment of an axon's sheath

uniform float uTime;
uniform vec3 uEye;
uniform float uPixelsPerUnit;      // size on screen of one unit, one unit away
uniform float uFadeFrom;           // distance from the eye at which things start to dim

float hash11(float x){ return fract(sin(x*127.1 + 3.7)*43758.5453); }
vec3 hash31(float x){ return vec3(hash11(x), hash11(x + 17.3), hash11(x + 41.9)); }

float hash21(vec2 p){
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

float bump(float x, float width){ float t = x/width; return exp(-t*t); }

// Things further away are dimmer, so the depth of the network can be read.
float distanceFade(vec3 p){ return exp(-max(distance(p, uEye) - uFadeFrom, 0.0)/330.0); }

// Things about to touch the lens taper away, rather than being sliced open by it.
float clearOfLens(vec3 p){ return smoothstep(5.0, 30.0, distance(p, uEye)); }

// The size a thin thing must be drawn at to stay a pixel wide. Draw it that much dimmer to make up for it.
float atLeastAPixel(float radius, vec3 p){ return max(radius, 0.6*distance(p, uEye)/uPixelsPerUnit); }

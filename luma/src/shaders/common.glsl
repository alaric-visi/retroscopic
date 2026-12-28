const float TAU = 6.2831853;
const float HALF_CUBE = 400.0;     // half of CUBE in shards.ts

uniform float uTime;
uniform vec3 uEye;                 // everything is worked out in the cube's own axes, camera included
uniform float uPixelsPerUnit;      // size on screen of one unit, one unit away

float hash11(float x){ return fract(sin(x*127.1 + 3.7)*43758.5453); }

float hash21(vec2 p){
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

// The original's two waves of light, one for the lines and one for the dots. 0 dark, 1 at the crest.
float railWave(vec3 p){
  vec3 q = p*0.008;
  float a = sin(uTime*3.5 + q.x + q.y*0.7 + q.z*1.1);
  float b = cos(uTime*2.2 + q.y*1.3 + q.z*0.9);
  float c = sin(uTime*1.4 + q.x*1.2 + q.z*0.8);
  return min(pow(max((a*0.6 + b*0.3 + c*0.2 + 1.0)*0.5, 0.0), 1.2)*1.5, 1.0);
}

float lampWave(vec3 p){
  vec3 q = p*0.006;
  float a = sin(uTime*2.8 + q.x + q.y*0.8 + q.z*1.2);
  float b = cos(uTime*1.8 + q.y*1.5 + q.z*0.7);
  float c = sin(uTime + q.x*0.9 + q.z*1.1);
  return min(pow(max((a*0.5 + b*0.3 + c*0.2 + 1.0)*0.5, 0.0), 1.8)*1.5, 1.0);
}

// Brightness of a lamp: never quite out, and far brighter than a lit surface at the crest.
const float BRIGHTEST_LAMP = 2.4;
float lampLight(vec3 p){ float w = lampWave(p); return 0.30 + (BRIGHTEST_LAMP - 0.30)*w*w; }

// Things further away are dimmer, so the depth of the cube can be read.
float distanceFade(vec3 p){ return exp(-max(distance(p, uEye) - 520.0, 0.0)/780.0); }

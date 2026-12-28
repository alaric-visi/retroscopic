const float TAU = 6.2831853;

float hash21(vec2 p){
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

vec2 hash22(vec2 p){ return vec2(hash21(p), hash21(p + 71.7)); }

float noise(vec2 p){
  vec2 i = floor(p), f = fract(p);
  f = f*f*(3.0 - 2.0*f);
  return mix(mix(hash21(i), hash21(i + vec2(1, 0)), f.x),
             mix(hash21(i + vec2(0, 1)), hash21(i + vec2(1, 1)), f.x), f.y);
}

// A soft bump of light that travels from 0 to 1 and repeats.
float pulse(float along, float phase, float width){
  float d = abs(fract(along - phase + 0.5) - 0.5);
  return exp(-d*d / (width*width));
}

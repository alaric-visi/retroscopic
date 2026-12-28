const float TAU = 6.2831853;

float hash21(vec2 p){
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

float noise(vec2 p){
  vec2 i = floor(p), f = fract(p);
  f = f*f*(3.0 - 2.0*f);
  return mix(mix(hash21(i), hash21(i + vec2(1, 0)), f.x),
             mix(hash21(i + vec2(0, 1)), hash21(i + vec2(1, 1)), f.x), f.y);
}

// How strained the solid is at a point, 0..1. Lifts the shards and heats the cracks.
float stress(vec3 p, float time){
  float wave = sin(dot(p, vec3(0.9, 1.4, -0.6))*1.7 - time*0.55);
  float across = sin(dot(p, vec3(-1.3, 0.4, 1.1))*1.3 + time*0.37);
  return smoothstep(0.25, 1.35, wave + 0.55*across);
}

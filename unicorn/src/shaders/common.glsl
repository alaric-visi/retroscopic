#define TAU 6.28318530718
uniform float uTime;
uniform float uScroll;        // metres of beach gone by, wrapped to WORLD_LENGTH
uniform vec3 uSun;            // direction to the sun
uniform sampler2D uNoise;     // R clouds, G foam cells, B grain, A fur
uniform sampler2D uSky;       // the whole sky: brightness, by compass direction and height

float hash11(float p){ p = fract(p*0.1031); p *= p + 33.33; return fract(p*(p + p)); }
float hash21(vec2 p){ vec3 q = fract(vec3(p.xyx)*0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y)*q.z); }
vec2 hash22(vec2 p){ vec3 q = fract(vec3(p.xyx)*vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz)*q.zy); }

// Brightness of the sky in a direction. The image is squeezed upwards so that the horizon gets the most detail.
float skyLight(vec3 d, float blur){
  vec2 uv = vec2(atan(d.z, d.x)/TAU + 0.5, sqrt(clamp(d.y, 0.0, 1.0)));
  return textureLod(uSky, vec2(uv.x, mix(0.002, 0.998, uv.y)), blur).r;
}

// Distance fades things into the glow at the horizon.
float haze(float light, vec3 fromEye, float thickness){
  float distance = length(fromEye);
  float glow = skyLight(normalize(vec3(fromEye.x, max(abs(fromEye.y)*0.1, 0.01*distance), fromEye.z)), 3.0);
  return mix(light, glow, 1.0 - exp(-distance*thickness));
}

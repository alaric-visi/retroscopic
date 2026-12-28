// The green CRT. Replaces a CSS filter and four animated page layers with one pass.
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uScene;
uniform sampler2D uTrail;
uniform sampler2D uBloom;
uniform float uTime;
uniform vec2 uPageSize;      // window size in CSS pixels

// Black, then pure phosphor green, then pale cyan where the tube is overdriven.
vec3 phosphor(float signal){
  float v = 1.0 - exp(-1.9*pow(max(signal, 0.0), 1.1));
  vec3 green = vec3(0.01, 0.95, 0.15) * v;
  vec3 cyan = vec3(0.56, 0.06, 0.76) * smoothstep(0.62, 0.98, v);
  return green + cyan;
}

float flicker(float time){
  float step24 = floor(time*24.0/3.6);
  return 0.72 + 0.18*sin(time*TAU/3.6) + 0.10*hash21(vec2(step24, 7.0));
}

void main(){
  vec2 scene = texture(uScene, vUv).rg;
  vec2 trail = texture(uTrail, vUv).rg;
  float bloom = texture(uBloom, vUv).r;
  float afterglow = max(trail.r*0.22 + trail.g*0.25 - scene.r*0.5, 0.0);
  float signal = scene.r + afterglow + bloom*0.9;

  vec2 page = vec2(vUv.x, 1.0 - vUv.y) * uPageSize;
  float fromCentre = length(page - uPageSize*0.5) / length(uPageSize*0.5);
  float mask = mix(1.0, 0.5, smoothstep(0.50, 0.72, fromCentre)) * mix(1.0, 0.12, smoothstep(0.72, 1.0, fromCentre));
  vec2 fromEdge = min(page, uPageSize - page);
  mask *= smoothstep(-20.0, 170.0, min(fromEdge.x, fromEdge.y));

  // Scanlines three CSS pixels apart, rolling slowly. A bright beam spreads and fills the gap.
  float row = (page.y - uTime*240.0/7.0) / 3.0;
  float gap = smoothstep(0.30, 0.55, abs(fract(row) - 0.5) * 1.0);
  signal *= 1.0 - gap*mix(0.62, 0.28, clamp(signal, 0.0, 1.0));

  vec3 colour = phosphor(signal);
  colour += vec3(0.010, 0.085, 0.043) * flicker(uTime) * smoothstep(0.62, 0.0, fromCentre) * (1.0 - 0.5*gap);
  colour *= mask;
  colour += (hash21(gl_FragCoord.xy + fract(uTime)*997.0) - 0.5) * vec3(0.006, 0.026, 0.012);
  fragColor = vec4(clamp(colour, 0.0, 1.0), 1.0);
}

// The green CRT. Replaces a CSS filter and four animated page layers with one pass.
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uScene;
uniform sampler2D uBloom;
uniform sampler2D uHaze;
uniform vec2 uPageSize;            // window size in CSS pixels

// Black, then phosphor green, then mint where the tube is overdriven.
vec3 phosphor(float signal){
  float v = 1.0 - exp(-1.7*pow(max(signal, 0.0), 1.15));
  vec3 green = vec3(0.01, 0.92, 0.22 + 0.26*smoothstep(0.35, 0.75, v)) * v;
  vec3 mint = vec3(0.66, 0.10, 0.42) * smoothstep(0.58, 0.98, v);
  return green + mint;
}

// The scene is drawn smaller than the window; this brings back the edges that stretching softens.
float sharpened(vec2 uv){
  vec2 px = 1.0/vec2(textureSize(uScene, 0));
  float middle = texture(uScene, uv).r;
  float a = texture(uScene, uv + vec2(px.x, 0.0)).r, b = texture(uScene, uv - vec2(px.x, 0.0)).r;
  float c = texture(uScene, uv + vec2(0.0, px.y)).r, d = texture(uScene, uv - vec2(0.0, px.y)).r;
  float low = min(middle, min(min(a, b), min(c, d))), high = max(middle, max(max(a, b), max(c, d)));
  return clamp(middle + (middle*4.0 - a - b - c - d)*0.14, low, high);   // never beyond its neighbours, so no halos
}

float flicker(float time){
  float step24 = floor(time*24.0/3.6);
  return 0.72 + 0.18*sin(time*TAU/3.6) + 0.10*hash21(vec2(step24, 7.0));
}

void main(){
  float signal = sharpened(vUv)*1.45 + texture(uBloom, vUv).r*0.6 + texture(uHaze, vUv).r;

  vec2 page = vec2(vUv.x, 1.0 - vUv.y) * uPageSize;
  float fromCentre = length(page - uPageSize*0.5) / length(uPageSize*0.5);
  float mask = mix(1.0, 0.5, smoothstep(0.54, 0.72, fromCentre)) * mix(1.0, 0.12, smoothstep(0.72, 1.0, fromCentre));
  vec2 fromEdge = min(page, uPageSize - page);
  mask *= smoothstep(-20.0, 170.0, min(fromEdge.x, fromEdge.y));

  // Scanlines three CSS pixels apart, rolling slowly. A bright beam spreads and fills the gap.
  float row = (page.y - uTime*240.0/7.0) / 3.0;
  float gap = smoothstep(0.30, 0.55, abs(fract(row) - 0.5));
  signal *= 1.0 - gap*mix(0.45, 0.20, clamp(signal, 0.0, 1.0));

  vec3 colour = phosphor(signal*mask);   // masked first, so bright things near the rim fade to green, not grey
  colour += mask * vec3(0.010, 0.085, 0.043) * flicker(uTime) * smoothstep(0.62, 0.0, fromCentre) * (1.0 - 0.5*gap);
  colour += (hash21(gl_FragCoord.xy + fract(uTime)*997.0) - 0.5) * vec3(0.006, 0.026, 0.012);
  fragColor = vec4(clamp(colour, 0.0, 1.0), 1.0);
}

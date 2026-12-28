// The green CRT. Replaces a CSS filter and four animated page layers with one pass.
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uScene;
uniform sampler2D uTrail;
uniform sampler2D uBloom;
uniform vec2 uPageSize;      // window size in CSS pixels

// Black, then pure phosphor green, then white-cyan where the tube is overdriven.
vec3 phosphor(float signal){
  float level = 1.0 - exp(-1.7*signal);
  vec3 green = vec3(0.01, 1.0, 0.14) * level;
  return green + vec3(0.62, 0.0, 0.84) * smoothstep(0.86, 0.995, level);
}

float flicker(){
  float stepped = floor(uTime*24.0/3.6);
  return 0.72 + 0.18*sin(uTime*TAU/3.6) + 0.10*hash11(stepped);
}

float grain(vec2 pixel){
  return fract(sin(dot(pixel, vec2(12.9898, 78.233)) + fract(uTime)*91.7) * 43758.5453) - 0.5;
}

void main(){
  float scene = texture(uScene, vUv).r;
  float afterglow = max(texture(uTrail, vUv).r - scene, 0.0) * 0.14;
  float signal = scene + afterglow + texture(uBloom, vUv).r*0.5;

  vec2 page = vec2(vUv.x, 1.0 - vUv.y) * uPageSize;
  float fromCentre = length(page - uPageSize*0.5) / length(uPageSize*0.5);
  float mask = mix(1.0, 0.6, smoothstep(0.54, 0.72, fromCentre)) * mix(1.0, 0.2, smoothstep(0.72, 1.0, fromCentre));
  vec2 fromEdge = min(page, uPageSize - page);
  mask *= smoothstep(-40.0, 150.0, min(fromEdge.x, fromEdge.y));

  // Scanlines three CSS pixels apart, rolling slowly. A bright beam spreads and fills the gap.
  float row = (page.y - uTime*240.0/7.0) / 3.0;
  float gap = smoothstep(0.30, 0.55, abs(fract(row) - 0.5));
  signal *= mask * (1.0 - gap*mix(0.55, 0.25, clamp(signal, 0.0, 1.0)));

  vec3 colour = phosphor(signal);
  colour += vec3(0.008, 0.070, 0.035) * flicker() * mask * smoothstep(0.62, 0.0, fromCentre) * (1.0 - 0.5*gap);
  colour += grain(gl_FragCoord.xy)*vec3(0.006, 0.026, 0.012);
  fragColor = vec4(clamp(colour, 0.0, 1.0), 1.0);
}

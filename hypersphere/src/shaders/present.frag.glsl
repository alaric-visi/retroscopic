// The green tube, at full display resolution. Replaces a page filter and four animated page layers.
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uScene;
uniform sampler2D uGlow;     // light spilling a short way
uniform sampler2D uSurround; // how bright this part of the picture is overall
uniform vec2 uPageSize;      // window size in CSS pixels

/** Black, then phosphor green, then white-cyan where it is hot or the tube is overdriven. */
vec3 tube(vec2 signal){
  float level = 1.0 - exp(-2.5*signal.x);
  float hot = 1.0 - exp(-1.6*signal.y);
  vec3 green = vec3(0.0, 1.0, 0.13)*level + vec3(0.40, 0.0, 0.55)*smoothstep(0.86, 1.0, level);
  vec3 white = mix(vec3(0.05, 0.98, 0.55), vec3(0.86, 1.0, 0.97), hot)*max(level, hot);
  return mix(green, white, smoothstep(0.05, 0.75, hot)*smoothstep(0.35, 0.95, max(level, hot)));
}

float flicker(){ return 0.72 + 0.18*sin(uTime*TAU/3.6) + 0.10*hash(vec3(floor(uTime*24.0/3.6))); }

float grain(vec2 pixel){
  return fract(sin(dot(pixel, vec2(12.9898, 78.233)) + fract(uTime)*91.7)*43758.5453) - 0.5;
}

void main(){
  vec2 light = texture(uScene, vUv).rg;
  vec2 glow = texture(uGlow, vUv).rg;
  float surround = texture(uSurround, vUv).r;

  // Like an eye, look past the brightness of a crowded place to see what is in it. It is still hot, though.
  vec2 signal = (light + glow*0.25)/(1.0 + surround*0.5);
  signal.x *= signal.x/(signal.x + 0.10); // keeps the gaps between strands dark
  signal.y += signal.x*smoothstep(0.7, 2.3, surround);

  vec2 page = vec2(vUv.x, 1.0 - vUv.y)*uPageSize;
  float fromCentre = length(page - uPageSize*0.5)/length(uPageSize*0.5);
  float mask = mix(1.0, 0.5, smoothstep(0.54, 0.72, fromCentre))*mix(1.0, 0.12, smoothstep(0.72, 1.0, fromCentre));
  vec2 fromEdge = min(page, uPageSize - page);
  mask *= smoothstep(-60.0, 130.0, min(fromEdge.x, fromEdge.y));

  // Scanlines three CSS pixels apart, rolling slowly. A bright beam spreads and fills the gap.
  float row = (page.y - uTime*240.0/7.0)/3.0;
  float gap = smoothstep(0.30, 0.55, abs(fract(row) - 0.5));
  signal *= mask*(1.0 - gap*mix(0.42, 0.18, clamp(signal.x, 0.0, 1.0)));

  vec3 colour = tube(signal);
  colour += vec3(0.006, 0.050, 0.026)*flicker()*mask*smoothstep(0.62, 0.0, fromCentre)*(1.0 - 0.5*gap);
  colour += grain(gl_FragCoord.xy)*vec3(0.006, 0.022, 0.012);
  fragColor = vec4(colour, 1.0);
}

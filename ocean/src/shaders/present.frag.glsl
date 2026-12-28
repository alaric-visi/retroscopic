// The green tube, at full display resolution.
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uScene;
uniform sampler2D uBloom;
uniform float uPageHeight; // window height in CSS pixels

const float SHARPEN = 0.25;

/** Black, then phosphor green, then mint and white where there is heat or the tube is overdriven. */
vec3 tube(vec2 signal){
  float level = 1.0 - exp(-1.9*signal.x), hot = 1.0 - exp(-1.1*signal.y);
  vec3 colour = vec3(0.02, 0.96, 0.36)*level + vec3(0.42, 0.04, 0.34)*smoothstep(0.75, 1.0, level);
  return mix(colour, vec3(0.80, 1.0, 0.92), smoothstep(0.05, 0.85, hot)*0.92);
}

/** The scene with its finest detail lifted, which also makes up for stretching it to the display. */
vec2 sharpened(vec2 uv){
  vec2 px = 1.0/uSceneSize;
  vec2 middle = texture(uScene, uv).rg;
  vec2 a = texture(uScene, uv + vec2(px.x, 0.0)).rg, b = texture(uScene, uv - vec2(px.x, 0.0)).rg;
  vec2 c = texture(uScene, uv + vec2(0.0, px.y)).rg, d = texture(uScene, uv - vec2(0.0, px.y)).rg;
  vec2 low = min(middle, min(min(a, b), min(c, d))), high = max(middle, max(max(a, b), max(c, d)));
  return clamp(middle + (middle*4.0 - a - b - c - d)*SHARPEN, low, high); // never beyond its neighbours, so no halos
}

void main(){
  float row = floor((1.0 - vUv.y)*uPageHeight);
  bool torn = hash(vec2(row, floor(uTime*8.0))) > 0.996;   // now and then a row slips
  vec2 uv = vUv + vec2(torn ? 0.0015 : 0.0, 0.0);
  vec2 signal = sharpened(uv) + texture(uBloom, uv).rg*0.22;

  // The beam that sweeps up the tube.
  float beam = smoothstep(0.03, 0.0, abs(vUv.y - fract(uTime*0.12)));
  signal.x += beam*(0.05 + 0.35*signal.x);

  // Scanlines three CSS pixels apart. A bright line spreads and fills the gap.
  float page = (1.0 - vUv.y)*uPageHeight;
  float gap = smoothstep(0.28, 0.55, abs(fract(page/3.0) - 0.5));
  signal *= 1.0 - gap*mix(0.40, 0.14, clamp(signal.x, 0.0, 1.0));

  vec2 at = (vUv*2.0 - 1.0)*vec2(uAspect, 1.0);
  float shade = clamp(1.0 - dot(at, at)*0.11, 0.0, 1.0);
  float flicker = 0.97 + 0.03*sin(uTime*26.0)*hash(vec2(floor(uTime*12.0), 1.0));
  signal *= shade*flicker;
  signal.x *= signal.x/(signal.x + 0.045);   // a tube barely answers a weak beam, which keeps the blacks black

  vec3 colour = tube(signal) + vec3(0.004, 0.020, 0.011)*shade;
  if (torn) colour = mix(colour, colour.bgr, 0.5);
  colour += (hash(gl_FragCoord.xy + fract(uTime)*997.0) - 0.5)*vec3(0.010, 0.026, 0.016);
  fragColor = vec4(colour, 1.0);
}

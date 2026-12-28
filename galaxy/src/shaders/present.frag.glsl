// The green CRT, at full display resolution.
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uScene;
uniform sampler2D uBloom;
uniform vec2 uPageSize; // window size in CSS pixels

const vec3 PHOSPHOR = vec3(0.10, 1.0, 0.34);
const vec3 AMBER = vec3(1.0, 0.45, 0.08);
const vec3 GOLD = vec3(1.0, 0.78, 0.28);
// Not 1.0: with exactly 1.0 here, the shader compiler on an M1 Mac loses the red channel altogether.
const vec3 WHITE_HOT = vec3(0.99, 0.97, 0.84);
const float SHARPEN = 0.6;

/** x: phosphor signal, y: heat. Green, then amber where hot, then white where overdriven. */
vec3 tube(vec2 signal){
  float level = 1.0 - exp(-3.6*signal.x*signal.x/(signal.x + 0.2)); // faint haze sinks, threads stand out
  float heat = smoothstep(0.02, 0.7, signal.y/(signal.x + 0.05));
  vec3 colour = mix(PHOSPHOR, mix(AMBER, GOLD, level), heat)*level;
  return mix(colour, WHITE_HOT, smoothstep(0.35, 1.5, signal.y*0.9 + signal.x*0.3)*0.92);
}

/** The scene with its finest detail lifted, which also makes up for stretching it to the display. */
vec2 sharpened(vec2 uv){
  vec2 px = 1.0/uSceneSize;
  vec2 centre = texture(uScene, uv).rg;
  vec2 around = texture(uScene, uv + vec2(px.x, 0.0)).rg + texture(uScene, uv - vec2(px.x, 0.0)).rg
    + texture(uScene, uv + vec2(0.0, px.y)).rg + texture(uScene, uv - vec2(0.0, px.y)).rg;
  return max(centre + (centre - around*0.25)*SHARPEN, 0.0);
}

float grain(vec2 pixel){
  return fract(sin(dot(pixel, vec2(41.3, 289.1)) + fract(uTime)*13.7)*43758.5453) - 0.5;
}

void main(){
  vec2 signal = sharpened(vUv) + texture(uBloom, vUv).rg*0.35;
  signal *= uFade;

  vec2 page = vec2(vUv.x, 1.0 - vUv.y)*uPageSize;
  vec2 fromCentre = vUv*2.0 - 1.0;
  float vignette = 1.0 - 0.38*smoothstep(0.5, 1.9, dot(fromCentre, fromCentre));

  // Scanlines three CSS pixels apart. A bright beam spreads and fills the gap.
  float gap = 0.5 + 0.5*cos(page.y*TAU/3.0);
  signal *= vignette*(1.0 - gap*mix(0.26, 0.10, clamp(signal.x, 0.0, 1.0)));

  vec3 colour = tube(signal);
  colour += PHOSPHOR*0.018*vignette;
  float sweep = 1.0 - smoothstep(0.0, 0.02, abs(fract(viewRay(vUv).y*0.5 + uTime*0.06) - 0.5));
  colour += sweep*0.03*PHOSPHOR;
  colour += grain(gl_FragCoord.xy)*0.022;
  colour *= 0.98 + 0.02*sin(uTime*47.0);
  fragColor = vec4(colour, 1.0);
}

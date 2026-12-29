// The green CRT, at full display resolution. Replaces a CSS filter and four animated page layers.
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uScene;
uniform sampler2D uBloom;
uniform float uPageWidth;  // window size in CSS pixels
uniform float uPageHeight;

const float SHARPEN = 0.45;
const float EXPOSURE = 1.25;

/** Black, then phosphor green, then white-cyan where there is energy or the tube is overdriven. */
vec3 tube(vec2 signal){
  float level = 1.0 - exp(-2.1*signal.x);
  float hot = 1.0 - exp(-1.5*signal.y);
  vec3 green = vec3(0.01, 0.98, 0.16)*level;
  vec3 colour = green + vec3(0.55, 0.0, 0.70)*smoothstep(0.82, 0.99, level);
  return mix(colour, mix(vec3(0.02, 0.98, 0.50), vec3(0.80, 0.99, 0.96), hot), smoothstep(0.0, 0.7, hot)*0.95);
}

/** The scene with its finest detail lifted, which also makes up for stretching it to the display. */
vec2 sharpened(vec2 uv){
  vec2 px = 1.0/uSceneSize;
  vec2 centre = texture(uScene, uv).rg;
  vec2 around = texture(uScene, uv + vec2(px.x, 0.0)).rg + texture(uScene, uv - vec2(px.x, 0.0)).rg
    + texture(uScene, uv + vec2(0.0, px.y)).rg + texture(uScene, uv - vec2(0.0, px.y)).rg;
  return max(centre + (centre - around*0.25)*SHARPEN, 0.0);
}

float flicker(){ return 0.72 + 0.18*sin(uTime*TAU/3.6) + 0.10*hash(vec3(floor(uTime*24.0/3.6))); }

float grain(vec2 pixel){
  return fract(sin(dot(pixel, vec2(12.9898, 78.233)) + fract(uTime)*91.7)*43758.5453) - 0.5;
}

void main(){
  vec2 pageSize = vec2(uPageWidth, uPageHeight);
  vec2 signal = sharpened(vUv)*EXPOSURE + texture(uBloom, vUv).rg*0.30;

  vec2 page = vec2(vUv.x, 1.0 - vUv.y)*pageSize;
  float fromCentre = length(page - pageSize*0.5)/length(pageSize*0.5);
  float mask = mix(1.0, 0.6, smoothstep(0.54, 0.80, fromCentre))*mix(1.0, 0.25, smoothstep(0.72, 1.0, fromCentre));
  vec2 fromEdge = min(page, pageSize - page);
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

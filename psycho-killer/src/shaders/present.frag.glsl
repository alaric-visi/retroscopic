// The green tube, at full display resolution. Replaces a page filter and four animated page layers.
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uScene;
uniform sampler2D uTrail;
uniform sampler2D uBloom;
uniform vec2 uPageSize;    // window size in CSS pixels

// Black, then phosphor green, then white-cyan where there is heat or the tube is overdriven.
vec3 tube(vec2 signal){
  float level = 1.0 - exp(-1.9*signal.x);
  float hot = 1.0 - exp(-1.6*signal.y);
  vec3 colour = vec3(0.01, 0.98, 0.16)*level + vec3(0.45, 0.0, 0.60)*smoothstep(0.86, 0.995, level);
  return mix(colour, mix(vec3(0.02, 0.95, 0.52), vec3(0.72, 1.0, 0.97), hot)*max(level, hot), smoothstep(0.05, 0.75, hot));
}

// Makes up for stretching the scene to the display.
vec2 sharpened(vec2 uv){
  vec2 px = 1.0/vec2(textureSize(uScene, 0));
  vec2 centre = texture(uScene, uv).rg;
  vec2 around = texture(uScene, uv + vec2(px.x, 0.0)).rg + texture(uScene, uv - vec2(px.x, 0.0)).rg
    + texture(uScene, uv + vec2(0.0, px.y)).rg + texture(uScene, uv - vec2(0.0, px.y)).rg;
  return max(centre + (centre - around*0.25)*0.5, 0.0);
}

float flicker(){ return 0.72 + 0.18*sin(uTime*TAU/3.6) + 0.10*hash11(floor(uTime*24.0/3.6)); }

float grain(vec2 pixel){
  return fract(sin(dot(pixel, vec2(12.9898, 78.233)) + fract(uTime)*91.7)*43758.5453) - 0.5;
}

void main(){
  vec2 scene = sharpened(vUv);
  vec2 afterglow = max(texture(uTrail, vUv).rg - scene, 0.0)*vec2(0.16, 0.05);
  vec2 signal = scene + afterglow + texture(uBloom, vUv).rg*vec2(0.34, 0.22);

  vec2 page = vec2(vUv.x, 1.0 - vUv.y)*uPageSize;
  float fromCentre = length(page - uPageSize*0.5)/length(uPageSize*0.5);
  float mask = mix(1.0, 0.6, smoothstep(0.54, 0.80, fromCentre))*mix(1.0, 0.25, smoothstep(0.72, 1.0, fromCentre));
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

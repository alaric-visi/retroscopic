// The night scope: iris, green phosphor, scanlines, grain, a curved picture and dark corners, in one pass.
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uScene;
uniform sampler2D uBloom;
uniform sampler2D uShafts;
uniform float uIris;         // how far the iris has opened
uniform float uFlicker;      // 0 for people who prefer less motion
uniform vec2 uPageSize;      // window size in CSS pixels

float film(float light){     // rolls off highlights instead of clipping them
  light = (light*(2.51*light + 0.03))/(light*(2.43*light + 0.59) + 0.14);
  return pow(clamp(light, 0.0, 1.0), 1.0/2.2);
}
void main(){
  float aspect = uPageSize.x/uPageSize.y;
  vec2 fromCentre = vUv - 0.5, square = fromCentre*vec2(aspect, 1.0);
  float r2 = dot(square, square);
  vec2 uv = 0.5 + fromCentre*(0.93 + 0.098*r2);
  if (any(lessThan(uv, vec2(0.0))) || any(greaterThan(uv, vec2(1.0)))){ fragColor = vec4(0.0, 0.0, 0.0, 1.0); return; }

  vec2 px = 0.6/vec2(textureSize(uScene, 0));
  float sharp = texture(uScene, uv).r;
  float soft = (texture(uScene, uv + px).r + texture(uScene, uv - px).r + texture(uScene, uv + vec2(px.x, -px.y)).r + texture(uScene, uv - vec2(px.x, -px.y)).r)*0.25;
  float scene = max(sharp + (sharp - soft)*0.35, 0.0);
  vec2 bloom = texture(uBloom, uv).rg;
  float light = scene + bloom.r*0.11 + texture(uShafts, uv).r;
  float l = smoothstep(0.02, 1.02, film(light*uIris))*0.97 + bloom.g*0.012;

  // Scope lines three CSS pixels apart. Bright lines spread and fill the gaps.
  float row = vUv.y*uPageSize.y/3.0 + uTime*0.6;
  float line = 0.5 + 0.5*cos(row*TAU);
  l *= 1.0 - (1.0 - line)*mix(0.26, 0.10, l);
  float frame = floor(uTime*24.0)*uFlicker;
  float grain = hash21(floor(vUv*uPageSize) + frame*vec2(7.13, 3.71));
  l += (grain - 0.5)*mix(0.085, 0.055, l);
  l *= 1.0 - uFlicker*(0.03*(0.5 + 0.5*sin(uTime*31.0)) + 0.02*hash11(floor(uTime*9.0)));

  float corner = sqrt(r2)/(0.5*sqrt(aspect*aspect + 1.0));
  vec3 colour = vec3(0.10, 1.0, 0.36)*l + vec3(0.7, 1.0, 0.8)*pow(max(l - 0.80, 0.0), 1.5)*1.6;
  colour *= smoothstep(1.04, 0.62, corner);
  colour += vec3(0.0, 0.022, 0.009)*(1.0 - smoothstep(0.0, 0.8, corner));
  fragColor = vec4(colour, 1.0);
}

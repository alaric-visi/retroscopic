// The finished picture, at display resolution.
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uScene;
uniform sampler2D uBloom;

float brightness(vec3 light){ return sqrt(min(dot(light, vec3(0.3, 0.6, 0.1)), 1.0)); }

// Smooths jagged outlines by blurring along them (after Timothy Lottes' FXAA), and sharpens
// everything else, which makes up for stretching the scene to the display.
vec3 cleaned(vec2 uv){
  vec2 px = 1.0/vec2(textureSize(uScene, 0));
  vec3 middle = texture(uScene, uv).rgb;
  vec3 nw = texture(uScene, uv + vec2(-px.x, px.y)).rgb, ne = texture(uScene, uv + px).rgb;
  vec3 sw = texture(uScene, uv - px).rgb, se = texture(uScene, uv + vec2(px.x, -px.y)).rgb;
  float m = brightness(middle), a = brightness(nw), b = brightness(ne), c = brightness(sw), d = brightness(se);
  float contrast = max(m, max(max(a, b), max(c, d))) - min(m, min(min(a, b), min(c, d)));

  vec3 sharp = max(middle + clamp((middle - (nw + ne + sw + se)*0.25)*0.45, -0.12, 0.12), 0.0);
  if (contrast < 0.10) return sharp;
  vec2 along = vec2((c + d) - (a + b), (a + c) - (b + d));
  along /= min(abs(along.x), abs(along.y)) + 0.04;
  along = clamp(along, -5.0, 5.0)*px;
  vec3 smoothed = 0.25*(texture(uScene, uv - along*0.5).rgb + texture(uScene, uv - along/6.0).rgb
    + texture(uScene, uv + along/6.0).rgb + texture(uScene, uv + along*0.5).rgb);
  return mix(sharp, smoothed, smoothstep(0.10, 0.28, contrast));
}

vec3 toned(vec3 x){ return clamp((x*(2.51*x + 0.03))/(x*(2.43*x + 0.59) + 0.14), 0.0, 1.0); }

void main(){
  vec3 light = cleaned(vUv) + texture(uBloom, vUv).rgb*0.16;
  vec2 size = 1.0/vec2(length(vec2(dFdx(vUv.x), dFdy(vUv.x))), length(vec2(dFdx(vUv.y), dFdy(vUv.y))));
  float fromMiddle = length((vUv - 0.5)*size/min(size.x, size.y));
  light *= mix(0.10, 1.0, smoothstep(1.12, 0.22, fromMiddle));
  vec3 colour = pow(toned(light), vec3(1.0/2.2));
  colour += (hash32(gl_FragCoord.xy + fract(uTime)*91.0) - 0.5)*0.014;
  fragColor = vec4(colour, 1.0);
}

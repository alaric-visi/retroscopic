// The green scope, at full display resolution. Replaces the original's page filter and overlays.
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uScene;
uniform sampler2D uBloom;
uniform sampler2D uHaze;
uniform float uDot;        // display pixels in one page pixel

// A little sharpening makes up for stretching the scene to the display.
vec2 sharpened(vec2 uv){
  vec2 px = 1.0/vec2(textureSize(uScene, 0));
  vec2 middle = texture(uScene, uv).rg;
  vec2 around = texture(uScene, uv + vec2(px.x, 0.0)).rg + texture(uScene, uv - vec2(px.x, 0.0)).rg
              + texture(uScene, uv + vec2(0.0, px.y)).rg + texture(uScene, uv - vec2(0.0, px.y)).rg;
  return max(middle + clamp((middle - around*0.25)*0.55, -0.15, 0.15), 0.0);
}

// The original's filter gave black, green, then white with a touch of cyan. The knot's light
// leans to lime on the way, and lamplight to jade.
vec3 phosphor(float x, float warmth){
  vec3 green = vec3(0.0, mix(min(x/0.62, 1.0), smoothstep(0.0, 0.62, x), 0.6), 0.10*x);
  green += mix(vec3(0.0, -0.04, 0.42), vec3(0.62, 0.0, 0.0), smoothstep(0.15, 0.75, warmth))*x*x;
  return mix(green, vec3(0.86, 1.0, 0.92), smoothstep(0.66, 1.0, x));
}

// The dark round edge of the tube. Dimming the light, not the finished colour, keeps whites from going grey.
float edges(vec2 page, vec2 size){
  float round_ = length((vUv - 0.5)*2.0)/1.41421;
  vec2 toEdge = min(page, size - page);
  return (1.0 - 0.3*smoothstep(0.54, 0.76, round_) - 0.55*smoothstep(0.76, 1.0, round_))
       * mix(0.5, 1.0, smoothstep(-40.0, 130.0, min(toEdge.x, toEdge.y)));
}

void main(){
  vec2 size = 1.0/vec2(dFdx(vUv.x), dFdy(vUv.y))/uDot;   // of the page
  vec2 page = vec2(vUv.x, 1.0 - vUv.y)*size;

  vec2 sum = sharpened(vUv) + texture(uHaze, vUv).rg + texture(uBloom, vUv).rg*0.34;
  float flicker = 0.675 + 0.225*sin(uTime*TAU/3.6 + 1.2) + 0.05*sin(uTime*TAU/0.9);
  sum.r += 0.012*flicker*fall(0.0, 0.62, length((vUv - vec2(0.5, 0.54))*vec2(1.0, size.y/size.x)));

  float x = 1.0 - exp(-sum.r*1.5);
  x = mix(x, smoothstep(0.0, 1.0, x), 0.35);   // deeper shadows, brighter lights
  x *= edges(page, size);
  vec3 colour = phosphor(x, clamp(sum.g/max(sum.r, 1e-4), 0.0, 1.0));

  // One dark line in every three, sliding down as before.
  float line = fract((page.y - uTime*240.0/7.0)/3.0)*3.0;
  float soft = 0.6/uDot;
  float dark = smoothstep(2.0 - soft, 2.0 + soft, line)*fall(3.0 - soft, 3.0 + soft, line);
  colour = mix(colour, vec3(0.0, 0.10, 0.03)*x, dark*0.34);

  colour += (hash(uint(gl_FragCoord.x) + uint(gl_FragCoord.y)*8192u + uint(uTime*60.0)*77777u) - 0.5)*0.016*(0.3 + x);
  fragColor = vec4(colour, 1.0);
}

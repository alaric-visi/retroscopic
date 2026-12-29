in vec3 vAt;
in vec3 vNormal;
in vec4 vSurf;
out vec4 fragColor;       // light, heat; the last number is how solid the water is

vec2 ripple(vec2 at, float size, vec2 drift){
  vec2 uv = at/size + drift, e = vec2(1.5/512.0, 0.0);
  float h = texture(uNoise, uv).r;
  return vec2(h - texture(uNoise, uv + e.xy).r, h - texture(uNoise, uv + e.yx).r);
}
void main(){
  float along = vAt.z + uScroll, edge = vAt.x - shoreEdge(along);
  if (edge < 0.0) discard;
  vec2 at = vec2(vAt.x, along);
  vec3 toEye = cameraPosition - vAt, eye = normalize(toEye);
  float distance = length(toEye), calm = smoothstep(0.0, 5.0, edge);

  vec2 slope = ripple(at, 4.0, vec2(uTime*0.05, uTime*0.013))*2.6 + ripple(at, 1.0, vec2(uTime*0.11, -uTime*0.03))*1.1
             + ripple(at, 16.0, vec2(uTime*0.02, 0.0))*4.0*calm;
  slope *= mix(0.35, 1.0, calm)*2.2;
  vec3 n = normalize(vNormal + vec3(slope.x, 0.0, slope.y));
  float facing = max(dot(n, eye), 0.0);
  vec3 mirrored = reflect(-eye, n); mirrored.y = abs(mirrored.y);

  float shadow = sunlight(vAt, 0.002), deep = smoothstep(0.4, 16.0, edge);
  float body = mix(0.055, 0.016, deep)*(0.6 + 0.8*max(dot(n, uSun), 0.0));
  // Low sun glows through the thin top of a wave.
  float thin = smoothstep(0.16, 0.75, vSurf.x)*(1.0 - 0.6*n.y);
  body += thin*(0.09 + 0.55*pow(max(dot(-eye, uSun), 0.0), 2.0));
  float bounce = fresnel(facing, 0.025);
  float image = skyLight(mirrored, 1.5 + distance*0.012);
  if (vAt.x < 7.0){           // the unicorn, in the shallows
    vec2 seen = texture(uMirror, (gl_FragCoord.xy + n.xz*vec2(160.0, 260.0))/uSceneSize).rg;
    image = mix(image, seen.r, seen.g*smoothstep(7.0, 3.0, edge));
  }
  float light = mix(body, image, bounce);
  float glint = max(dot(mirrored, uSun), 0.0);
  float sparkle = texture(uNoise, at/2.0 + vec2(uTime*0.13, uTime*0.09)).b;
  light += (pow(glint, 260.0)*5.0 + pow(glint, 40.0)*0.35 + pow(glint, 24.0)*smoothstep(0.93, 1.0, sparkle)*2.5)*shadow;

  // Foam: a lace of bubbles that breaks into holes as it thins.
  vec2 warp = (texture(uNoise, at/8.0 + uTime*0.01).rg - 0.5)*0.25;
  float lace = texture(uNoise, at/2.0 + warp + vec2(uTime*0.05, 0.0)).g*0.65 + texture(uNoise, at/0.5 - warp).g*0.25 + texture(uNoise, at/8.0 + warp).r*0.45;
  float lip = exp(-edge*5.0) + 0.55*exp(-edge*1.1);
  float rows = smoothstep(0.90, 1.0, sin(edge*2.1 + texture(uNoise, at/16.0).r*7.0 - uTime*0.25))*smoothstep(6.0, 1.5, edge)*0.35;
  float whitecaps = smoothstep(0.34, 0.62, vSurf.x)*smoothstep(20.0, 40.0, edge)*0.7;
  float amount = clamp(lip*0.9 + rows + vSurf.y*1.5 + vSurf.z*0.62 + whitecaps, 0.0, 1.3);
  float foam = smoothstep(1.02 - amount, 1.40 - amount, lace);
  // Thick foam is heaped up: it has lumps with a lit and a shaded side, and tumbles down the face of a wave.
  vec2 heaps = ripple(at*vec2(0.8, 1.0), 1.0, vec2(uTime*0.35, 0.0)*vSurf.y)*3.4 + ripple(at, 4.0, vec2(uTime*0.06, 0.0))*5.0;
  n = normalize(vNormal + vec3(heaps.x, 0.0, heaps.y)*(0.5 + vSurf.y));
  float bubbles = (0.55 + 0.45*lace)*(0.80 + 0.35*texture(uNoise, at*4.0).g);
  float white = (0.07 + 0.95*ambient(n) + 0.60*max(dot(n, uSun)*0.8 + 0.2, 0.0)*shadow + 0.25*pow(max(dot(-eye, uSun), 0.0), 3.0))*bubbles;
  light = mix(light, white, foam);

  float solid = max(mix(0.10, 0.97, smoothstep(0.0, 3.4, edge)), foam*0.96);
  solid = max(solid, bounce)*smoothstep(0.0, 0.035, edge);
  fragColor = vec4(haze(light, -toEye, 0.0075), 0.0, 0.0, solid);
}

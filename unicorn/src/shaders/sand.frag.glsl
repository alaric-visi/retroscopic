in vec3 vAt;
in vec3 vNormal;
out vec4 fragColor;

// Height of the sand's surface in metres: wind ripples where it is dry, runnels left by the water where it is wet.
float relief(vec2 at, float wet){
  float bend = texture(uNoise, at/8.0).r*2.2 + texture(uNoise, at/2.0).r*0.5;
  float ripples = 0.5 + 0.5*sin((at.x*7.5 + bend*3.2)*TAU*0.5);
  ripples = 1.0 - pow(1.0 - ripples, 1.6);
  float runnels = texture(uNoise, at/vec2(4.0, 1.0) + bend*0.05).r;
  float lumps = texture(uNoise, at/4.0).r*0.035 + texture(uNoise, at*2.0).r*0.004;
  return mix(ripples*0.0125 + lumps, runnels*0.006 + lumps*0.18, wet);
}
void main(){
  vec2 at = vec2(vAt.x, vAt.z + uScroll);
  vec3 toEye = cameraPosition - vAt, eye = normalize(toEye);
  float distance = length(toEye), near = smoothstep(26.0, 4.0, distance);
  float edge = at.x - shoreEdge(at.y);
  float tide = SHORE - 1.75 + 0.7*texture(uNoise, vec2(at.y/16.0, 0.3)).r;                 // the highest the water reaches
  float wet = smoothstep(tide - 0.7, tide + 0.25, at.x);
  float film = smoothstep(-1.5, -0.05, edge);                                             // water still draining away

  const float e = 0.012;
  float h = relief(at, wet);
  vec2 slope = vec2(relief(at + vec2(e, 0.0), wet) - h, relief(at + vec2(0.0, e), wet) - h)/e;
  slope *= mix(0.25, 1.0, near)*(1.0 - 0.93*film);
  vec3 n = normalize(vNormal - vec3(slope.x, 0.0, slope.y));

  float grain = texture(uNoise, at*3.0).b, coarse = texture(uNoise, at).r, patches = texture(uNoise, at/8.0 + 0.4).r;
  float colour = 0.40*(0.72 + 0.32*mix(0.5, grain, near) + 0.35*(coarse - 0.5) + 0.5*(patches - 0.5));
  colour *= 1.0 - 0.55*step(0.985, texture(uNoise, at*1.5 + 0.5).b)*near;                   // dark grains
  colour *= mix(1.0, 0.40, wet);
#ifdef DUNES
  float turf = smoothstep(0.50, 0.66, texture(uNoise, at/16.0).r*0.6 + texture(uNoise, at/2.0).r*0.4)*smoothstep(-15.0, -20.0, at.x);
  colour = mix(colour, 0.085, turf*0.8);
#endif
  float shadow = sunlight(vAt, 0.0025);
  float sun = max(dot(n, uSun), 0.0)*shadow;
  float light = colour*(sun*SUNLIGHT*2.1 + ambient(n)*1.15);
  light += step(0.996, grain)*pow(max(dot(reflect(-eye, normalize(n + (vec3(coarse, 1.0, patches) - vec3(0.5, 1.0, 0.5))*1.4)), uSun), 0.0), 6.0)*near*shadow*(1.0 - wet)*1.2;

#ifndef DUNES
  // Scraps of weed and shell along the high-water line.
  float above = (at.x - tide + 0.35)*3.2, line = exp(-above*above);
  float scraps = smoothstep(0.585, 0.64, texture(uNoise, at*vec2(2.0, 1.0)).r*0.55 + texture(uNoise, at*vec2(0.5, 0.25) + 0.2).r*0.45)*line;
  light *= 1.0 - 0.7*scraps;

  // Wet sand is a dull mirror; a film of water is a clear one.
  if (wet > 0.01){
    vec3 shine = normalize(vec3(-slope.x*0.35, 1.0, -slope.y*0.35)), away = reflect(-eye, shine);
    away.y = abs(away.y);
    float blur = mix(5.0, 1.0, film);
    vec2 centre = (gl_FragCoord.xy + shine.xz*vec2(260.0, 420.0))/uSceneSize, spread = vec2(0.0, mix(5.0, 0.8, film))/uSceneSize;
    vec2 seen = (texture(uMirror, centre).rg*2.0 + texture(uMirror, centre + spread).rg + texture(uMirror, centre - spread).rg
               + texture(uMirror, centre + spread*2.2).rg + texture(uMirror, centre - spread*2.2).rg)/6.0;
    float image = skyLight(away, blur)*(1.0 - seen.g) + seen.r;
    float mirror = fresnel(dot(shine, eye), 0.035)*mix(0.62, 1.0, film)*wet;
    light = mix(light, image, clamp(mirror*1.25, 0.0, 0.92));
    light += pow(max(dot(away, uSun), 0.0), mix(60.0, 400.0, film))*mix(0.25, 2.0, film)*wet*shadow;
  }
  // Foam stranded by the last wave.
  float lace = texture(uNoise, at/2.0).g*0.7 + texture(uNoise, at*2.0).g*0.3;
  float stranded = smoothstep(0.55, 0.85, lace*smoothstep(-0.9, 0.0, edge)*1.15);
  light = mix(light, 0.32 + 0.3*sun, stranded*0.6*step(edge, 0.0));
#endif
  fragColor = vec4(haze(light, -toEye, 0.0095), 0.0, 0.0, 1.0);
}

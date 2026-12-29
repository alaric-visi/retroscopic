// Paints part of the sky image: dusk, sunlit layers of cloud, and low hills inland. Refreshed a strip at a time.
in vec2 vUv;
out vec4 fragColor;

const float CLOUD_BASE = 1.0, CLOUD_DEPTH = 0.5;    // height above the beach, in units of about a kilometre

float duskLight(vec3 d){
  float h = d.y;
  float light = mix(0.50, 0.33, smoothstep(0.0, 0.07, h));
  light = mix(light, 0.085, smoothstep(0.05, 0.36, h));
  light = mix(light, 0.012, smoothstep(0.28, 0.9, h));
  float near = max(dot(d, uSun), 0.0);
  return light*(0.62 + 0.38*near) + 0.24*pow(near, 6.0) + 0.55*pow(near, 60.0);
}
// The noise image stacked into a volume: slices slide sideways with height.
float cloud(vec3 p){
  float height = (p.y - CLOUD_BASE)/CLOUD_DEPTH;
  if (height < 0.0 || height > 1.0) return 0.0;
  vec2 at = p.xz*vec2(0.055, 0.085) + vec2(uTime*0.0004, 0.0);
  float large = textureLod(uNoise, at, 0.0).r;
  float fine = textureLod(uNoise, at*4.0 + height*vec2(0.13, 0.21), 0.0).r;
  float wisps = textureLod(uNoise, at*13.0 - height*vec2(0.31, 0.17), 0.0).r;
  float shape = large*0.62 + fine*0.27 + wisps*0.13;
  float body = smoothstep(0.0, 0.18, height)*smoothstep(1.0, 0.35, height);
  return smoothstep(0.52, 0.70, shape*mix(0.86, 1.0, body))*body;
}
float hills(float compass){
  return 0.034*textureLod(uNoise, vec2(compass*3.0, 0.37), 1.0).r + 0.010*textureLod(uNoise, vec2(compass*14.0, 0.71), 0.0).r;
}
void main(){
  float compass = (vUv.x - 0.5)*TAU, up = vUv.y*vUv.y, level = sqrt(max(1.0 - up*up, 0.0));
  vec3 d = vec3(cos(compass)*level, up, sin(compass)*level);
  float sky = duskLight(d), light = sky, near = max(dot(d, uSun), 0.0);

  // March through the layer of cloud, gathering sunlight that makes it through.
  float slant = max(d.y, 0.02);
  float start = CLOUD_BASE/slant, stop = min((CLOUD_BASE + CLOUD_DEPTH)/slant, start + 14.0);
  const int STEPS = 28;
  float pace = (stop - start)/float(STEPS), clear = 1.0, gathered = 0.0;
  float jitter = hash21(gl_FragCoord.xy);
  for (int i = 0; i < STEPS; i++){
    vec3 p = d*(start + pace*(float(i) + jitter));
    float thick = cloud(p);
    if (thick > 0.01){
      float shade = cloud(p + uSun*0.35)*0.9 + cloud(p + uSun*0.9 + vec3(0.0, 0.05, 0.0))*0.7;
      float lit = exp(-shade*2.2)*(0.42 + 1.5*pow(near, 5.0) + 0.6*pow(near, 40.0));
      float glow = 0.05 + 0.10*(1.0 - (p.y - CLOUD_BASE)/CLOUD_DEPTH);
      float stopped = 1.0 - exp(-thick*pace*5.0);
      gathered += clear*stopped*(lit + glow);
      clear *= 1.0 - stopped;
      if (clear < 0.02) break;
    }
  }
  float distant = smoothstep(0.035, 0.13, d.y);                    // far clouds melt into the haze
  light = mix(sky, sky*clear + gathered, distant);
  // High streaks of ice cloud.
  vec2 streak = d.xz/(d.y + 0.12)*vec2(0.11, 0.42);
  float ice = smoothstep(0.52, 0.82, textureLod(uNoise, streak*0.5, 0.0).r*0.7 + textureLod(uNoise, streak*2.0, 0.0).r*0.3);
  light += clear*ice*smoothstep(0.10, 0.3, d.y)*(0.05 + 0.22*pow(near, 3.0));

  float inland = smoothstep(0.1, -0.5, d.x);
  float ridge = hills(vUv.x)*inland + 0.4*hills(vUv.x + 0.4)*inland;
  float land = smoothstep(ridge + 0.0012, ridge - 0.0012, d.y)*step(0.001, inland);
  light = mix(light, mix(0.30, 0.13, smoothstep(0.0, 0.03, d.y)), land*0.8);
  fragColor = vec4(max(light, 0.0), 0.0, 0.0, 1.0);
}

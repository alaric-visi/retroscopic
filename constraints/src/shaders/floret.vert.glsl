// The core: florets on a dome, each turned by the golden angle from the last, like a sunflower.
layout(location = 0) in vec3 aBall;
layout(location = 1) in float aIndex;
void main(){
  float share = (aIndex + 0.5) / FLORETS;
  float height = 1.0 - share*1.16;                       // equal steps in height give equal areas
  float ringed = sqrt(max(1.0 - height*height, 0.0));
  vec3 normal = normalize(vec3(ringed*direction(aIndex*GOLDEN_ANGLE + uTime*0.06), height));

  float wave = sin(ringed*15.0 - uTime*1.6) * 0.5 + 0.5; // ripples run from the middle to the rim
  float size = CORE_RADIUS * sqrt(2.32/FLORETS) * 1.02;
  float tall = mix(1.4, 2.6, wave) * mix(0.8, 1.2, ringed);
  vec3 teardrop = vec3(aBall.xy * (1.0 - 0.42*aBall.z), aBall.z);
  vPosition = normal*(CORE_RADIUS*0.93) + orient(teardrop, normal, tall)*size;
  vNormal = normalize(orient(aBall, normal, 1.0/tall));

  // White-hot in the middle, green by the rim, as the original's glow was.
  float heat = exp(-ringed*ringed*7.0);
  float tip = smoothstep(-0.2, 1.0, aBall.z);
  vSurface = vec2(0.0);
  vLight = vec2(1.0 - 0.15*ringed, mix(0.0, 1.0, tip*tip) * (1.5*heat + 0.42*(1.0 - ringed*0.6)*(0.35 + 1.1*wave)));
  vPulse = 0.0;
  gl_Position = uViewProj * vec4(vPosition, 1.0);
}

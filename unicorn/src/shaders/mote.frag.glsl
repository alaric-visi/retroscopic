in vec2 vUv;
flat in int vLook;            // 0 sparkle, 1 water, 2 sand, 3 mist
in float vStrength;
in float vSun;
out vec4 fragColor;           // light and heat already dimmed by how solid the mote is
void main(){
  float r = length(vUv);
  if (r > 1.0 || vStrength <= 0.0) discard;
  float light, solid = 0.0, heat = 0.0;
  if (vLook == 0){
    vec2 a = abs(vUv);
    float star = max(0.0, 1.0 - a.x*9.0)*max(0.0, 1.0 - a.y) + max(0.0, 1.0 - a.y*9.0)*max(0.0, 1.0 - a.x);
    light = (pow(1.0 - r, 3.0)*1.4 + star*0.8)*1.5;
    heat = light*0.3;
  } else if (vLook == 1){
    // A drop is a tiny lens: bright rim and a glint, clear in the middle.
    float rim = smoothstep(0.45, 0.9, r)*smoothstep(1.0, 0.9, r), glint = smoothstep(0.35, 0.1, length(vUv - vec2(-0.25, 0.4)));
    solid = smoothstep(1.0, 0.75, r)*0.6;
    light = solid*(0.42 + 0.3*vSun) + (rim*0.25 + glint*1.6)*(0.35 + 0.65*vSun);
  } else if (vLook == 2){
    solid = smoothstep(1.0, 0.6, r)*0.95;
    light = solid*(0.10 + 0.14*vSun*max(vUv.y + 0.6, 0.0));
  } else {
    solid = pow(1.0 - r, 1.5)*0.20*(0.5 + texture(uNoise, vUv*0.12 + vStrength*0.1).r);
    light = solid*(0.30 + 0.45*vSun);
    heat = solid*0.6;
  }
  fragColor = vec4(light, heat, 0.0, solid)*vStrength;
}

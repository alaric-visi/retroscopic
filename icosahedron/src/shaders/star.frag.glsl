// The star in the cage: cells of plasma with dark lanes and bright filaments.
in vec3 vWorld;
in vec3 vLocal;
out vec4 fragColor;
void main(){
  vec3 p = vLocal*9.0;
  vec3 drift = vec3(noise(p*0.7 + uTime*0.25), noise(p*0.7 + 19.0 - uTime*0.21), noise(p*0.7 + 41.0 + uTime*0.17));
  float cells = noise(p*1.3 + drift*3.4);
  float filaments = pow(1.0 - abs(noise(p*3.1 + drift*5.0 - uTime*0.4)*2.0 - 1.0), 5.0);
  float grain = noise(p*9.0 + drift*6.0);
  float facing = clamp(dot(normalize(vWorld), normalize(cameraPosition - vWorld)), 0.0, 1.0);
  float heat = (0.16 + 0.75*cells*cells + 0.75*filaments + 0.16*grain) * (0.45 + 0.55*facing) + 0.7*pow(1.0 - facing, 3.0);
  heat *= 0.62*starPulse();
  fragColor = vec4(heat, heat*0.7, 0.0, 1.0);
}

// Veins, antennae, spine and proboscis: ringed cords with light passing along them.
in vec3 vWorld;
in vec3 vNormal;
in vec3 vLook;
out vec4 fragColor;
void main(){
  float along = vLook.x, rings = vLook.z;
  float groove = rings > 0.0 ? 0.5 + 0.5*cos(along*rings*TAU) : 1.0;
  Surface s;
  s.normal = normalize(vNormal);
  s.albedo = vLook.y * mix(0.45, 1.25, groove);
  s.gloss = 0.75;
  s.through = 0.0;
  s.cavity = mix(0.45, 1.0, groove);
  s.glow = (rings > 0.0 ? 0.16 : 0.55)*pulse(along, uTime*0.16 + vLook.y*7.0, 0.05) + 0.12*smoothstep(0.93, 1.0, along);
  fragColor = vec4(shade(s, vWorld), 0.0, 1.0);
}

in vec3 vWorld;
in vec3 vNormal;
in vec2 vLook;
out vec4 fragColor;
void main(){
  float along = vLook.x;
  Surface s;
  s.normal = normalize(vNormal);
  s.albedo = vLook.y * mix(0.35, 1.30, along);     // darker at the root, where hairs shade each other
  s.gloss = 0.35;
  s.through = 0.5;
  s.cavity = mix(0.4, 1.0, smoothstep(0.0, 0.5, along));
  s.glow = 0.0;
  fragColor = vec4(shade(s, vWorld), 0.0, 1.0);
}

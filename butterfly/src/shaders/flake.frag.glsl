in vec3 vWorld;
in vec3 vNormal;
in vec2 vCorner;
flat in float vFade;
out vec4 fragColor;
void main(){
  Surface s;
  s.normal = normalize(vNormal);
  if (dot(s.normal, eyeDirection(vWorld)) < 0.0) s.normal = -s.normal;
  s.albedo = 0.55 * (0.8 + 0.2*cos(vCorner.x*12.0));
  s.gloss = 0.7;
  s.through = 0.6;
  s.cavity = 1.0;
  s.glow = 0.0;
  fragColor = vec4(shade(s, vWorld)*vFade, 0.0, 1.0);
}

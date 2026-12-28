in vec2 vLight;
in float vSpikes;
out vec4 fragColor;
void main(){
  vec2 p = gl_PointCoord*2.0 - 1.0;
  float r2 = dot(p, p);
  float soft = max(1.0 - r2, 0.0);
  float disc = (exp(-7.0*r2) + 0.15*soft)*soft;
  float core = exp(-90.0*r2);
  float cross = (exp(-44.0*abs(p.x)) + exp(-44.0*abs(p.y)))*soft*soft*soft*0.5;
  fragColor = vec4(vLight*mix(disc, core*1.6 + cross, vSpikes), 0.0, 1.0);
}

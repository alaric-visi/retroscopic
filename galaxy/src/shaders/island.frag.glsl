in vec2 vLight;
in vec2 vTilt;
in float vSpin;
out vec4 fragColor;
void main(){
  vec2 p = mat2(vTilt.x, vTilt.y, -vTilt.y, vTilt.x)*(gl_PointCoord*2.0 - 1.0);
  p.y *= mix(1.2, 4.5, vSpin);
  float r = length(p);
  float arms = 0.5 + 0.5*cos(2.0*atan(p.y, p.x) - 7.0*log(r + 0.08)*(vSpin > 0.5 ? 1.0 : -1.0));
  float light = exp(-4.0*r)*mix(1.0, arms, smoothstep(0.08, 0.35, r)) + exp(-60.0*r*r);
  fragColor = vec4(vLight*light*smoothstep(1.0, 0.6, r), 0.0, 1.0);
}

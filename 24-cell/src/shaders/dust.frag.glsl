in float vBright;
out vec4 fragColor;
void main(){
  float r = length(gl_PointCoord - 0.5) * 2.0;
  float disc = 1.0 - smoothstep(0.2, 1.0, r);
  fragColor = vec4(vBright*disc, vBright*disc*0.3, 0.0, 1.0);
}

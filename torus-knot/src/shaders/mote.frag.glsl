in float vBright;
in float vWarmth;
out vec4 fragColor;
void main(){
  float away = length(gl_PointCoord - 0.5)*2.0;
  fragColor = vec4(light(vBright*exp(-away*away*4.0)*fall(0.7, 1.0, away), vWarmth), 0.0, 0.0);
}

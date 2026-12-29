flat in float vStrength;
out vec4 fragColor;
void main(){
  float off = length(gl_PointCoord*2.0 - 1.0);
  float light = vStrength*(exp(-off*off*18.0)*1.6 + exp(-off*4.0)*0.22)*fall(0.6, 1.0, off);
  fragColor = vec4(light, light, 0.0, 0.0);
}

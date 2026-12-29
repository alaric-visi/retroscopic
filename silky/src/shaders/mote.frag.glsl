in vec2 vLight;
out vec4 fragColor;
void main(){
  float r = length(gl_PointCoord*2.0 - 1.0);
  fragColor = vec4(vLight*smoothstep(1.0, 0.2, r), 0.0, 1.0);
}

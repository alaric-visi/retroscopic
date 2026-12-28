in float vLight;
out vec4 fragColor;
void main(){
  float r = length(gl_PointCoord - 0.5) * 2.0;
  fragColor = vec4(vLight * smoothstep(1.0, 0.2, r), 0.0, 0.0, 0.0);
}

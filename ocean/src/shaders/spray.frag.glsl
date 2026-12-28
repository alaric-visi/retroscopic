in vec2 vOn;
in float vLight;
out vec4 fragColor;
void main(){
  float drop = smoothstep(1.0, 0.2, length(vOn));
  fragColor = vec4(vec2(1.0, 0.45)*drop*vLight, 0.0, 1.0);
}

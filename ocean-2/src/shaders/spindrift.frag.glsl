in vec2 vOn;
in float vLight;
flat in float vSeed;
out vec4 fragColor;
void main(){
  float wisp = 0.65 + 0.5*noises(vOn*vec2(1.8, 3.0) + vSeed*3.7, 0.25).x + 0.25*noises(vOn*vec2(6.0, 9.0) + vSeed, 0.75).y;
  float puff = smoothstep(1.0, 0.0, length(vOn))*clamp(wisp, 0.0, 1.0);
  fragColor = vec4(vec2(1.0, 0.15)*puff*vLight, 0.0, 1.0);
}

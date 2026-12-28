in vec2 vAcross;
flat in float vHalfLength;
flat in vec2 vLie;
flat in float vStrength;
out vec4 fragColor;
void main(){
  vec2 q = vec2(max(abs(vAcross.x) - vHalfLength + 1.0, 0.0), vAcross.y);
  float away = length(q);
  float cover = smoothstep(1.4, 0.6, away)*vStrength;
  float light = (0.08 + 0.95*brush(vLie))*(0.45 + 0.55*smoothstep(0.8, 0.0, abs(vAcross.y - 0.25)));
  fragColor = vec4(light*cover, 0.0, 0.0, cover*0.75);
}

layout(location=0) in vec2 aUv;
out vec3 vPlace;
out vec3 vNormal;
out vec3 vSeed;       // its brightness, its pulse, a random number
void main(){
  vec2 cell = vec2(gl_InstanceID % PEARLS, gl_InstanceID/PEARLS);
  vec2 uv = pearlUv(cell);
  float d = fromMiddle(uv);
  float pulse = pulseAt(d);
  float radius = mix(11.5, 5.0, d)*(1.0 + 0.55*pulse);
  Silk silk = silkAt(uv);
  vec3 front = normalize(cross(silk.across, silk.up));

  float turn = aUv.x*TAU, lift = (aUv.y - 0.5)*TAU*0.5;
  vNormal = vec3(cos(lift)*cos(turn), sin(lift), cos(lift)*sin(turn));
  vPlace = silk.place + front*radius*0.75 + vNormal*radius;
  vSeed = vec3(0.12 + 0.88*(1.0 - d), pulse, hash21(cell));
  gl_Position = project(vPlace);
}

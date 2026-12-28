// A strand is a soft glow with a bright thread in it. Close up, the thread turns out to be three, wound together.
in vec2 vAcross;
in vec2 vLight;
in float vWind;
out vec4 fragColor;

void main(){
  float halfWidth = vAcross.y;
  float x = vAcross.x/halfWidth;
  float inside = 1.0 - smoothstep(halfWidth - 0.5, halfWidth + 0.7, abs(vAcross.x));
  float plain = 0.55 + 0.6*exp(-3.0*x*x);

  float wound = 0.10;
  for (int i = 0; i < 3; i++){
    float turn = vWind + float(i)*TAU/3.0;
    float off = (x - 0.62*sin(turn))/0.30;
    wound += max(1.0 - off*off, 0.0)*(0.75 + 0.65*cos(turn));
  }
  float body = mix(plain, wound, smoothstep(1.8, 4.0, halfWidth));
  fragColor = vec4(max(vLight, 0.0)*inside*body, 0.0, 0.0);
}

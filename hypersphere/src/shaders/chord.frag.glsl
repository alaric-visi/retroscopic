// A hair-thin line with pulses running along it.
in vec2 vAcross;
in vec2 vLight;
in float vWind;
out vec4 fragColor;

void main(){
  float inside = 1.0 - smoothstep(vAcross.y - 0.5, vAcross.y + 0.7, abs(vAcross.x));
  float pulse = exp(-fract(vWind)*22.0);
  fragColor = vec4(vLight.x*(1.0 + 2.5*pulse), vLight.y*0.35*pulse, 0.0, 0.0)*inside;
}

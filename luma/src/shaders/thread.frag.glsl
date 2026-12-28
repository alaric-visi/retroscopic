in float vAlong;
in float vStrength;
in vec3 vPos;
flat in float vSeed;
out vec4 fragColor;

void main(){
  float wave = lampWave(vPos);
  float gap = vAlong - fract(uTime*0.45 + vSeed);
  float pulse = exp(-gap*gap*900.0) * wave;
  float signal = (0.10 + 0.55*wave*wave + 2.2*pulse) * vStrength * distanceFade(vPos);
  fragColor = vec4(signal, pulse*0.35*vStrength, 0.0, 0.0);
}

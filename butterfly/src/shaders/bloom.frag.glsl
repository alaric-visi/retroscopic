// One step of the bloom pyramid. Going down it blurs and halves; going up it blurs and is
// added to the level above.
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uSource;
uniform float uExtract;   // 1 on the first step: keep only glow and hot highlights
uniform float uGain;
void main(){
  vec2 px = 1.0 / vec2(textureSize(uSource, 0));
  vec2 sum = texture(uSource, vUv).rg * 4.0;
  for (int i = 0; i < 4; i++){
    vec2 corner = vec2(float(i & 1), float(i >> 1))*2.0 - 1.0;
    sum += texture(uSource, vUv + corner*px).rg * 2.0;
    sum += texture(uSource, vUv + (i < 2 ? vec2(corner.x, 0.0) : vec2(0.0, corner.x))*px*1.5).rg;
  }
  sum /= 16.0;
  float light = mix(sum.r, sum.g + max(sum.r - 0.9, 0.0)*0.5, uExtract);
  fragColor = vec4(light*uGain, 0.0, 0.0, 1.0);
}

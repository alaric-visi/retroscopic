// One step of the bloom pyramid. Going down it blurs and halves; going up it blurs and is
// added to the level above.
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uSource;
uniform float uExtract;    // 1 on the first step: keep only what is bright
uniform float uGain;
void main(){
  vec2 px = 1.0/vec2(textureSize(uSource, 0));
  vec3 sum = texture(uSource, vUv).rgb*4.0;
  for (int i = 0; i < 4; i++){
    vec2 diagonal = vec2(float(i & 1), float(i >> 1))*2.0 - 1.0;
    sum += texture(uSource, vUv + diagonal*px).rgb*2.0;
    sum += texture(uSource, vUv + (i < 2 ? vec2(diagonal.x, 0.0) : vec2(0.0, diagonal.x))*px*1.5).rgb;
  }
  sum /= 16.0;
  float keep = mix(1.0, smoothstep(0.45, 1.6, max(sum.r, max(sum.g, sum.b))), uExtract);
  fragColor = vec4(min(sum, 6.0)*keep*uGain, 0.0);
}

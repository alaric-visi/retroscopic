// Everything that makes the slime thicker or thinner, added up.
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uFolds;
uniform sampler2D uTrail;
uniform sampler2D uSkin;
void main(){
  // Surface tension: the broad folds are rounded off, and only a trace of the fine ones shows.
  float broad = smoothly(uFolds, vUv, 4).g, fine = textureLod(uFolds, vUv, 1.5).r;
  float swell = smoothstep(-0.36, 0.60, broad);
  float vein = 1.0 - exp(-0.55*textureLod(uTrail, vUv, 0.6).r);
  float thickness = 0.030 + 0.27*swell + 0.022*fine + 0.012*vein + texture(uSkin, vUv).r;
  const float LEAST = 0.008;    // a finger cannot push through the floor
  thickness = LEAST + 0.5*(thickness - LEAST + sqrt(sq(thickness - LEAST) + 0.0004));
  fragColor = vec4(thickness, 0.0, 0.0, 1.0);
}

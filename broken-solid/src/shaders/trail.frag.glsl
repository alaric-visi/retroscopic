// Phosphor persistence. Taking the max of new and faded-old light can only lose energy.
// The small blur is light spreading in the phosphor; it also hides stepped ghosts of fast edges.
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uScene;
uniform sampler2D uPrevious;
uniform float uDecay;
void main(){
  vec2 px = 0.75 / vec2(textureSize(uPrevious, 0));
  vec2 previous = vec2(0.0);
  for (int i = 0; i < 4; i++) previous += texture(uPrevious, vUv + px*(vec2(float(i & 1), float(i >> 1))*2.0 - 1.0)).rg;
  fragColor = vec4(max(texture(uScene, vUv).rg, previous*0.25*uDecay), 0.0, 1.0);
}

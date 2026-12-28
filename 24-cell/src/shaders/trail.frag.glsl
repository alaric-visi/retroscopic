// Phosphor persistence. Taking the max of new and faded-old light can only ever
// lose energy, so it cannot blow up. The small blur is light spreading in the
// phosphor; it also melts the repeated ghost copies of fast-moving edges.
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uScene;
uniform sampler2D uPrevious;
uniform float uDecay;
void main(){
  vec2 px = 0.75 / vec2(textureSize(uPrevious, 0));
  vec2 previous = 0.25 * (
    texture(uPrevious, vUv + px*vec2( 1.0,  1.0)).rg + texture(uPrevious, vUv + px*vec2(-1.0,  1.0)).rg +
    texture(uPrevious, vUv + px*vec2( 1.0, -1.0)).rg + texture(uPrevious, vUv + px*vec2(-1.0, -1.0)).rg);
  fragColor = vec4(max(texture(uScene, vUv).rg, previous*uDecay), 0.0, 1.0);
}

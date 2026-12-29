// The original's folds: r = the value it coloured in, g = the same without its fine detail, ba = the drag.
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uWarp;
void main(){
  vec3 warp = smoothly(uWarp, vUv, 0).xyz;
  vec3 q = vec3(worldAt(vUv), uFlow*1.5) + WARP*warp;
  fragColor = vec4(fbm(q), warp.xy);
}

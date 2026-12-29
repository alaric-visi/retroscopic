// How far the original formula drags each point of the slime.
in vec2 vUv;
out vec4 fragColor;
void main(){
  vec3 p = vec3(worldAt(vUv), uFlow);
  fragColor = vec4(fbm(p).x, fbm(p + vec3(5.2, 1.3, 1.7)).x, fbm(p + vec3(3.1, 7.4, 2.1)).x, 0.0);
}

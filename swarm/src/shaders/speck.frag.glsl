// Parts too small on screen to need more than the light at their corners.
in vec3 vLook;
in vec2 vUv;
flat in int vPart;
out vec4 fragColor;
uniform sampler2D uWing;
void main(){
  vec2 wing = vPart == WING ? texture(uWing, vUv.yx).rg : vec2(0.3, 1.0);
  fragColor = vec4(vLook.xy, 0.0, vLook.z)*wing.g*(0.7 + wing.r);
}

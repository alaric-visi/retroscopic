// The tube goes on glowing for a moment where something bright has passed.
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uBright;
uniform sampler2D uAfterglow;
uniform float uFade;
void main(){
  vec2 was = max(texture(uAfterglow, vUv).rg*uFade - 0.002, 0.0);
  fragColor = vec4(max(texture(uBright, vUv).rg, was), 0.0, 0.0);
}

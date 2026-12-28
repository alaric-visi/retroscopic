in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uBeams;
void main(){
  fragColor = vec4(texture(uBeams, vUv).r*0.12, 0.0, 0.0, 0.0);
}

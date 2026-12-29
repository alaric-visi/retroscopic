in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uHaze;
void main(){ fragColor = texture(uHaze, vUv); }

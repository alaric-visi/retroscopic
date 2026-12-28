// Lays down the finished gas, ready for the stars to be added on top.
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uGas;
void main(){ fragColor = vec4(texture(uGas, vUv).rg, 0.0, 1.0); }

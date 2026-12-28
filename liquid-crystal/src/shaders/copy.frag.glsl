// Lays down the finished crystal at its true brightness, ready for things to float over it.
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uPicture;
void main(){ fragColor = vec4(unsqueeze(texture(uPicture, vUv).rg), 0.0, 1.0); }

// Thin marks made of light alone.
in vec2 vLight;        // signal, glow
out vec4 fragColor;
void main(){ fragColor = vec4(vLight, 0.0, 1.0); }

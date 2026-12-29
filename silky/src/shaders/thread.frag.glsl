in vec2 vLight;
in float vAcross;
out vec4 fragColor;
void main(){ fragColor = vec4(vLight*(1.0 - 0.55*vAcross*vAcross), 0.0, 1.0); }

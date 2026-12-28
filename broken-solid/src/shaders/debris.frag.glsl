in vec3 vWorld;
in vec3 vNormal;
in float vHeat;
out vec4 fragColor;
void main(){
  Surface s = Surface(normalize(vNormal), 0.7, 0.55, 0.7, 1.0, vHeat*0.9);
  fragColor = vec4(shade(s, vWorld), 0.0, 1.0);
}

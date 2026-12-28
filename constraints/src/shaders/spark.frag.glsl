in float vBright;
out vec4 fragColor;
void main(){
  float soft = smoothstep(0.5, 0.1, length(gl_PointCoord - 0.5));
  fragColor = vec4(vBright*soft, vBright*soft*0.35, 0.0, 1.0);
}

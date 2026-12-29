flat in vec2 vMiddle;
flat in vec2 vAmount;
out vec4 fragColor;
void main(){
  vec2 off = abs(gl_FragCoord.xy - vMiddle);
  vec2 share = mix(0.5*max(1.5 - off, 0.0)*max(1.5 - off, 0.0), 0.75 - off*off, lessThan(off, vec2(0.5)));
  fragColor = vec4(vAmount*share.x*share.y, 0.0, 0.0);
}

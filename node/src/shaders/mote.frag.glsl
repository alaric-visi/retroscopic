in float vLight;
out vec4 fragColor;

void main(){
  float r = length(gl_PointCoord - 0.5)*2.0;
  float disc = smoothstep(1.0, 0.45, r)*(0.65 + 0.5*r*r);   // a little brighter at the rim, like a droplet
  fragColor = vec4(disc*vLight, 0.0, 0.0, 1.0);
}

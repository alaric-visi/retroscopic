layout(location=0) in vec2 aUv;
out vec3 vPlace;
out vec3 vAcross;
out vec3 vUp;
out vec2 vUv;
out float vHollow;
void main(){
  Silk silk = silkAt(aUv);
  vPlace = silk.place;
  vAcross = silk.across;
  vUp = silk.up;
  vHollow = silk.hollow;
  vUv = aUv;
  gl_Position = project(silk.place);
}

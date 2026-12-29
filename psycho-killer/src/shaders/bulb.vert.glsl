layout(location = 0) in vec3 aBall;
out vec3 vPosition;
out vec3 vNormal;
flat out vec3 vBulb;       // value, heat, seed

void main(){
  Spoke spoke = spokeOf(gl_InstanceID);
  vNormal = aBall;
  vPosition = spoke.to + aBall*spoke.bulb;
  vBulb = vec3(spoke.value, heatOf(spoke.value), hash11(float(gl_InstanceID) + 3.0));
  gl_Position = uViewProj*vec4(vPosition, 1.0);
}

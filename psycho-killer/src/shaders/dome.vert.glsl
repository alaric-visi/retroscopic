layout(location = 0) in vec3 aBall;
out vec3 vPosition;
out vec3 vBall;
flat out int vCluster;

void main(){
  vCluster = gl_InstanceID;
  vBall = aBall;
  float grown = uPhase.z*(1.0 + 0.4*(1.0 - uPhase.z));
  vPosition = uCluster[vCluster].xyz + aBall*uCluster[vCluster].w*grown;
  gl_Position = uViewProj*vec4(vPosition, 1.0);
}

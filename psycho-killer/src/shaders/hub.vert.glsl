void main(){
  float size = uWordPlace[gl_InstanceID].w;
  placeTurned(uWordPlace[gl_InstanceID].xyz, wordFrame(gl_InstanceID), 0.0, size, size);
  vRibs = vec2(aProfile.z > 0.9 ? aTurn.x*48.0 : 0.0, 0.0);
  float beat = 0.75 + 0.25*sin(uTime*2.4 + float(gl_InstanceID));
  vLight = vec2(1.0, aTurn.y*beat*(0.5 + 0.7*uWordUp[gl_InstanceID].w));
}

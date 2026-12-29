void main(){
  Spoke spoke = spokeOf(gl_InstanceID);
  placeTurned(spoke.to, frameAlong(spoke.axis), 0.0, spoke.bulb, spoke.bulb);
  vRibs = vec2(aTurn.x*14.0, 0.0);
  vLight = vec2(1.0, 0.0);
}

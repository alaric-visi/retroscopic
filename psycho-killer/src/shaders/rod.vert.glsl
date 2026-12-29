void main(){
  Spoke spoke = spokeOf(gl_InstanceID);
  float reach = max(length(spoke.to - spoke.from), 0.5);
  placeTurned(spoke.from, frameAlong(spoke.axis), 0.0, spoke.rod, reach);
  vRibs = vec2(0.0);
  vLight = vec2(0.9, 0.0);
}

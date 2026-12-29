// First the sum of each word's vector, then the axes of embedding space.
void main(){
  bool sum = gl_InstanceID < WORDS;
  int axis = gl_InstanceID - WORDS;
  float size = sum ? uWordPlace[gl_InstanceID].w : 1.0;
  vec3 way = sum ? uWordSum[gl_InstanceID].xyz : uAxis[axis].xyz;
  vec3 origin = sum ? uWordPlace[gl_InstanceID].xyz + wordFrame(gl_InstanceID)[2]*34.0*size : vec3(0.0);
  float reach = max(length(way), 0.01);
  float girth = size*min(reach/40.0, 1.0)*(sum ? 1.1 : 1.0);
  vec3 along = reach > 0.01 ? way/reach : vec3(0.0, 0.0, 1.0); // an axis has no length outside its phase
  placeTurned(origin, frameAlong(along), 0.0, max(girth, 1e-3), reach/100.0);
  vRibs = vec2(0.0);
  float hue = sum ? 0.0 : 0.5 + 0.5*sin(float(axis)*TAU/float(AXES) + 1.0);
  vLight = sum ? vec2(1.5, 0.35 + aTurn.y) : vec2(0.6 + 0.6*hue, 0.10 + 0.25*hue + aTurn.y*0.8);
}

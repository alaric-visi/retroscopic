// The path one point has just taken. Every vertex is the same point under an earlier rotation.
layout(location = 0) in vec4 aPoint;
layout(location = 1) in vec4 aTraits; // light, heat, width, random

void main(){
  int step = gl_VertexID >> 1;
  float along = float(step)/TRAIL_STEPS;
  float age = TRAIL_SECONDS*pow(along, TRAIL_CROWDING);
  float comet = aTraits.y;
  float fade = exp(-age/mix(0.42, 0.65, comet))*(1.0 - along*along);

  vec3 here = flatten4(uTurn[step]*aPoint);
  vec3 before = flatten4(uTurn[step + 1]*aPoint);
  float heat = comet*exp(-age/0.28);
  vWind = (uTime - age)*mix(18.0, 30.0, aTraits.w) + aTraits.w*TAU;
  ribbon(here, before, 0.016*aTraits.z*(0.45 + 0.55*fade), vec2(1.05*aTraits.x, 1.1*heat)*fade*air(here));
}

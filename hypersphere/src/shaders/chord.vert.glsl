// The shortest way between two points without leaving the hypersphere.
layout(location = 0) in vec4 aFrom;
layout(location = 1) in vec4 aTo;

vec3 at(float share, float angle){
  return flatten4(uTurn[0]*(aFrom*sin((1.0 - share)*angle) + aTo*sin(share*angle))/sin(angle));
}

void main(){
  float share = float(gl_VertexID >> 1)/CHORD_STEPS;
  float angle = clamp(acos(clamp(dot(aFrom, aTo), -1.0, 1.0)), 0.01, 3.1);
  vec3 here = at(share, angle);
  float seed = hash(aFrom.xyz*17.0 + 40.0);
  vWind = share*angle*0.5 - uTime*mix(0.25, 0.7, seed) + seed*9.0;
  ribbon(here, at(share + 0.01, angle), 0.0045, vec2(0.17, 1.0)*air(here));
}

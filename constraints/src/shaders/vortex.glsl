// The six sites and the vortices nested in them. Inward ones sink, outward ones rise.
const float FUNNEL = 0.62;         // height of a vortex, as a share of its radius
const float NEST_DISTANCE = 1.0 / (PHI * 1.5);

struct Vortex {
  vec3 centre;
  float radius;
  float spin;
  float sense;                     // -1 inward, 1 outward
};

vec2 siteCentre(float site){ return ORBIT * direction(uMotion.x + site*TAU/SITES); }

float siteSpin(float site, float sense){
  return (sense < 0.0 ? uMotion.y : uMotion.z) + sense*site*TAU/SITES;
}

float funnelHeight(Vortex v, float along){
  float inner = 1.0 - along;
  return v.sense * FUNNEL * v.radius * inner*inner;
}

// Each level sits just behind the one around it. It turns inside that one, so the spin adds
// up, and it runs the other way.
Vortex findVortex(float site, float sense, float level, vec2 nesting){
  float turn = siteSpin(site, sense);
  Vortex v = Vortex(vec3(siteCentre(site), 0.0), VORTEX_RADIUS, turn, sense);
  for (int i = 0; i < int(level); i++){
    turn += nesting[i];
    vec2 offset = v.radius * NEST_DISTANCE * direction(v.spin + nesting[i]);
    v.centre += vec3(offset, funnelHeight(v, NEST_DISTANCE) - 0.16*v.radius);
    v.spin += turn;
    v.radius /= PHI;
    v.sense = -v.sense;
  }
  return v;
}

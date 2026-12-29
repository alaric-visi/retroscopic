// The curve that the coral grows along: a trefoil that winds twice around the middle and three times around itself.
// `u` runs from 0 to TAU along it. `phase` is uKnot or uLastKnot.
const float RING = 1.7;
const float LOBE = 0.55;

vec3 knotPoint(float u, vec4 phase, out vec3 slope){
  float a = 3.0*u + phase.x, b = 2.0*u + phase.x*0.5, c = 5.0*u - phase.y;
  float ca = cos(a), sa = sin(a), cb = cos(b), sb = sin(b);
  float r = RING + LOBE*ca, dr = -3.0*LOBE*sa;
  slope = vec3(dr*cb - 2.0*r*sb, 3.0*LOBE*ca + 1.25*cos(c), dr*sb + 2.0*r*cb);
  return vec3(r*cb, LOBE*sa + 0.25*sin(c), r*sb);
}

/** The directions across the curve: away from the middle of its lobe, sideways, and along. */
mat3 knotFrame(float u, vec4 phase, vec3 slope){
  float a = 3.0*u + phase.x, b = 2.0*u + phase.x*0.5;
  vec3 along = normalize(slope);
  vec3 outwards = vec3(cos(a)*cos(b), sin(a), cos(a)*sin(b));
  outwards = normalize(outwards - along*dot(outwards, along));
  return mat3(outwards, cross(along, outwards), along);
}

/** A short piece of the knot around one point, treated as if it were straight. */
struct Piece {
  float u;
  vec3 middle;
  mat3 across;  // sideways twice, then along
  float speed;  // how far the curve goes for each step of u
  float girth;  // half the thickness of the braid
};

Piece pieceAt(float u){
  vec3 slope;
  vec3 middle = knotPoint(u, uKnot, slope);
  return Piece(u, middle, knotFrame(u, uKnot, slope), length(slope), 0.42 + 0.09*sin(4.0*u + uKnot.z));
}

/** Moves a guess along the curve towards the place nearest to p. */
float settle(vec3 p, float u){
  vec3 slope;
  vec3 off = p - knotPoint(u, uKnot, slope);
  return u + clamp(dot(off, slope)/dot(slope, slope), -0.25, 0.25);
}

/** The two passes of the curve on this side of the middle: where each is nearest to p, and how far away that is. The nearest is first. */
void nearestTwo(vec3 p, out vec2 us, out vec2 aways){
  float guess = 0.5*atan(p.z, p.x) - 0.25*uKnot.x;
  vec3 unused;
  us = vec2(settle(p, settle(p, guess)), settle(p, settle(p, guess + 0.5*TAU)));
  aways = vec2(distance(p, knotPoint(us.x, uKnot, unused)), distance(p, knotPoint(us.y, uKnot, unused)));
  if (aways.y < aways.x){ us = us.yx; aways = aways.yx; }
}

/** Waves of light that run along the coral. */
float pulse(float u){ return pow(0.5 + 0.5*sin(3.0*u - uTime*1.1), 6.0); }

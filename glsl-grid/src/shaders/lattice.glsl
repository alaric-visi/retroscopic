// The lattice as a distance: plain tubes, hubs and balls. The picture itself is drawn from meshes;
// this is what shadows, contact shading and reflections feel their way through.

/** A point measured from the hub of its cell. */
vec3 fromHub(vec3 p){ return mod(p, CELL) - CELL*0.5; }

/** A cell looks the same from 48 directions, so space is folded on to one of them. x runs along the
    nearest pillar, from 0 at the hub to 1 at the next cell; y and z point away from it, y >= z. */
vec3 fold(vec3 p){
  vec3 a = abs(fromHub(p));
  if (a.x < a.y) a.xy = a.yx;
  if (a.x < a.z) a.xz = a.zx;
  if (a.y < a.z) a.yz = a.zy;
  return a;
}

vec3 nearestBall(vec3 p){ return round(p/CELL)*CELL; }

float hubRadius(){ return uPillar*1.45 + 0.035; }

/** A cube with its edges and corners planed off. */
float sdHub(vec3 a, float size){
  return max(a.x, max((a.x + a.y)*0.7071, (a.x + a.y + a.z)*0.5470)) - size;
}

float plainLattice(vec3 p){
  vec3 a = fold(p);
  // Pillars are as slim as their narrowest part, so that no surface starts out inside its own shadow.
  return min(length(a.yz) - uPillar*0.84, min(length(1.0 - a) - uBall*0.99, sdHub(a, hubRadius())));
}

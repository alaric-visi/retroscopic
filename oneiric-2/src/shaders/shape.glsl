// The sculpture as a distance: a braid of three strands that follows the knot, dressed in polyps, and three flowers in orbit.
uniform sampler3D uGrain;

const float CORAL = 0.0; // the parts of a shape: skin between the polyps,
const float POLYP = 1.0;
const float VESSEL = 2.0; // the smooth strand,
const float NERVE = 3.0; // the bright thread inside the braid,
const float PETAL = 4.0;
const float HEART = 5.0; // and the middle of a flower

struct Shape {
  float d;     // distance to the surface
  float part;
  float u;     // where along the knot, or which flower
  float seed;  // a random number for this polyp or strand of coral
  float glow;  // how much of a glowing tip or mouth is here
  float depth; // 0 at the middle of the braid or flower, 1 at the outside
  vec3 local;  // the place as the ornament sees it
};

const float SMOOTH_STRAND = 2.0; // the last of the three has no polyps
const float STRAND_OUT = 0.62;   // how far the strands are from the middle of the braid, and how thick,
const float STRAND_THICK = 0.41; // as shares of its girth
const float TWISTS = 9.0;     // turns that the strands make about each other
const float PLACES = 130.0;   // polyps along a strand
const float ROWS = 6.0;       // and around it. Even, because every other row is shifted
const float ARMS = 10.0;
const float POLYP_HEIGHT = 0.09;
const float FLOWER_REACH = 1.12; // the furthest that petals get from the middle, in units of its size
const float MELT = 0.07;      // how far apart the coral and a flower begin to fuse

/** Two smooth noises from 0 to 1, with bumps one apart. */
vec2 noises(vec3 p){
  vec3 i = floor(p), f = fract(p);
  return textureLod(uGrain, (i + f*f*(3.0 - 2.0*f) + 0.5)/GRAIN_SIZE, 0.0).rg;
}

float smin(float a, float b, float k){
  float h = max(k - abs(a - b), 0.0)/k;
  return min(a, b) - h*h*k*0.25;
}
/** A rod that is thinner at one end. */
float rod(vec3 p, vec3 a, vec3 b, float thickA, float thickB){
  vec3 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba)/dot(ba, ba), 0.0, 1.0);
  return length(pa - ba*h) - mix(thickA, thickB, h);
}
/** Folds the plane into one of `count` equal slices, so that what is drawn once along x appears all the way round. */
vec2 slice(vec2 p, float count, float shift){
  float each = TAU/count, turn = atan(p.y, p.x) + shift;
  turn -= each*round(turn/each);
  return length(p)*vec2(cos(turn), sin(turn));
}
/** Lays the plane out like bricks. Gives the place in the nearest one, from -0.5 to 0.5, and its column and row. */
vec4 bricks(vec2 p){
  float row = round(p.y);
  p.x += 0.5*mod(row, 2.0);
  vec2 brick = vec2(round(p.x), row);
  return vec4(p - brick, brick);
}

/** Space bulges under the pointer, bends as the piece wakes, breathes, and is shaken by clicks. w is how startled the coral is. */
vec4 warped(vec3 p){
  vec3 fromCursor = p - uCursor;
  p -= fromCursor*0.15*exp(-length(fromCursor)*0.65)*(1.0 + min(uStir, 0.3)*5.0);
  float startled = 0.0;
  for (int i = 0; i < int(uRippleCount); i++){
    float age = uRipples[i].w;
    if (age > SHAKING) continue; // its light lasts longer, but it no longer moves anything
    vec3 away = p - uRipples[i].xyz;
    float d = length(away);
    float calm = smoothstep(0.0, 0.2, age)*smoothstep(SHAKING, 1.5, age);
    p += away/(d + 1e-3)*sin(d*3.2 - age*5.5)*exp(-age*0.55 - d*0.32)*0.13*calm;
    startled += smoothstep(0.1, -0.1, d - age*RIPPLE_SPEED)*smoothstep(-2.6, -0.3, d - age*RIPPLE_SPEED)*exp(-d*0.25)*calm;
  }
  float bend = sin(length(p)*0.22 + uTime*0.028)*0.32*uWake;
  float s = sin(bend), c = cos(bend);
  return vec4(vec3(c*p.x + s*p.z, p.y, c*p.z - s*p.x)/uBreath, min(startled, 1.0));
}

struct Strand {
  float d;
  float index;
  float radius;
  float depth;
  float u;
  float turn;  // around the strand
};

/** The nearest of the three strands of the braid. */
Strand strandAt(vec3 p, Piece piece){
  vec3 q = (p - piece.middle)*piece.across;
  float u = piece.u + q.z/piece.speed, each = TAU/3.0;
  float turn = atan(q.y, q.x) - TWISTS*u - uKnot.w;
  float k = round(turn/each), away = length(q.xy);
  turn -= k*each;
  vec2 inStrand = away*vec2(cos(turn), sin(turn)) - vec2(piece.girth*STRAND_OUT, 0.0);
  float radius = piece.girth*STRAND_THICK;
  return Strand((length(inStrand) - radius)*0.93, mod(k, 3.0), radius, away/piece.girth, u, atan(inStrand.y, inStrand.x));
}

/**
 * One polyp: a cup and a ring of arms, which gather into a bud when it closes. Measured in its own radii.
 * x is the distance and y how much of a glowing tip or mouth is here.
 */
vec2 polyp(vec3 q, float open){
  float r = length(q.xy);
  float cup = length(vec2(r - 0.52, q.z - 0.20)) - 0.17;
  vec3 arm = vec3(slice(q.xy, ARMS, 0.0), q.z);
  vec3 root = vec3(0.46, 0.0, 0.28);
  vec3 elbow = mix(vec3(0.40, 0.0, 0.62), vec3(0.74, 0.0, 0.72), open);
  vec3 tip = mix(vec3(0.17, 0.0, 0.88), vec3(1.10, 0.0, 0.84), open);
  float arms = min(rod(arm, root, elbow, 0.09, 0.075), rod(arm, elbow, tip, 0.075, 0.045));
  float bead = length(arm - tip) - 0.095;
  float mouth = smoothstep(0.42, 0.05, r)*smoothstep(0.55, 0.15, q.z);
  return vec2(smin(cup, min(arms, bead), 0.08), max(smoothstep(0.07, 0.0, bead), mouth*0.7));
}

/** How far a polyp has opened: with the mood of the piece, near the pointer, and not while startled. */
float openness(float seed, vec3 world, float startled){
  vec3 fromCursor = world - uCursor;
  float open = 0.30 + 0.55*uWake + 0.22*sin(uTime*(0.35 + 0.4*seed) + seed*40.0) + 0.55*exp(-dot(fromCursor, fromCursor)*1.6);
  return clamp(open, 0.0, 1.0)*(1.0 - 0.9*startled);
}

/** Where a polyp stands. */
struct Place {
  vec2 inBrick; // from its middle, from -0.5 to 0.5
  vec2 size;    // of the brick
  vec2 seeds;   // two random numbers that belong to it
};

Place placeAt(Strand strand, float speed){
  vec4 brick = bricks(vec2(strand.u*PLACES, strand.turn*ROWS)/TAU);
  vec3 name = vec3(mod(brick.zw, vec2(PLACES, ROWS)), strand.index);
  return Place(brick.xy, vec2(speed*TAU/PLACES, strand.radius*TAU/ROWS),
    vec2(hash(name*7.31 + 3.7), hash(name*3.17 + 11.0)));
}

/** A strand with its polyps. */
Shape withPolyps(vec3 world, float startled, Strand strand, float speed){
  Place place = placeAt(strand, speed);
  float seed = place.seeds.x, radius = min(place.size.x, place.size.y)*mix(0.36, 0.50, sqrt(seed));
  vec3 q = vec3((place.inBrick - (place.seeds - 0.5)*vec2(0.20, 0.10))*place.size, strand.d)/radius;
  vec2 p = polyp(q, openness(seed, world, startled));
  p.x *= radius;
  Shape s = Shape(p.x, POLYP, strand.u, seed, p.y, strand.depth, q);
  if (strand.d < p.x) s = Shape(strand.d, CORAL, strand.u, strand.index*0.37 + 0.1, 0.0, strand.depth, vec3(strand.u, strand.turn, length(q.xy)));
  vec2 toEdge = (0.5 - abs(place.inBrick))*place.size;
  // Another polyp may stand in the next brick, so step no further than a little way in, or down to where polyps reach.
  s.d = min(smin(p.x, strand.d, radius*0.25), max(min(toEdge.x, toEdge.y) + 0.045, strand.d - POLYP_HEIGHT*0.95));
  return s;
}

/** The braid with everything that grows on it. */
Shape coral(vec3 world, vec4 warp, Piece piece){
  Strand strand = strandAt(warp.xyz, piece);
  Shape s = Shape(strand.d, VESSEL, strand.u, 0.0, 0.0, strand.depth, vec3(strand.u, strand.turn, 0.0));
  if (strand.index == SMOOTH_STRAND) s.d += 0.006*cos(strand.u*PLACES*2.0 + strand.turn); // hoops, like those of a windpipe
  else if (strand.d < POLYP_HEIGHT*1.4) s = withPolyps(world, warp.w, strand, piece.speed);
  else s.d -= POLYP_HEIGHT; // too far away to draw polyps, but not to step past them
  float nerve = strand.depth*piece.girth - 0.028 - 0.010*sin(strand.u*60.0 - uTime*3.0);
  if (nerve < s.d) s = Shape(nerve, NERVE, strand.u, 0.0, 0.0, 0.0, vec3(0.0));
  return s;
}

/** A ring of petals around the y axis. `lean` is how far they have fallen outwards. y and z are the place on the petal. */
vec3 petals(vec3 m, float count, float shift, float lean, float reach){
  vec2 fold = slice(m.xz, count, shift);
  float across = fold.y, s = sin(lean), c = cos(lean);
  float along = fold.x*s + m.y*c, height = m.y*s - fold.x*c;
  float t = clamp(along/reach, 0.0, 1.0);
  height += 0.16*reach*sin(t*3.6) - 1.1*across*across/reach + 0.012*sin(across*70.0/reach)*t; // hollow, with a pleated edge
  float width = reach*0.40*pow(max(sin(3.1416*pow(t, 0.72)), 0.0), 0.75);
  vec3 outside = max(vec3(abs(across) - width, abs(along - reach*0.5) - reach*0.5, abs(height) - 0.007), 0.0);
  return vec3((length(outside) - 0.008)*0.72, t, clamp(across/max(width, 0.06), -1.0, 1.0));
}

/** One flower, in units of its own size. */
Shape flower(vec3 m, int index){
  float away = length(m), open = uOpen[index], id = float(index);
  Shape s = Shape(away - FLOWER_REACH, PETAL, id, 0.0, 0.0, away, vec3(0.0));
  if (s.d > 0.12) return s;
  s.d = FAR;
  for (int i = 0; i < 3; i++){
    float ring = float(i), count = 9.0 - 2.0*ring;
    vec3 petal = petals(m, count, ring*0.35 + id, mix(0.12, 1.50, open) - ring*0.36*open, 1.0 - 0.17*ring);
    if (petal.x < s.d) s = Shape(petal.x, PETAL, id, 0.0, 0.0, away, vec3(petal.yz, 0.0));
  }
  // Threads around a bead, each with a bright tip.
  vec3 bead = m - vec3(0.0, 0.10, 0.0);
  vec3 thread = vec3(slice(m.xz, 11.0, 0.0), m.y).xzy;
  vec3 tip = vec3(0.10 + 0.26*open, 0.50 - 0.08*open, 0.0);
  float tipAway = length(thread - tip) - 0.032;
  float heart = min(length(bead) - 0.13, min(rod(thread, vec3(0.05, 0.1, 0.0), tip, 0.016, 0.010), tipAway));
  if (heart < s.d) s = Shape(heart, HEART, id, 0.0, smoothstep(0.03, 0.0, tipAway)*0.9 + smoothstep(0.20, 0.10, length(bead))*0.5, 0.0, bead);
  return s;
}

/** The flowers, as far as they come nearer than `limit`. */
Shape flowers(vec3 p, float limit){
  Shape s = Shape(limit, PETAL, 0.0, 0.0, 0.0, 1.0, vec3(0.0));
  for (int i = 0; i < FLOWERS; i++){
    vec3 m = p - uFlower[i].xyz;
    float size = uFlower[i].w;
    if (length(m) - size*FLOWER_REACH > s.d) continue;
    Shape f = flower(m*uFlowerAxes[i]/size, i);
    f.d *= size;
    if (f.d < s.d) s = f;
  }
  return s;
}

/** Everything near one piece of the knot, in full detail. */
Shape sculpture(vec3 world, vec4 warp, Piece piece){
  Shape s = coral(world, warp, piece), f = flowers(warp.xyz, s.d + MELT);
  float melted = smin(s.d, f.d, MELT); // flowers fuse with the coral as they pass
  if (f.d < s.d) s = f;
  s.d = melted;
  return s;
}

/** Everything without polyps, for the block of distances. y is the nearest place on the knot. */
vec2 bareDistance(vec3 world){
  vec3 p = warped(world).xyz;
  vec2 us, aways;
  nearestTwo(p, us, aways);
  float knot = aways.x - 0.55; // plenty for places that are far away
  if (knot < 0.6) knot = strandAt(p, pieceAt(us.x)).d;
  if (aways.y < 1.1) knot = min(knot, strandAt(p, pieceAt(us.y)).d);
  return vec2(smin(knot, flowers(p, knot + MELT).d, MELT), us.x);
}

/** How far the matter at a place has moved since the last frame. */
vec3 movedSince(vec3 world, Shape s){
  vec3 p = warped(world).xyz;
  if (s.part >= PETAL){
    int i = int(s.u);
    return p - uLastFlower[i].xyz - uLastFlowerAxes[i]*((p - uFlower[i].xyz)*uFlowerAxes[i]);
  }
  Piece piece = pieceAt(s.u);
  vec3 q = (p - piece.middle)*piece.across, lastSlope;
  float turn = uKnot.w - uLastKnot.w, sn = sin(turn), cs = cos(turn);
  vec3 last = knotPoint(s.u, uLastKnot, lastSlope);
  return p - last - knotFrame(s.u, uLastKnot, lastSlope)*vec3(cs*q.x + sn*q.y, cs*q.y - sn*q.x, q.z);
}

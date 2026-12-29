// The polyp as a signed distance function: a soft body with a dished top, and three rings of tentacles round its mouth.
const int BODY = 0;
const int TENTACLE = 1;
const int SAND = 2;
const int PEBBLE = 3;
const int BUD = 4;

struct Shape {
  float d;    // distance to it
  int part;
  vec3 local; // body: angle round, angle up. Tentacle: way along (0 to 1), away from the middle, sideways. Others: from the centre
  vec2 id;    // body: how high a wart stands. Tentacle: ring, place in uArms. Others: a random number
  float melt; // 0 on the polyp, 1 on the floor, and between where they run together
};

const float RADIUS = 1.25;
const float WART = 0.034;
const int RINGS = 3;
const float COUNT[RINGS] = float[](22.0, 16.0, 10.0); // must match pose.ts
const int FIRST[RINGS] = int[](0, 22, 38);            // where each ring starts in uArms
const float ROOT[RINGS] = float[](0.80, 0.61, 0.42);  // distance from the middle, where a tentacle starts
const float RISE[RINGS] = float[](0.93, 0.90, 0.83);  // and height
const float JOIN = 0.07;        // how gently a tentacle runs into the body
const float CROWN_BOTTOM = 0.0; // no tentacle droops below this

/** Slow lumps that wander through the body, from about -0.4 to 0.4. */
float lumps(vec3 p){
  vec3 q = p*1.7 + vec3(0.0, uOoze*0.8, uOoze*0.3);
  vec3 r = q*2.1 + 1.7;
  return 0.22*dot(sin(q), cos(q.yzx)) + 0.08*dot(sin(r), cos(r.yzx));
}

/** The body without its warts. */
float bodyDistance(vec3 p){
  float d = length(p) - RADIUS*(1.0 + 0.015*sin(uOoze*2.6)) + lumps(p)*uLumps;
  d = -smin(-d, length(p - vec3(0.0, 2.2, 0.0)) - 1.4, 0.10); // the dish
  float across = length(p.xz);
  vec2 foot = vec2(across/(1.30 + 0.05*sin(atan(p.z, p.x)*5.0 + uOoze)), (p.y - FLOOR)/0.42);
  d = smin(d, (length(foot) - 1.0)*0.42, 0.75); // it spreads where it holds on to the floor
  d = smin(d, length(vec2(across - 0.15, p.y - 0.84)) - 0.05, 0.09); // the lips
  d = -smin(-d, length((p - vec3(0.0, 0.84, 0.0))*vec3(1.0, 0.45, 1.0)) - 0.085, 0.05); // the mouth
  return d + 0.12*smoothstep(0.85, 0.0, length(p - uFinger)); // a fingertip presses in
}

/** How far a wart lifts the skin. They stand in rows, and none grow on the dish or the foot. */
float warts(vec2 angles){
  vec2 q = angles*vec2(40.0/TAU, 7.5);
  float row = floor(q.y);
  q.x += 0.5*mod(row, 2.0);
  vec2 off = fract(q) - 0.5;
  float size = 0.55 + 0.45*hash(vec3(mod(floor(q.x), 40.0), row, 3.0));
  float dome = max(1.0 - dot(off, off)*9.0/(size*size), 0.0);
  return dome*dome*size*smoothstep(-0.85, -0.55, angles.y)*smoothstep(0.80, 0.55, angles.y);
}

// A tentacle is a vec4 from uArms: length, lean, bend, phase. It is part of a circle, so its distance has a formula.

/** How far a wave pushes the tentacle off its circle, outwards and sideways, at `s` along it. */
vec2 swayAt(vec4 arm, float s, float clock){
  return vec2(0.045, 0.060)*s*sin(vec2(s*5.0, s*3.6 + 1.0) - clock*vec2(3.1, 2.4) + arm.w*vec2(1.0, 2.3));
}

/** The middle of a tentacle at `s` along it, in the upright plane through it: outwards, upwards. */
vec2 armMiddle(vec4 arm, float s){
  float turn = arm.y + s*arm.z;
  return vec2(cos(arm.y) - cos(turn), sin(turn) - sin(arm.y))/arm.z;
}

/** Where a spot on a tentacle is: outwards, upwards, sideways from its root. */
vec3 armPlace(vec4 arm, vec3 local, float clock){
  float s = local.x*arm.x, angle = arm.y + s*arm.z;
  vec2 sway = swayAt(arm, s, clock);
  return vec3(armMiddle(arm, s) + vec2(cos(angle), -sin(angle))*(sway.x + local.y), sway.y + local.z);
}

float thickness(float along){
  float tip = (along - 0.93)/0.09;
  return mix(0.082, 0.036, along) + 0.034*exp(-tip*tip); // it ends in a bulb
}

/** The distance to one tentacle. `q` is outwards, upwards, sideways from its root. `local` is as in Shape. */
float armDistance(vec4 arm, vec3 q, out vec3 local){
  vec2 centre = vec2(cos(arm.y), -sin(arm.y))/arm.z;
  vec2 from = (centre - q.xy)*sign(arm.z);
  float whole = arm.x*abs(arm.z);
  float turn = (atan(-from.y, from.x) - arm.y)*sign(arm.z); // angle about the centre, starting from the root
  turn -= TAU*floor((turn - whole*0.5)/TAU + 0.5);
  float s = clamp(turn/abs(arm.z), 0.0, arm.x);
  float angle = arm.y + s*arm.z;
  vec2 along = vec2(sin(angle), cos(angle)), off = q.xy - armMiddle(arm, s), sway = swayAt(arm, s, uOoze);
  local = vec3(s/arm.x, dot(off, vec2(along.y, -along.x)) - sway.x, q.z - sway.y);
  return length(vec3(local.yz, dot(off, along))) - thickness(local.x);
}

/** The distance to a tentacle by its ring and place in uArms. */
float oneTentacle(vec3 p, int ring, int place, out vec3 local){
  float turn = float(place - FIRST[ring])*TAU/COUNT[ring], c = cos(turn), s = sin(turn);
  return armDistance(uArms[place], vec3(c*p.x + s*p.z - ROOT[ring], p.y - RISE[ring], c*p.z - s*p.x), local);
}

/** The nearest tentacle. In each ring this looks at the closest `looks` of them, going by angle. */
Shape tentacles(vec3 p, float angle, int looks){
  Shape best = Shape(FAR, TENTACLE, vec3(0.0), vec2(0.0), 0.0);
  if (p.y < CROWN_BOTTOM - 0.3){ best.d = CROWN_BOTTOM - p.y; return best; }
  for (int ring = 0; ring < RINGS; ring++){
    float at = angle*COUNT[ring]/TAU, nearest = floor(at + 0.5), side = at > nearest ? 1.0 : -1.0;
    for (int i = 0; i < looks; i++){
      float number = mod(nearest + (i == 0 ? 0.0 : i == 1 ? side : -side), COUNT[ring]);
      int place = FIRST[ring] + int(number + 0.5);
      vec3 local;
      float d = oneTentacle(p, ring, place, local);
      if (d < best.d){ best.d = d; best.local = local; best.id = vec2(ring, place); }
    }
  }
  return best;
}

/** The polyp, without its warts, for the block of distances. */
float bareDistance(vec3 p){
  float arm = tentacles(p, atan(p.z, p.x), 3).d;
  // A tentacle that was not looked at may hang lower than its neighbours, so claim no more room than there is up to it.
  float unseen = length(p.xz)*sin(1.5*TAU/COUNT[0]) - 0.17;
  return smin(bodyDistance(p), min(arm, max(unseen, 0.12)), JOIN);
}

/** The body, with its warts. */
Shape body(vec3 p, float angle){
  Shape s = Shape(bodyDistance(p), BODY, vec3(angle, asin(clamp(p.y/length(p), -1.0, 1.0)), 0.0), vec2(0.0), 0.0);
  s.id.x = warts(s.local.xy);
  s.d -= WART*s.id.x;
  return s;
}

/** The polyp, in full. */
Shape polyp(vec3 p){
  float angle = atan(p.z, p.x);
  Shape skin = body(p, angle), arm = tentacles(p, angle, 2);
  float d = smin(skin.d, arm.d, JOIN);
  if (arm.d < skin.d) skin = arm;
  skin.d = d;
  return skin;
}

/** The polyp close to a place whose shape is known, which saves looking for the nearest tentacle again. */
Shape polypBy(vec3 p, Shape known){
  Shape skin = body(p, atan(p.z, p.x));
  if (known.part != TENTACLE) return skin;
  float d = oneTentacle(p, int(known.id.x), int(known.id.y), known.local);
  known.d = smin(skin.d, d, JOIN);
  return known;
}

/** How far the matter at a place has moved since the last frame. */
vec3 movedSince(Shape s){
  if (s.part != TENTACLE) return vec3(0.0);
  int ring = int(s.id.x), place = int(s.id.y);
  vec3 way = armPlace(uArms[place], s.local, uOoze) - armPlace(uLastArms[place], s.local, uLastOoze);
  float turn = float(place - FIRST[ring])*TAU/COUNT[ring], c = cos(turn), sn = sin(turn);
  return vec3(c*way.x - sn*way.z, way.y, sn*way.x + c*way.z);
}

// What the lattice is made of, and how light falls on it. Everything is a pair of brightnesses:
// x is ordinary light, y is energy, which the tube shows as a hotter colour.

struct Surface {
  float albedo;
  float gloss;
  vec2 glow;
};

vec3 sunDirection(){ return normalize(vec3(sin(uTime*0.3), 0.6, cos(uTime*0.3))); }

/** 1 on a thin line at every whole number. Fades out where it would be finer than a pixel. */
float seam(float x, float width, float pixel){
  float fromLine = abs(fract(x - 0.5) - 0.5);
  float soft = max(pixel, 1e-4);
  return (1.0 - smoothstep(width, width + soft, fromLine))*clamp(1.5 - 3.0*soft, 0.0, 1.0);
}

float ballBeat(vec3 centre){ return 0.65 + 0.35*sin(uTime*1.3 + hash(centre)*TAU); }

/** Which of the three axes the nearest pillar follows. */
vec3 pillarAxis(vec3 p){
  vec3 a = abs(fromHub(p));
  if (a.x >= a.y && a.x >= a.z) return vec3(1.0, 0.0, 0.0);
  return a.y >= a.z ? vec3(0.0, 1.0, 0.0) : vec3(0.0, 0.0, 1.0);
}

/** Bursts of energy running along each pillar. */
float pulse(vec3 p, vec3 axis){
  vec3 line = floor(p/CELL)*(1.0 - axis) + axis*37.0;
  float seed = hash(line);
  float heading = seed > 0.5 ? 1.0 : -1.0;
  float behind = fract(dot(p, axis)*heading/14.0 - uTime*(0.10 + 0.10*seed) + seed*17.0);
  return exp(-behind*26.0)*smoothstep(0.0, 0.004, behind);
}

/** `pixel` is the width of a pixel where it lands on the surface. */
Surface surfaceAt(vec3 p, float part, float pixel){
  vec3 a = fold(p);
  vec3 cell = floor(p/CELL);
  vec3 side = sign(fromHub(p));

  if (part == SHELL){
    // The shell is cut open along three great circles, and at six round ports, where its lit core shows.
    vec3 b = (1.0 - a)/uBall; // b.x <= b.y <= b.z
    float gap = min(b.x - 0.05, length(b.xy) - 0.30);
    if (gap < 0.0){
      float mesh = max(seam(b.y*9.0, 0.10, pixel*9.0/uBall), seam(b.x*9.0, 0.10, pixel*9.0/uBall));
      float depth = smoothstep(0.0, -0.03, gap);
      return Surface(0.1, 0.0, vec2(1.2, 1.1)*ballBeat(nearestBall(p))*(1.0 - 0.45*mesh)*depth);
    }
    float fromPort = length(b.xy)*5.0; // panels ring each port
    float plate = hash(nearestBall(p)*3.0 + side + floor(fromPort)*5.0);
    float seams = max(seam(fromPort, 0.03, pixel*5.0/uBall), seam((b.y - b.x)*2.5 + 0.5, 0.015, pixel*2.5/uBall));
    return Surface(mix(0.80 + 0.20*plate, 0.25, seams), 0.85 + 0.15*plate, vec2(0.0));
  }
  if (part == OUTER_RING || part == INNER_RING){
    vec3 c = p - nearestBall(p);
    float turn = atan(c.y + c.z*0.5, c.x)*48.0/TAU;
    return Surface(mix(0.95, 0.25, seam(turn, 0.12, pixel*48.0/(TAU*uBall))), 1.0, vec2(0.05, 0.02));
  }
  if (part == STAY){
    float along = dot(a, vec3(0.57735));
    float fromBead = fract(along - uTime*0.12 + hash(cell + side)) - 0.5;
    float bead = exp(-900.0*fromBead*fromBead);
    return Surface(0.5, 0.4, vec2(0.6, 0.8)*bead);
  }

  vec3 axis = pillarAxis(p);
  float energy = pulse(p, axis);
  if (part == CABLE) return Surface(0.45, 0.6, vec2(1.2, 2.0)*energy);

  float round8 = atan(a.z, a.y)*8.0/TAU; // 0 to 1 across one eighth of the way round
  float turnPixel = pixel*8.0/(TAU*uPillar);
  vec3 plateId = cell*7.0 + side*3.0 + axis*11.0;

  if (part == HUB){
    float edge = seam((a.y + a.z)/hubRadius()*2.0, 0.03, pixel*2.0/hubRadius());
    float lamp = smoothstep(0.012, 0.007, a.x - a.y + a.z*0.6)*step(0.35, hash(plateId));
    return Surface(mix(0.75, 0.2, edge), 0.7, vec2(0.7, 0.9)*lamp);
  }
  if (part == FITTING) return Surface(0.95, 0.9, vec2(0.0));

  // Tube and sleeve: plates of differing sheen, divided by seams, with a scatter of small lit windows.
  float row = part == SLEEVE ? (a.x - 0.54)/0.10 + 0.5 : a.x*18.0; // a plate covers two ribs
  float rowPixel = pixel*(part == SLEEVE ? 10.0 : 18.0);
  float plate = hash(plateId + floor(row));
  float seams = max(seam(row, 0.03, rowPixel), seam(part == SLEEVE ? round8 : round8*2.0, 0.02, turnPixel*2.0)*0.5);
  if (part == SLEEVE) return Surface(mix(0.84 + 0.16*plate, 0.35, seams), 0.6 + 0.4*plate, vec2(0.6, 0.5)*energy*0.3);

  vec2 pane = abs(vec2(fract(row), fract(round8*2.0)) - 0.5);
  float lit = step(0.72, hash(plateId + vec3(floor(row), floor(round8*2.0), 9.0)));
  float window = lit*smoothstep(0.24, 0.18, pane.x)*smoothstep(0.30, 0.24, pane.y)*clamp(1.6 - rowPixel*2.5, 0.0, 1.0);
  return Surface(mix(0.6 + 0.3*plate, 0.2, seams), 0.5 + 0.4*plate, vec2(0.7, 0.5)*window + vec2(0.6, 0.6)*energy);
}

/** How open the space above a surface is: corners and crevices come out darker. */
float openness(vec3 p, vec3 normal){
  float closed = (0.03 - plainLattice(p + normal*0.03))*10.0;
  closed += (0.08 - plainLattice(p + normal*0.08))*4.0;
  closed += (0.22 - plainLattice(p + normal*0.22))*1.6;
  return clamp(1.0 - closed, 0.0, 1.0);
}

float shadow(vec3 p, vec3 dir, float dither){
  float light = 1.0;
  float t = 0.03 + 0.03*dither;
  for (int i = 0; i < 14; i++){
    float d = plainLattice(p + dir*t);
    light = min(light, 0.5 + 0.5*d/(0.05*t + 0.002));
    if (light < 0.02 || t > 5.0) break;
    t += clamp(d, 0.02, 0.8);
  }
  light = clamp(light, 0.0, 1.0);
  return light*light*(3.0 - 2.0*light);
}

/** Light from the core of the nearest ball. It has no shadow, but fades fast. */
float coreLight(vec3 p, vec3 normal){
  vec3 centre = nearestBall(p);
  vec3 toBall = centre - p;
  float distance2 = dot(toBall, toBall);
  float facing = 0.35 + 0.65*max(dot(normal, toBall)/sqrt(distance2), 0.0);
  return ballBeat(centre)*facing*uBall*uBall*1.1/(distance2 + 0.02)*smoothstep(uBall*0.9, uBall*1.3, sqrt(distance2));
}

float fog(float t){ return exp(-max(t - 2.5, 0.0)*0.23); }

/** The lattice mirrored in itself, drawn plainly. */
vec2 reflection(vec3 p, vec3 dir, float dither){
  float t = 0.05 + 0.05*dither;
  float d = 1.0;
  for (int i = 0; i < 12 && t < 6.0; i++){
    d = plainLattice(p + dir*t);
    if (d < 0.004*t) break;
    t += d;
  }
  if (d > 0.02*t) return vec2(0.0);
  vec3 q = p + dir*t;
  vec3 a = fold(q);
  vec3 axis = pillarAxis(q);
  bool isBall = length(1.0 - a) < uBall*1.08;
  vec3 normal = normalize(isBall ? q - nearestBall(q) : fromHub(q)*(1.0 - axis));
  float facing = max(dot(normal, sunDirection()), 0.0);
  float rim = pow(max(1.0 - abs(dot(normal, dir)), 0.0), 3.0);
  vec2 light = vec2(0.05 + 0.45*facing + 0.5*rim, 0.0) + coreLight(q, normal);
  if (isBall) light += vec2(0.5, 0.6)*smoothstep(0.10, 0.04, (1.0 - a.x)/uBall)*ballBeat(nearestBall(q));
  else light += vec2(0.8, 1.0)*pulse(q, axis);
  return light*fog(t);
}

vec2 shade(vec3 p, vec3 dir, vec3 normal, float part, float crevice, float dither){
  float t = distance(p, uEye);
  float pixel = pixelAngle()*t;
  float facing = clamp(-dot(normal, dir), 0.0, 1.0); // rounding can push it past 1, and pow() must not see that
  Surface surface = surfaceAt(p, part, pixel/max(facing, 0.25));

  vec3 sun = sunDirection();
  float diffuse = max(dot(normal, sun), 0.0);
  float lit = diffuse > 0.0 ? shadow(p + normal*0.008, sun, dither)*crevice : 0.0;
  float open = openness(p, normal)*crevice;
  float shine = pow(max(dot(reflect(dir, normal), sun), 0.0), mix(18.0, 90.0, surface.gloss));
  float rim = pow(1.0 - facing, uRimPower);

  vec2 light = vec2(surface.albedo*(open*(0.06 + 0.20*facing) + 0.95*diffuse*lit), 0.0);
  light += surface.albedo*coreLight(p, normal)*open*vec2(1.0, 0.35);
  light += vec2(0.95, 0.10)*rim*(0.25 + 0.75*open)*(0.5 + 0.5*surface.albedo);
  light += vec2(1.6, 1.3)*shine*lit*surface.gloss;

  float mirror = surface.gloss*(0.10 + 0.55*pow(1.0 - facing, 3.0))*open;
  if (mirror > 0.05 && part != STAY && part != CABLE && t < 8.0){
    light += mirror*reflection(p + normal*0.008, reflect(dir, normal), dither)*smoothstep(0.05, 0.09, mirror)*smoothstep(8.0, 5.0, t);
  }
  // Wires widened to a pixel are dimmed to match, so they fade with distance and never break up.
  float thinness = part == STAY ? min(STAY_WIRE/stayWidth(t), 1.0) : 1.0;
  return (light + surface.glow)*thinness*fog(t);
}

/** The inside of a pillar or ball that the lens has cut open: a dark bore with energy running down it. */
vec2 inside(vec3 p, vec3 dir, vec3 normal){
  float energy = pulse(p, pillarAxis(p));
  float facing = abs(dot(normal, dir));
  float hoops = seam(fold(p).x*20.0, 0.12, 0.1);
  return vec2(0.03 + 0.10*facing + 0.25*hoops, 0.0) + vec2(0.7, 0.9)*energy;
}

// Finds what each pixel sees: long strides through the block of distances, then the exact shape for the last few steps.
in vec2 vUv;
layout(location = 0) out vec4 seen;  // light, heat (both squeezed), depth
layout(location = 1) out vec4 moved; // how far what is seen has moved since the last frame

const float DOUBT = WART + 0.03;   // how much nearer the polyp may be than the block says
const float CLOSE = DOUBT + 0.03;  // nearer than this, use the exact shape
const float HORIZON = 17.0;        // beyond this there is only haze
const int STRIDES = 40;
const int STEPS = 34;
const int HAZE_STEPS = 6;

/** How far a ray can safely go: nothing is nearer than this. */
float strideAt(vec3 p){
  float tallest = dot(p.xz, p.xz) < BARE*BARE ? 0.04 : LITTER;
  return min(roughDistance(p) - DOUBT, p.y - FLOOR - tallest);
}

/** Lets the polyp melt into the floor. */
Shape melted(Shape s, Shape ground){
  float d = smin(s.d, ground.d, MELT), melt = clamp(0.5 + 0.5*(s.d - ground.d)/MELT, 0.0, 1.0);
  if (melt > 0.97) s = ground;
  s.melt = melt;
  s.d = d;
  return s;
}

/** Everything there is. */
Shape sceneAt(vec3 p){
  Shape ground = floorAt(p);
  float rough = roughPolyp(p);
  if (rough < MELT + DOUBT) return melted(polyp(p), ground);
  ground.d = min(ground.d, rough - DOUBT); // too far off to melt into the floor here
  return ground;
}

/** The same, close to a place whose shape is known. */
Shape sceneBy(vec3 p, Shape known){
  if (known.part == TENTACLE) return polypBy(p, known);
  Shape ground = floorAt(p);
  if (roughPolyp(p) < MELT + DOUBT) return melted(polypBy(p, known), ground);
  return ground;
}

/** The distance to anything. The exact polyp is only worth its price right next to it. */
float distanceAt(vec3 p){
  float rough = roughPolyp(p);
  if (rough < CLOSE) return sceneAt(p).d;
  return min(smin(rough, floorAt(p).d, MELT), rough - DOUBT);
}

/** Follows a ray to the first thing it meets. Gives the distance, or FAR. */
float find(vec3 dir, float pixel){
  float t = 1.0, d = FAR;
  for (int i = 0; i < STEPS; i++){
    // Neighbouring rays stride together, then close in together, which graphics chips do far faster than a mixture.
    float stride = strideAt(uEye + dir*t);
    for (int k = 0; k < STRIDES && stride > CLOSE - DOUBT && t < HORIZON; k++){
      t += stride;
      stride = strideAt(uEye + dir*t);
    }
    if (t >= HORIZON) return FAR;
    d = distanceAt(uEye + dir*t);
    if (d < pixel*t) return t;
    t += max(d*0.85, pixel*t);
  }
  // Out of steps. Either it was skimming a surface, or it passed one closely on its way down to the sand.
  if (d < 0.05) return t;
  float sand = (FLOOR - uEye.y)/dir.y;
  return sand > t && sand < HORIZON ? sand : FAR;
}

/** The distance to the surface, engraving included. */
float heightBy(vec3 p, Shape known, float pixel){
  Shape s = sceneBy(p, known);
  float d = s.d;
  // Across the edge of a pebble, keep to one kind of engraving: the step between two would look like a cliff.
  if (s.part != known.part) s = known;
  return d + engraving(p, s, pixel);
}

/** The way the surface faces, with its engraving. */
vec3 normalAt(vec3 p, Shape shape, float pixel){
  float e = max(pixel*0.8, 0.0014), here = heightBy(p, shape, pixel);
  vec3 slope;
  for (int i = 0; i < 3; i++){
    vec3 q = p;
    q[i] += e;
    slope[i] = heightBy(q, shape, pixel) - here;
  }
  return normalize(slope);
}

/** Light caught by the water on the way to `end`: shafts from above, and the glow of the polyp. */
vec2 haze(vec3 dir, float end, float dither){
  float stride = (min(end, 11.0) - 1.0)/float(HAZE_STEPS);
  vec2 sum = vec2(0.0);
  for (int i = 0; i < HAZE_STEPS; i++){
    vec3 p = uEye + dir*(1.0 + (float(i) + dither)*stride);
    vec2 air = airLight(p);
    float shaft = noises(vec3((p.xz - p.y*0.35)*1.6, uTime*0.12)).x;
    sum += air.x*shaft*shaft*vec2(0.030, 0.0)*smoothstep(-2.5, 2.5, p.y) + air.y*vec2(0.045, 0.010);
  }
  return sum*stride;
}

void main(){
  vec3 dir = uView*normalize(viewRay(vUv + uJitter));
  // Neighbouring pixels start at evenly spread offsets, and again from frame to frame.
  float dither = fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))) + uFrame*0.61803399);
  float pixel = pixelAngle();
  float t = find(dir, pixel);
  vec2 light = sky(dir);
  moved = vec4(0.0);
  if (t < FAR){
    vec3 p = uEye + dir*t;
    Shape shape = sceneAt(p);
    light = mix(sky(vec3(dir.x, max(dir.y, 0.0), dir.z)), shade(p, dir, normalAt(p, shape, pixel*t), shape, pixel*t, dither),
      exp(-0.012*t*t*smoothstep(4.0, 12.0, t)));
    moved.xyz = movedSince(shape);
  }
  light += haze(dir, t, dither);
  seen = vec4(squeeze(max(light, 0.0)), t, 1.0);
}

// Finds what each pixel sees: long strides through the block of distances, then the exact shape for the last few steps.
in vec2 vUv;
layout(location = 0) out vec4 seen;  // light, heat (both squeezed), depth
layout(location = 1) out vec4 moved; // how far what is seen has moved since the last frame

const float DOUBT = POLYP_HEIGHT + 0.03; // how much nearer the surface may be than the block says
const float CLOSE = DOUBT + 0.03;        // nearer than this, use the exact shape
const int STRIDES = 40;
const int STEPS = 28;
const int HAZE_STEPS = 10;

struct Hit {
  float t;     // distance along the ray, or FAR
  Shape shape;
  Piece piece; // the part of the knot that it is on, or near
};

/** Follows a ray to the sculpture. */
Hit find(vec3 dir, vec2 range, float pixel){
  Hit hit;
  float t = range.x, caution = shaken() ? 0.8 : 1.0, d = FAR;
  for (int i = 0; i < STEPS; i++){
    // Neighbouring rays stride together, then close in together, which graphics chips do far faster than a mixture.
    float rough = roughDistance(uEye + dir*t);
    for (int k = 0; k < STRIDES && rough > CLOSE && t < range.y; k++){
      t += (rough - DOUBT)*caution;
      rough = roughDistance(uEye + dir*t);
    }
    if (t >= range.y) break;
    vec3 p = uEye + dir*t;
    vec4 warp = warped(p);
    hit.piece = pieceAt(settle(warp.xyz, roughPlace(p)));
    hit.shape = sculpture(p, warp, hit.piece);
    d = hit.shape.d;
    if (d < pixel*t*1.4) break;
    t += max(d*caution, pixel*t*2.0);
  }
  hit.t = t < range.y && d < pixel*t*4.0 ? t : FAR; // a ray that ran out of steps while skimming the surface counts as well
  return hit;
}

/** The way the surface faces, with its engraving. */
vec3 normalAt(vec3 p, Hit hit, float pixel){
  float e = max(pixel*0.8, 0.0012), here = hit.shape.d + engraving(hit.shape, pixel);
  vec3 slope;
  for (int i = 0; i < 3; i++){
    vec3 q = p;
    q[i] += e;
    Shape s = sculpture(q, warped(q), hit.piece);
    slope[i] = s.d + engraving(s, pixel) - here;
  }
  return normalize(slope);
}

/** Light caught by the air on the way to `end`. */
vec2 haze(vec3 dir, float start, float end, float dither){
  float stride = (end - start)/float(HAZE_STEPS);
  vec2 sum = vec2(0.0);
  for (int i = 0; i < HAZE_STEPS; i++) sum += airLight(uEye + dir*(start + (float(i) + dither)*stride));
  return sum.y*stride*vec2(0.045, 0.009) + sum.x*stride*vec2(0.004, 0.0);
}

void main(){
  vec3 dir = uView*normalize(viewRay(vUv + uJitter));
  // Neighbouring pixels start at evenly spread offsets, and again from frame to frame.
  float dither = fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))) + uFrame*0.61803399);
  float pixel = pixelAngle();
  vec2 range = crossing(uEye, dir);
  bool inside = range.x < range.y;
  float t = FAR;
  vec2 light;
  moved = vec4(0.0);
  Hit hit;
  if (inside){ hit = find(dir, range, pixel); t = hit.t; }
  if (t < FAR){
    vec3 p = uEye + dir*t;
    light = shade(p, dir, normalAt(p, hit, pixel*t), hit.shape, pixel*t, dither);
    moved.xyz = movedSince(p, hit.shape);
  } else light = sky(dir);
  if (inside) light += haze(dir, range.x, min(t, range.y), dither);
  seen = vec4(squeeze(max(light, 0.0)), t, 1.0);
}

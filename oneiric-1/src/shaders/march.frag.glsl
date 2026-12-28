// Finds what each pixel sees: long strides through the block of distances, then the exact shape for the last few steps.
in vec2 vUv;
out vec4 fragColor; // light, heat (both squeezed), depth, and which moon this is (from 1) if any

const float DOUBT = 0.05;   // how far a looked-up distance may be wrong
const float CLOSE = 0.11;   // nearer than this, use the exact shape
const int STEPS = 72;
const int HAZE_STEPS = 10;

/** The distance along the ray to the sculpture, or FAR. */
float find(vec3 dir, vec2 range, float pixel){
  float t = range.x, caution = shaken() ? 0.65 : 0.88;
  for (int i = 0; i < STEPS && t < range.y; i++){
    vec3 p = uEye + dir*t;
    float d = roughDistance(p);
    if (d > CLOSE){ t += (d - DOUBT)*caution; continue; }
    d = sculpture(p).d;
    if (d < pixel*t*0.6) return t;
    t += d*caution;
  }
  return FAR;
}

/** The way the surface faces, with its engraving. */
vec3 normalAt(vec3 p, float pixel){
  vec2 e = vec2(1.0, -1.0)*max(pixel*0.7, 0.0012);
  vec3 sum = vec3(0.0);
  for (int i = 0; i < 4; i++){
    vec3 corner = i == 0 ? e.xyy : i == 1 ? e.yyx : i == 2 ? e.yxy : e.xxx;
    Shape s = sculpture(p + corner);
    sum += corner*(s.d + engraving(s, pixel)*min(0.03/s.scale, 0.008));
  }
  return normalize(sum);
}

/** Light of the heart caught by the air on the way to `end`. */
vec2 haze(vec3 dir, float start, float end, float dither){
  float stride = (end - start)/float(HAZE_STEPS);
  float sum = 0.0;
  for (int i = 0; i < HAZE_STEPS; i++) sum += airLight(uEye + dir*(start + (float(i) + dither)*stride)).y;
  return sum*stride*vec2(0.075, 0.03);
}

void main(){
  vec3 dir = uView*normalize(viewRay(vUv + uJitter));
  // Neighbouring pixels start at evenly spread offsets, and again from frame to frame.
  float dither = fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))) + uFrame*0.61803399);
  float pixel = pixelAngle();
  vec2 range = crossing(uEye, dir);
  bool inside = range.x < range.y;
  float t = inside ? find(dir, range, pixel) : FAR;

  vec2 light;
  float moon = 0.0;
  if (t < FAR){
    vec3 p = uEye + dir*t;
    Shape s = sculpture(p);
    light = shade(p, dir, normalAt(p, pixel*t), s, pixel*t, dither);
    if (s.part == MOON) moon = s.level + 1.0;
  } else light = sky(dir);
  if (inside) light += haze(dir, range.x, min(t, range.y), dither);

  // The heart itself: a small bright ball of light, hidden by whatever is in front.
  float along = -dot(uEye, dir), aside = dot(uEye, uEye) - along*along;
  if (along < t) light += uBeat*vec2(1.0, 0.9)*0.02/(0.006 + max(aside, 0.0))*smoothstep(0.36, 0.04, aside);
  fragColor = vec4(squeeze(max(light, 0.0)), t, moon);
}

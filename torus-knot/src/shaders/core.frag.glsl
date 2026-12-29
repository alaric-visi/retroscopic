// The light inside the knot, or inside a sphere: glowing threads, in depth, behind a clear skin.
in vec3 vPlace;
in vec3 vOwn;
in vec4 vNormal;
in vec3 vAxis;
in vec2 vPattern;
uniform float uSize;
uniform mat4 uPlace;
out vec4 fragColor;

const int SKINS = 4;
const float BAY_LENGTH = 8.12;   // from clasp to clasp, in radii of the tube

// Where a point is in the fractal. Along the tube it repeats, mirrored, from clasp to clasp.
vec3 folded(vec3 p){
#ifndef BALL_SHAPED
  p.z = abs(fract(p.z/(2.0*BAY_LENGTH))*2.0 - 1.0)*BAY_LENGTH*0.5 - 2.1;
#endif
  return p*1.35 + vec3(0.0, 0.0, 0.4*sin(uTime*0.06));
}

void main(){
  vec3 n = normalize(vNormal.xyz), toEye = uEye.xyz - vPlace;
  float depth = length(toEye);
  vec3 ray = -toEye/depth;

  // Into units of the light's own radius. In the tube, z runs along it.
#ifdef BALL_SHAPED
  vec3 p = normalize(vOwn), d = ray*mat3(uPlace), round_ = vec3(1.0);
  float glow = 1.0;
#else
  vec3 run = normalize(vAxis), side = cross(run, n);
  float c = cos(vPattern.y), s = sin(vPattern.y);
  float outward = dot(ray, n), sideways = dot(ray, side);
  vec3 p = vec3(c, s, vPattern.x*BAY_LENGTH), round_ = vec3(1.0, 1.0, 0.0);
  vec3 d = vec3(outward*c - sideways*s, outward*s + sideways*c, dot(ray, run));
  float glow = glowAt(vPattern.x/float(CLASPS));
#endif

  // The threads are drawn on skins one inside another, so that they slide past each other as the view turns.
  float a = max(dot(d*round_, d*round_), 1e-4), b = dot(p*round_, d*round_);
  float pixel = depth/(uForward.w*uSize);
  vec2 sum = vec2(0.0);
  for (int i = 0; i < SKINS; i++){
    float radius = 1.0 - float(i)*0.19;
    float hit = b*b - a*(1.0 - sq(radius));
    if (hit < 0.0) break;
    vec3 at = folded(p + d*(-b - sqrt(hit))/a);
    float width = max(0.034, pixel*2.0);
    vec2 near = threads(at, 3);
    float thread = sq(width)/(sq(near.x) + sq(width));
    sum += light(thread*thread*(1.25 - 0.18*float(i))*min(1.0, 0.060/width), tint(near.y));
  }
  float missed = 1.0 - b*b/a;                     // how far the ray passes from the middle, squared
  sum += light(0.05 + 0.30*exp(-missed*3.5), 0.55);
  sum *= pow(glow, 0.7)*mix(1.0, uTint.w, 0.5);

  // The skin.
  float rim = pow(1.0 - max(dot(n, -ray), 0.0), 4.0);
  sum += studio(reflect(ray, n), 0.08)*(0.05 + 0.95*rim)*vNormal.w;
  fragColor = vec4(sum*faded(depth), 0.0, 0.0);
}

// The slime itself: finds where each ray meets the surface, then what shines off it and through it.
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uRelief;    // height, then its slope across and up
uniform sampler2D uFolds;
uniform sampler2D uTrail;

const float HIGHEST = 0.42;
const vec3 SOAKS_UP = vec3(3.0, 1.35, 7.0);    // light lost on the way through the gel, per unit

float heightAt(vec2 p){ return textureLod(uRelief, mapUv(p), 0.0).r; }

// The original's four greens, for a value of its formula.
vec3 pigment(float n){
  vec3 colour = mix(vec3(0.01, 0.08, 0.05), vec3(0.05, 0.35, 0.18), smoothstep(-0.3, 0.2, n));
  colour = mix(colour, vec3(0.55, 0.95, 0.25), smoothstep(0.15, 0.55, n));
  colour = mix(colour, vec3(0.85, 1.0, 0.7), smoothstep(0.55, 0.85, n)*0.6);
  return pow(colour, vec3(1.9));
}

vec3 surfacePoint(vec3 ray){
  float near = (HIGHEST - uEye.z)/ray.z, far = -uEye.z/ray.z;
  const int STEPS = 9;
  float stride = (far - near)/float(STEPS), t = near, gap = HIGHEST, before = HIGHEST;
  for (int i = 0; i < STEPS; i++){
    before = gap;
    t += stride;
    vec3 p = uEye.xyz + ray*t;
    gap = p.z - heightAt(p.xy);
    if (gap < 0.0) break;
  }
  float lo = t - stride, hi = t;
  for (int i = 0; i < 3; i++){    // close in on the crossing
    float mid = mix(lo, hi, clamp(before/(before - gap), 0.05, 0.95));
    vec3 p = uEye.xyz + ray*mid;
    float there = p.z - heightAt(p.xy);
    if (there < 0.0){ hi = mid; gap = there; } else { lo = mid; before = there; }
  }
  return uEye.xyz + ray*mix(lo, hi, clamp(before/(before - gap), 0.0, 1.0));
}

// How much slime lies between a point and the lamp.
float slimeTowardsLamp(vec3 p){
  float through = 0.0;
  for (int i = 1; i <= 5; i++){
    float along = 0.075*float(i);
    vec3 q = p + LAMP*along;
    through += clamp((heightAt(q.xy) - q.z)*7.0, 0.0, 1.0)*0.075;
  }
  return through;
}

// ---- things carried inside the gel ----

// How the slime's own grid is stretched here, so that things fixed to it can be drawn round.
struct Carried { vec2 at; mat2 toWorld; float stretch; };

Carried carriedAt(vec2 p){
  vec2 step = 2.0*uMap.zw/vec2(textureSize(uFolds, 0));
  vec2 here = textureLod(uFolds, mapUv(p), 0.0).ba;
  vec2 across = (textureLod(uFolds, mapUv(p + vec2(step.x, 0.0)), 0.0).ba - here)*WARP/step.x;
  vec2 upward = (textureLod(uFolds, mapUv(p + vec2(0.0, step.y)), 0.0).ba - here)*WARP/step.y;
  mat2 toGrid = mat2(vec2(1.0, 0.0) + across, vec2(0.0, 1.0) + upward);
  float area = determinant(toGrid);
  area = abs(area) < 0.25 ? (area < 0.0 ? -0.25 : 0.25) : area;
  mat2 toWorld = mat2(toGrid[1][1], -toGrid[0][1], -toGrid[1][0], toGrid[0][0])/area;
  return Carried(p + WARP*here, toWorld, sqrt(abs(area)));
}

// The nearest thing in a loose grid. xy = the way to it in radii, z = its radius, w = its chance.
vec4 nearestThing(Carried carried, float cells, float share, float smallest, float largest){
  vec2 grid = carried.at*cells, cell = floor(grid - 0.5);
  vec4 best = vec4(9.0, 9.0, 0.0, 0.0);
  for (int i = 0; i < 4; i++){    // the four cells that are near enough
    vec2 id = cell + vec2(float(i & 1), float(i >> 1));
    vec3 chance = hash32(id + cells*1.7);
    if (chance.z > share) continue;
    float radius = min(mix(smallest, largest, sq(chance.z/share)), 0.6/(cells*carried.stretch));
    vec2 away = carried.toWorld*((id + 0.15 + 0.7*chance.xy - grid)/cells)/radius;
    if (dot(away, away) < dot(best.xy, best.xy)) best = vec4(away, radius, chance.x);
  }
  return best;
}

vec3 grains(Carried carried, float cells, float radius, float pixel){
  vec4 grain = nearestThing(carried, cells, 0.34, radius*0.5, radius*1.3);
  if (grain.z == 0.0) return vec3(0.0);
  float soft = pixel/grain.z;
  float body = smoothstep(1.0 + soft, 1.0 - soft, length(grain.xy))*min(1.0, grain.z/pixel);
  float lit = 0.35 + 0.65*clamp(0.5 - dot(grain.xy, LAMP.xy)*0.9, 0.0, 1.0);
  float twinkle = 0.6 + 0.4*sin(uTime*1.3 + grain.w*TAU*7.0);
  return mix(vec3(0.42, 0.75, 0.10), vec3(0.85, 1.0, 0.45), grain.w)*body*lit*twinkle;
}

// A bubble held in the gel: dark round the rim, with the lamp gathered on its far side.
vec4 heldBubble(Carried carried, float pixel){
  vec4 bubble = nearestThing(carried, 8.0, 0.30, 0.008, 0.034);
  float d = length(bubble.xy);
  if (bubble.z == 0.0 || d > 1.0) return vec4(0.0);
  float soft = pixel/bubble.z*1.5;
  float inside = smoothstep(1.0, 1.0 - soft, d);
  vec3 normal = vec3(-bubble.xy, sqrt(max(1.0 - d*d, 0.0)));
  float rim = smoothstep(0.62, 0.97, d);
  float gathered = pow(max(dot(normal, normalize(vec3(-LAMP.xy, 0.55))), 0.0), 7.0);
  float glint = smoothstep(0.965 - soft*0.1, 0.985 + soft*0.1, dot(normal, normalize(LAMP + vec3(0.0, 0.0, 0.9))));
  vec3 light = vec3(0.30, 0.75, 0.16)*gathered + vec3(0.9, 1.0, 0.8)*glint*1.3 + vec3(0.03, 0.10, 0.04)*(1.0 - rim);
  return vec4(light, 0.25 + 0.60*rim)*inside;
}

// ---- light coming back out of the gel ----

vec3 insideOf(vec3 p, vec3 normal, vec3 ray, float shade, float pixel){
  vec3 bent = refract(ray, normal, 1.0/1.38);
  vec2 slide = bent.xy/max(-bent.z, 0.35);
  float height = p.z;

  // Three depths, each blurrier and greener than the one above.
  vec3 glow = vec3(0.0);
  for (int i = 0; i < 3; i++){
    float depth = height*(0.12 + 0.36*float(i));
    vec2 uv = mapUv(p.xy + slide*depth);
    vec3 lost = exp(-SOAKS_UP*(depth*1.6 + shade*(1.0 + float(i)*0.35)));
    vec2 trail = textureLod(uTrail, uv, 0.3 + float(i)*1.5).rg;
    float vein = 1.0 - exp(-0.50*trail.r*trail.r);
    vec3 colour = pigment(textureLod(uFolds, uv, float(i)*1.7).r);
    colour *= 0.62 + 0.75*vein;
    colour += vec3(0.20, 0.46, 0.035)*vein*(i == 1 ? 0.62 : 0.30);
    colour += vec3(0.75, 1.0, 0.22)*trail.g*(i == 1 ? 1.3 : 0.4);
    glow += colour*lost*(0.60 - 0.14*float(i));
  }

  vec2 middle = p.xy + slide*height*0.45;
  float space = smoothstep(0.05, 0.22, height);    // thin slime has none for anything inside
  if (space == 0.0) return glow;
  Carried carried = carriedAt(middle);
  vec3 lostHere = exp(-SOAKS_UP*(height*0.45 + shade));
  glow += (grains(carried, 34.0, 0.0050, pixel) + 0.7*grains(carried, 71.0, 0.0026, pixel))*lostHere*space*0.55;
  vec4 bubble = heldBubble(carried, pixel)*space;
  return glow*(1.0 - bubble.a*0.75) + bubble.rgb*lostHere*0.9;
}

void main(){
  vec2 at = vUv*2.0 - 1.0;
  vec3 ray = normalize(uForward.xyz + uRight.xyz*at.x + uUp.xyz*at.y);
  vec3 p = surfacePoint(ray);
  float pixel = length(uEye.xyz - p)*uRight.w;

  // The march used a quick reading of the surface. Settle on to the smooth one, which is what gets lit.
  vec3 relief = smoothly(uRelief, mapUv(p.xy), 0).rgb;
  p += ray*clamp((p.z - relief.r)/max(dot(relief.gb, ray.xy) - ray.z, 0.3), -0.01, 0.01);
  vec3 normal = normalize(vec3(-relief.gb, 1.0));
  float ridge = p.z - textureLod(uRelief, mapUv(p.xy), 5.0).r;    // above or below what is around it
  float open = clamp(0.80 + ridge*3.4, 0.22, 1.25);

  float shade = slimeTowardsLamp(p + normal*0.012);
  float facing = max(dot(normal, LAMP), 0.0);
  vec3 light = insideOf(p, normal, ray, shade, pixel)*(0.35 + 1.15*facing)*open*1.75;

  // Thin edges with the lamp behind them light up.
  float through = pow(max(dot(refract(ray, normal, 1.0/1.38), LAMP), 0.0), 2.0);
  light += vec3(0.16, 0.52, 0.05)*through*exp(-shade*9.0);

  vec3 mirrored = reflect(ray, normal);
  float blur = clamp(length(fwidth(mirrored))*0.9, 0.012, 0.35);
  vec3 lampSeen = room(mirrored, blur);
  light += lampSeen*fresnel(dot(-ray, normal), 0.036)*min(open, 1.0)*mix(1.0, 0.25, smoothstep(0.02, 0.16, shade));

  fragColor = vec4(light, 1.0);
}

// Everything about a firefly that is the same for its whole body, worked out once a frame.
layout(location = 0) out vec4 oPlace;   // xyz, w = half its length
layout(location = 1) out vec4 oTurn;    // which way it faces, as a quaternion
layout(location = 2) out vec4 oLight;   // which way the light of other lanterns comes from, w = how bright
layout(location = 3) out vec4 oAir;     // how much lamp gets here, its own lantern, and the air in front: clearness, light
uniform sampler2D uPlaces;
uniform sampler2D uPlacesBefore;
uniform sampler2D uPaces;
uniform sampler2D uPacesBefore;
uniform sampler2D uMoods;

vec4 quaternion(mat3 m){
  vec4 q = vec4(m[1][2] - m[2][1], m[2][0] - m[0][2], m[0][1] - m[1][0], 0.0);
  float trace = m[0][0] + m[1][1] + m[2][2];
  if (trace > 0.0) return normalize(vec4(q.xyz, trace + 1.0));
  if (m[0][0] > m[1][1] && m[0][0] > m[2][2])
    return normalize(vec4(1.0 + m[0][0] - m[1][1] - m[2][2], m[1][0] + m[0][1], m[2][0] + m[0][2], q.x));
  if (m[1][1] > m[2][2])
    return normalize(vec4(m[1][0] + m[0][1], 1.0 + m[1][1] - m[0][0] - m[2][2], m[2][1] + m[1][2], q.y));
  return normalize(vec4(m[2][0] + m[0][2], m[2][1] + m[1][2], 1.0 + m[2][2] - m[0][0] - m[1][1], q.z));
}

vec4 heading(vec3 pace, vec3 before, float seed){
  vec3 wander = sin(uTime*vec3(1.1, 1.3, 0.9)*(0.7 + 0.6*seed) + seed*vec3(91.0, 57.0, 73.0));
  vec3 forward = normalize(pace + wander*0.035 + vec3(0.0, 0.0, 1e-5));
  vec3 side = cross(vec3(0.0, 1.0, 0.0), forward);
  side = normalize(side + vec3(1e-4, 0.0, 0.0));
  // Leans into turns, as anything that flies must.
  float turning = dot(pace - before, side)/max(length(pace), 0.05);
  float lean = clamp(-turning*45.0, -1.0, 1.0) + wander.x*0.18;
  vec3 up = cross(forward, side);
  vec3 leaning = side*cos(lean) + up*sin(lean);
  return quaternion(mat3(leaning, cross(forward, leaning), forward));
}

void main(){
  ivec2 at = ivec2(gl_FragCoord.xy);
  float seed = hash(uint(whoAt(gl_FragCoord.xy)));
  vec4 place = texelFetch(uPlaces, at, 0);
  vec3 p = mix(texelFetch(uPlacesBefore, at, 0).xyz, place.xyz, uRight.w);
  p.y += 0.35*sin(uTime*(2.0 + 1.5*seed) + seed*400.0);
  oPlace = vec4(p, lengthOf(place.w));
  oTurn = heading(texelFetch(uPaces, at, 0).xyz, texelFetch(uPacesBefore, at, 0).xyz, seed);

  vec2 e = vec2(CELL*0.75, 0.0);
  vec4 here = readGrid(uGlow, p);
  vec3 slope = vec3(readGrid(uGlow, p + e.xyy).r - readGrid(uGlow, p - e.xyy).r,
                    readGrid(uGlow, p + e.yxy).r - readGrid(uGlow, p - e.yxy).r,
                    readGrid(uGlow, p + e.yyx).r - readGrid(uGlow, p - e.yyx).r);
  oLight = vec4(slope/(length(slope) + here.r*0.25 + 1e-4), here.r);

  vec3 ray = p - uEye.xyz;
  float far = length(ray);
  vec3 air = airBetween(uEye.xyz, ray/far, 0.0, far, 12);
  vec2 mood = texelFetch(uMoods, at, 0).xy;
  oAir = vec4(here.b*lampAt(p), flashAt(mood.x) + 0.35*mood.y, air.z, air.x + air.y);
}

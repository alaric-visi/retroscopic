// Lamps, shadows, and the dim studio that metal and glass reflect.
uniform sampler2DShadow uShadow;

float litAt(vec3 place){
  vec3 at = (uToShadow*vec4(place, 1.0)).xyz*0.5 + 0.5;
  return texture(uShadow, at);
}

// Four looks around the point, for a softer edge.
float softlyLitAt(vec3 place, float turn){
  vec3 at = (uToShadow*vec4(place, 1.0)).xyz*0.5 + 0.5;
  vec2 arm = vec2(cos(turn*TAU), sin(turn*TAU))*1.6/vec2(textureSize(uShadow, 0));
  float sum = texture(uShadow, at + vec3(arm, 0.0)) + texture(uShadow, at - vec3(arm, 0.0));
  arm = vec2(-arm.y, arm.x)*0.6;
  return (sum + texture(uShadow, at + vec3(arm, 0.0)) + texture(uShadow, at - vec3(arm, 0.0)))*0.25;
}

// Long soft lights that stay put around the camera, so that shapes are always edged with light.
vec2 studio(vec3 way, float rough){
  vec3 v = vec3(dot(way, normalize(uRight.xyz)), dot(way, normalize(uUp.xyz)), dot(way, uForward.xyz));
  float soft = 0.04 + rough*0.5;
  float behind = smoothstep(-0.25 - soft, 0.35 + soft, v.z);
  float left = fall(0.10, 0.10 + soft, abs(v.x + 0.62 + v.y*0.18))*smoothstep(-0.7, 0.2, v.y);
  float right = fall(0.03, 0.03 + soft, abs(v.x - 0.80 + v.y*0.1))*smoothstep(-0.9, 0.0, v.y);
  float top = fall(0.05, 0.05 + soft, abs(v.y - 0.78))*fall(0.2, 0.9, abs(v.x));
  float front = fall(0.12, 0.12 + soft*1.5, length(v.xy - vec2(-0.45, 0.62)))*step(v.z, 0.0);
  float strips = (left*1.5 + right*0.9)*(0.25 + 0.75*behind) + top*0.55 + front*0.35;
  return light(strips/(1.0 + rough*1.5) + 0.035 + 0.06*behind, 0.10);
}

// Light from the whole knot falling on a point. xyz = the way most of it comes from, w = how much.
vec4 knotLight(vec3 place, vec3 normal){
  vec3 way = vec3(0.0);
  float sum = 0.0;
  for (int i = 0; i < KNOT_LIGHTS; i++){
    vec3 to = uLamps[i].xyz - place;
    float near = dot(to, to) + 0.12;
    float share = uLamps[i].w/near*max(dot(to, normal)/sqrt(near) + 0.15, 0.0);
    sum += share;
    way += to*share/sqrt(near);
  }
  return vec4(way, sum);
}

// A highlight from a light in direction `l`, on a surface seen from direction `v`.
float highlight(vec3 n, vec3 v, vec3 l, float rough){
  vec3 h = normalize(l + v);
  float a = sq(rough);
  float spread = sq(dot(n, h))*(a*a - 1.0) + 1.0;
  float seen = max(dot(n, l), 0.0);
  return a*a/(12.566*spread*spread)*seen/max(sq(dot(l, h))*(rough + 0.5), 0.05);
}

// Things fade with distance, as in the original.
float faded(float depth){ return mix(1.0, 0.3, smoothstep(9.0, 20.0, depth)); }

// The knot as a mirror sees it from `place`, looking along `way`.
float knotSeen(vec3 place, vec3 way, float blur){
  float sum = 0.0;
  for (int i = 0; i < KNOT_LIGHTS; i++){
    vec3 to = uLamps[i].xyz - place;
    float beside = max(dot(way, to), 0.0);
    sum += uLamps[i].w*step(0.01, beside)/(1.0 + (dot(to, to) - sq(beside))*blur);
  }
  return sum;
}

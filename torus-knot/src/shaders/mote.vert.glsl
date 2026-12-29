// Dust in the air, lit by the lamp and by the knot.
out float vBright;
out float vWarmth;

void main(){
  uint id = uint(gl_VertexID)*7u;
  vec3 start = vec3(hash(id), hash(id + 1u), hash(id + 2u));
  vec3 drift = (vec3(hash(id + 3u), hash(id + 4u), hash(id + 5u)) - 0.5)*0.024;
  vec3 place = (fract(start + drift*uTime) - 0.5)*14.0;
  place += 0.15*sin(uTime*0.3 + start.yzx*40.0);
  float depth = dot(place - uEye.xyz, uForward.xyz);
  float size = mix(0.006, 0.016, sq(hash(id + 6u)))*uForward.w/max(depth, 0.5);
  float edge = fall(5.5, 7.0, max(abs(place.x), max(abs(place.y), abs(place.z))));

  vec4 near = knotLight(place, vec3(0.0));
  float key = litAt(place)*0.40, knot = near.w*0.14;
  vBright = (key + knot)*edge*min(1.0, sq(size/1.5))*smoothstep(2.0, 5.0, depth);
  vWarmth = knot/max(key + knot, 1e-4)*0.8;
  gl_PointSize = max(size, 1.5)*2.0;
  gl_Position = uToScreen*vec4(place, 1.0);
}

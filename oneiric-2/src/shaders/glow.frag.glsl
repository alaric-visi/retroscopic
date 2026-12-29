// The block of light: what reaches each place from the main light, and from the nerve and the hearts of the flowers.
vec4 valueAt(vec3 place){
  if (roughDistance(place) < -0.15) return vec4(0.0);
  vec2 us, aways;
  nearestTwo(place/uBreath, us, aways);
  float inner = (0.25 + pulse(us.x))/(1.0 + 14.0*aways.x*aways.x) + (0.25 + pulse(us.y))/(1.0 + 14.0*aways.y*aways.y);
  for (int i = 0; i < FLOWERS; i++){
    vec3 away = place/uBreath - uFlower[i].xyz;
    inner += 0.55*uOpen[i]/(1.0 + 16.0*dot(away, away));
  }
  vec3 toEdge = 1.0 - abs(place)/ROOM;
  inner *= smoothstep(0.0, 0.3, min(toEdge.x, min(toEdge.y, toEdge.z))); // so that the glow has no visible box around it
  return vec4(passage(place, uKey, 0.08, 0.08, 14), inner*uNerve, 0.0, 0.0);
}

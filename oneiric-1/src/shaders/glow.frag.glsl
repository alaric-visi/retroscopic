// The block of light: what reaches each place from the main light and from the heart.
const float CHAMBER = 1.75;

vec4 valueAt(vec3 place){
  if (roughDistance(place) < -0.12) return vec4(0.0);
  // The heart lights the chamber around it, so outside, its light seems to come from just within the walls.
  float away = length(place);
  float heart = away > CHAMBER ? passage(place, place*CHAMBER/away, 0.06, 0.07, 14) : 1.0;
  heart *= uBeat/(0.3 + away*away*0.6);
  vec3 toEdge = 1.0 - abs(place)/ROOM;
  heart *= smoothstep(0.0, 0.3, min(toEdge.x, min(toEdge.y, toEdge.z))); // so that the glow has no visible box around it
  return vec4(passage(place, uKey, 0.06, 0.08, 14), heart, 0.0, 0.0);
}

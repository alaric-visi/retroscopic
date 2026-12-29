// The glow around each lit lantern. From far off, this is all there is to see.
flat out float vStrength;
uniform sampler2D uPlace;
uniform sampler2D uTurn;
uniform sampler2D uAir;
void main(){
  ivec2 at = seat(gl_VertexID);
  vec4 place = texelFetch(uPlace, at, 0), air = texelFetch(uAir, at, 0);
  gl_Position = vec4(2.0, 2.0, 2.0, 1.0);   // out of sight
  gl_PointSize = 1.0;
  if (air.y < 0.05) return;
  vec3 p = place.xyz + turned(vec3(0.0, -0.12, -0.75)*place.w, texelFetch(uTurn, at, 0)) - uEye.xyz;
  float far = length(p);
  p *= 1.0 - min(0.6*place.w/far, 0.5);     // in front of its own body
  float size = place.w*3.4*uForward.w/far;
  float drawn = clamp(size, 2.5, 150.0);
  vStrength = (air.y - 0.05)*air.z*0.5*sq(min(size/drawn, 1.0));
  gl_Position = uToScreen*vec4(p, 1.0);
  gl_PointSize = drawn;
}

in vec4 aMark;                // distance out to sea, distance along the beach, size, turn
in vec2 aSpan;                // when it appears, when it is gone
out vec2 vPlace;              // -1 to 1 across the mark
out float vAge;               // 0 new, 1 gone
void main(){
  vAge = (uTime - aSpan.x)/max(aSpan.y - aSpan.x, 0.01);
  vPlace = position.xz*2.0;
  float z = mod(aMark.y - uScroll + WORLD_LENGTH*0.5, WORLD_LENGTH) - WORLD_LENGTH*0.5, c = cos(aMark.w), s = sin(aMark.w);
  vec2 at = mat2(c, s, -s, c)*position.xz*aMark.z*step(0.0, vAge)*step(vAge, 1.0);
#ifdef RING
  const float LIFT = 0.055;
#else
  const float LIFT = 0.004;
#endif
  gl_Position = projectionMatrix*viewMatrix*vec4(aMark.x + at.x, LIFT, z + at.y, 1.0);
}

// The beach, and with DUNES the hills behind it.
out vec3 vAt;
out vec3 vNormal;
void main(){
  vec3 at = position;
  vNormal = vec3(0.0, 1.0, 0.0);
#ifdef DUNES
  float along = at.z + uScroll, e = 0.25;
  at.y = duneHeight(at.x, along) - 0.02;
  vNormal = normalize(vec3(duneHeight(at.x - e, along) - duneHeight(at.x + e, along), 2.0*e, duneHeight(at.x, along - e) - duneHeight(at.x, along + e)));
#endif
  vAt = at;
  gl_Position = projectionMatrix*viewMatrix*vec4(at, 1.0);
}

layout(location = 0) in vec3 aBall;

void placeBall(vec3 centre, float radius){
  vNormal = aBall;
  vPosition = centre + aBall*radius;
  vRibs = vec2(0.0);
  gl_Position = uViewProj*vec4(vPosition, 1.0);
}

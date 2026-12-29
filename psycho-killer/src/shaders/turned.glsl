// Places a mesh made by turnedMesh(). `bore` is added to every radius.
layout(location = 0) in vec4 aProfile;   // radius, distance along the axis, and their normal
layout(location = 1) in vec2 aTurn;      // 0 to 1 around, 1 where the face is lit from within

void placeTurned(vec3 origin, mat3 frame, float bore, float radial, float lengthwise){
  vec2 around = direction(aTurn.x*TAU);
  vec3 outward = frame[0]*around.x + frame[1]*around.y;
  vPosition = origin + outward*(bore + aProfile.x*radial) + frame[2]*aProfile.y*lengthwise;
  vNormal = normalize(outward*aProfile.z/radial + frame[2]*aProfile.w/lengthwise);
  gl_Position = uViewProj*vec4(vPosition, 1.0);
}

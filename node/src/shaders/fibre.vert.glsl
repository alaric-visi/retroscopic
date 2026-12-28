// A flat thread bent over the outer globe, always turned to face the eye.
in vec3 aFrom;
in vec3 aTo;
out vec3 vPos;
out vec3 vAcross;                  // -1 to 1 across it, along it, brightness

void main(){
  vec3 chord = mix(aFrom, aTo, position.x);
  vPos = normalize(chord)*length(aFrom);
  vec3 toEye = uEye - vPos;
  float drawn = atLeastAPixel(0.32, vPos);
  float edgeOn = 1.0 - abs(dot(normalize(vPos), normalize(toEye)));
  vAcross = vec3(position.y, position.x, 0.32/drawn*(0.25 + 1.1*edgeOn*edgeOn));
  vPos += normalize(cross(aTo - aFrom, toEye))*position.y*drawn;
  gl_Position = projectionMatrix * viewMatrix * vec4(vPos, 1.0);
}

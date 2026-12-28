// A sagging wire between two shards: a ribbon that always faces the viewer.
in vec3 aFrom;
in vec3 aTo;
in float aSeed;
out float vAlong;
out float vStrength;
out vec3 vPos;
flat out float vSeed;

vec3 wire(float t){
  vec3 span = aTo - aFrom;
  vec3 sag = normalize(cross(span, vec3(hash11(aSeed) - 0.5, hash11(aSeed + 1.0) - 0.5, 0.31))) * length(span) * 0.07;
  return aFrom + span*t + sag*4.0*t*(1.0 - t)*(1.0 + 0.15*sin(uTime*0.9 + aSeed*TAU));
}

void main(){
  vAlong = position.x;
  vSeed = aSeed;
  vPos = wire(vAlong);
  vec3 ahead = wire(vAlong + 0.02) - vPos, view = uEye - vPos;
  float pixel = length(view)/uPixelsPerUnit;
  float width = max(0.10, pixel*0.9);
  vStrength = 0.10/width + 0.12;   // widened to stay visible, so dimmed to match
  vPos += normalize(cross(ahead, view)) * position.y * width * 0.5;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(vPos, 1.0);
}

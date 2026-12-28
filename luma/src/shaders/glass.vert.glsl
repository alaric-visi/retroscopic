// `position.x` is the corner number.
out vec3 vEdges;                   // distance to each edge, in units of the shard's size: 0 at the edge, 1 at the centre
flat out vec3 vUp;

void main(){
  Shard s = shardAt(shardCell());
  int k = int(position.x);
  vec3 corner = s.corner[k], side = s.corner[(k + 1) % 3], other = s.corner[(k + 2) % 3];
  vUp = faceNormal(s);
  vEdges = vec3(0.0);
  vEdges[k] = length(cross(side - corner, other - corner)) / distance(side, other) / s.unit;
  vPos = corner;
  passLights(s);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(vPos, 1.0);
}

// Bends the lantern mesh to fit one triangle. See lantern.ts for what the attributes mean.
in vec4 aPlace;                    // edge, along, inset, layer
in vec2 aKind;                     // finish, which axes the offset is in
out vec3 vNormal;
flat out float vFinish;
out float vAlong;
out vec2 vRail;                    // along the edge and in from it, both in units of the shard's size

void main(){
  Shard s = shardAt(shardCell());
  int e = int(aPlace.x), next = (e + 1) % 3;
  vec3 a = s.corner[e], b = s.corner[next], up = faceNormal(s);

  bool atCorner = aKind.y > 0.5;
  vec3 y = atCorner ? normalize(s.centre - a) : cross(up, normalize(b - a));
  vec3 x = cross(y, up);
  float size = atCorner ? 0.16*s.unit + 0.22 : s.unit;

  // The rings lift apart, alternately up and down, as the wave passes.
  float open = smoothstep(0.35, 1.0, railWave(s.centre));
  float lift = aPlace.w * s.unit * (0.05 + 0.38*open);

  vPos = mix(mix(a, b, aPlace.y), s.centre, aPlace.z) + (mat3(x, y, up)*position)*size + up*lift;
  vNormal = mat3(x, y, up)*normal;
  vFinish = aKind.x;
  vAlong = aPlace.y;
  vRail = atCorner ? vec2(-1.0) : vec2(aPlace.y*distance(a, b)*(1.0 - aPlace.z)/s.unit + position.x, aPlace.z + position.y);
  passLights(s);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(vPos, 1.0);
}

// position.x runs along the axon, position.y round it; position.z is the length of one step.
in float aItem;
out vec3 vPos;
out vec3 vNormal;
out vec4 vRun;                     // distance along in units, along 0 to 1, how much of a pixel it fills, sheath
flat out vec3 vLink;               // pulse, span, growing tip

void main(){
  Axon axon = axonAt(aItem);
  float t = mix(axon.start, axon.end, position.x), run = t*axon.span;
  vec3 heading = headingOn(axon, t), centre = pointOn(axon, t);
  float turn = position.y*TAU;
  vNormal = axon.flatWay*sin(turn) + cross(axon.flatWay, heading)*cos(turn);

  float width = mix(0.42, 0.85, hash11(axon.seed*71.0));
  float place = fract(run/SHEATH);
  float sheath = smoothstep(0.0, 0.14, place)*smoothstep(1.0, 0.86, place);
  float shaped = smoothstep(3.0, 1.2, position.z*axon.span);         // too long a step would miss the gaps
  float bare = smoothstep(axon.span, axon.span - axon.to.reach, run); // the sheath stops short of the next cell
  float radius = width*mix(0.45, mix(0.8, 0.5 + 0.5*sheath, shaped), bare);
  radius += width*1.5*bump(run - (axon.span - axon.to.reach*0.24), 1.6);          // the swelling where it touches
  radius += width*1.1*bump(run - axon.pulse*axon.span, 3.2)*step(0.0, axon.pulse); // a passing signal
  radius *= smoothstep(0.0, 0.02, position.x)*smoothstep(1.0, 0.98, position.x);

  float drawn = atLeastAPixel(radius, centre);
  vPos = centre + vNormal*drawn*clearOfLens(centre);
  vRun = vec4(run, t, radius/drawn, bare);
  vLink = vec3(axon.pulse, axon.span, axon.end);
  gl_Position = projectionMatrix * viewMatrix * vec4(vPos, 1.0);
}

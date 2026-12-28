// One arm of one vortex: a curved blade with barbs, or a plain filament at the deepest level.
layout(location = 0) in vec3 aBlade;     // along, across, barb reach
layout(location = 1) in vec4 aVortex;    // site, sense, level, seed
layout(location = 2) in vec3 aAngles;    // two nesting angles, then this arm's own

vec3 armPoint(Vortex v, float along){
  float reach = along * (v.sense < 0.0 ? 1.0 - 0.3*along : 1.0);
  float angle = v.spin + aAngles.z + v.sense*along*PHI*3.0;
  return v.centre + vec3(v.radius*reach*direction(angle), funnelHeight(v, along));
}

void main(){
  Vortex v = findVortex(aVortex.x, aVortex.y, aVortex.z, aAngles.xy);
  float along = aBlade.x, across = aBlade.y;
  vec3 p = armPoint(v, along);
  vec3 forward = normalize(armPoint(v, along + 0.01) - p);
  vec3 outward = normalize(vec3(p.xy - v.centre.xy, 0.0) + vec3(1e-5));
  vec3 up = normalize(outward*2.0*FUNNEL*v.sense*(1.0 - along) + vec3(0.0, 0.0, 1.0));
  vec3 side = normalize(cross(up, forward));
  up = cross(forward, side);

  // Pitched like a turbine blade, so neighbours catch the light differently.
  float pitch = 0.45 * v.sense;
  vec3 flatSide = side*cos(pitch) + up*sin(pitch);
  vec3 flatUp = up*cos(pitch) - side*sin(pitch);

  float level = aVortex.z;
  bool filament = level > 1.5;
  float width = (filament ? 0.0038 : 0.027 * pow(PHI, -1.6*level))
              * smoothstep(-0.04, 0.42, along) * (1.0 - 0.75*along*along*along);
  float barb = (level < 0.5 ? 0.052 : 0.0) * aBlade.z * smoothstep(0.05, 0.4, along);
  p += flatSide*(across*width + barb) + flatUp*width*0.5*(1.0 - across*across);

  vPosition = p;
  vNormal = flatUp*cos(across) + flatSide*sin(across);
  vSurface = vec2(filament ? 0.0 : along*64.0, across);
  // The outermost arms carry the shape; each level inside is quieter.
  vLight = vec2(mix(2.0, 1.5, along) * pow(0.5, level) * (1.0 - 0.6*abs(aBlade.z)), 0.0);
  vPulse = filament ? 0.0 : along*1.3 - v.sense*uTime*0.45 + aVortex.w*0.37 + aAngles.z*0.31;
  gl_Position = uViewProj * vec4(p, 1.0);
}

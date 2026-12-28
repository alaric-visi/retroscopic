// Carved stone, metal and glass tiles. The carving is a height field whose slope bends the light.
in vec3 vWorld;
in vec3 vNormal;
in vec3 vWeights;
in float vRise;
flat in float vSeed;
flat in vec4 vNature;         // kind of carving, metal, albedo, gloss
flat in float vAltitude;
flat in float vRipple;
flat in float vTop;
out vec4 fragColor;

struct Carving { float height; float glow; };   // height in world units

Carving carve(vec3 sides){      // distance to each side, in world units
  float rim = min(sides.x, min(sides.y, sides.z)), inradius = vAltitude/3.0;
  float kind = vNature.x, inner = smoothstep(0.018, 0.024, rim);
  if (inradius < 0.04)                                   // the smallest are plain or lit studs
    return Carving(0.0, kind > 0.90 ? smoothstep(0.010, 0.016, rim) : 0.0);
  if (kind < 0.24)                                       // nested triangles
    return Carving(-0.006*line(rim*42.0, 0.35), 0.0);
  if (kind < 0.44)                                       // slats
    return Carving(-0.008*inner*line(sides.x*46.0, 0.45), 0.0);
  if (kind < 0.62){                                      // triangular studs
    float n = max(floor(vAltitude*22.0), 2.0);
    vec3 cell = fract(sides/vAltitude*n);
    float stud = min(cell.x, min(cell.y, cell.z));
    return Carving(0.007*inner*smoothstep(0.02, 0.16, min(stud, 1.0 - max(cell.x, max(cell.y, cell.z)))), 0.0);
  }
  if (kind < 0.78){                                      // circuit: traces that turn at the seams
    vec3 lane = floor(sides*38.0 + 0.5);
    float along = sides.x < sides.y ? (sides.x < sides.z ? lane.x : lane.z) : (sides.y < sides.z ? lane.y : lane.z);
    float trace = line(rim*38.0, 0.30) * step(0.45, hash11(along + vSeed*50.0));
    return Carving(0.004*trace, trace * inner * step(0.72, hash11(along*3.1 + vSeed*70.0)) * 0.55);
  }
  if (kind < 0.88){                                      // sunken lamp
    float pit = smoothstep(inradius*0.50, inradius*0.56, rim);
    return Carving(-0.012*pit + 0.003*line(rim*60.0, 0.3)*(1.0 - pit), pit);
  }
  return Carving(0.0, 0.0);                              // polished
}

void main(){
  Surface s = Surface(normalize(vNormal), vNature.z, vNature.w, vNature.y, 1.0, 0.0);

  Carving c = carve(vWeights * vAltitude);
  // The slope of the carving, from how it changes between neighbouring pixels.
  vec3 dx = dFdx(vWorld), dy = dFdy(vWorld);
  vec3 r1 = cross(dy, s.normal), r2 = cross(s.normal, dx);
  float det = dot(dx, r1);
  vec3 slope = sign(det) * (dFdx(c.height)*r1 + dFdy(c.height)*r2);
  if (vTop > 0.5){
    s.normal = normalize(abs(det)*s.normal - clamp(slope, -abs(det), abs(det)));
    s.cavity = 1.0 + min(c.height, 0.0)*55.0;
    s.glow = c.glow * (0.35 + 0.3*sin(uTime*(0.3 + vSeed) + vSeed*40.0) + 1.6*vRipple);
  } else if (vTop < -0.5){                               // the back, seen through the glass
    s.albedo *= 0.5;
  } else {                                               // sides darken into the gap, and leak the ripple's light
    s.cavity = 0.18 + 0.82*vRise;
    s.glow = 1.3*vRipple*vRipple*(1.0 - vRise);
  }
  s.gloss = clamp(s.gloss + 0.3*(noise(vWeights*vAltitude*60.0 + vSeed*90.0) - 0.5), 0.05, 0.95);
  fragColor = vec4(shade(s, vWorld), 0.0, 1.0);
}

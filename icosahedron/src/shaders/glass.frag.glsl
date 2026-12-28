// The near side of the original mirror ball: black glass, each pane slightly domed, etched and worn.
in vec3 vWorld;
in vec3 vNormal;
in vec3 vWeights;
in float vRipple;
flat in float vSeed;
out vec4 fragColor;

const float ALTITUDE = 1.42; // of a pane, in world units; they differ by a few percent

void main(){
  vec3 flatNormal = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
  vec3 v = normalize(cameraPosition - vWorld);
  vec3 n = normalize(mix(flatNormal, normalize(vNormal), 0.55));
  float fresnel = pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 5.0);

  vec3 sides = vWeights * ALTITUDE;
  float rim = min(sides.x, min(sides.y, sides.z));
  vec3 fine = vec3(line(sides.x*14.0, 0.03), line(sides.y*14.0, 0.03), line(sides.z*14.0, 0.03));
  vec3 coarse = vec3(line(vWeights.x*4.0, 0.012), line(vWeights.y*4.0, 0.012), line(vWeights.z*4.0, 0.012));
  float lattice = max(fine.x, max(fine.y, fine.z)), quarters = max(coarse.x, max(coarse.y, coarse.z));
  float crossings = smoothstep(0.9, 1.6, fine.x + fine.y + fine.z);
  float border = line(clamp((rim - 0.115)*20.0, -0.5, 0.5), 0.10);
  float across = sides.x < sides.y ? (sides.x < sides.z ? sides.y - sides.z : sides.x - sides.y) : (sides.y < sides.z ? sides.z - sides.x : sides.x - sides.y);
  float ticks = line(across*24.0, 0.08) * step(0.115, rim) * step(rim, mod(floor(across*24.0 + 0.5), 5.0) == 0.0 ? 0.155 : 0.135);
  float smears = noise(vec3(sides.xy*3.0 + vSeed*20.0, sides.z*14.0));

  float reflected = courtyard(reflect(-v, n), 0.90 - 0.37*smears) * (0.13 + 0.87*fresnel);
  float etched = 0.012*lattice + 0.045*crossings + 0.035*quarters + 0.09*border + 0.08*ticks;
  etched *= 0.7 + 2.5*vRipple + 0.8*smears;
  float light = reflected*(0.7 + 0.3*smears) + etched;
  fragColor = vec4(light, 0.4*vRipple*etched, 0.0, clamp(0.10 + 0.5*fresnel + 0.5*light, 0.0, 0.8));
}

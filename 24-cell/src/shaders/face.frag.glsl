// Etched glass, added over the scene.
in vec3 vWorld;
in vec3 vBary;
in float vFlash;
flat in float vSeed;
out vec4 fragColor;

void main(){
  float dist = length(uEye.xyz - vWorld);
  vec3 v = (uEye.xyz - vWorld) / dist;
  // Guarded: a NaN here would be smeared across the screen by the trail pass.
  vec3 n = cross(dFdx(vWorld), dFdy(vWorld));
  n /= max(length(n), 1e-12);
  float grazing = pow(clamp(1.0 - abs(dot(n, v)), 0.0, 1.0), 3.0);

  float edge = min(vBary.x, min(vBary.y, vBary.z)) * 3.0;   // 0 at the rim, 1 in the middle
  float lattice = max(gridLine(vBary.x*12.0, 0.05), max(gridLine(vBary.y*12.0, 0.05), gridLine(vBary.z*12.0, 0.05)));
  float contour = gridLine(edge*4.0 + 0.5, 0.06);
  float scan = pow(max(1.0 - abs(fract(uTime*0.06 + vSeed) * 1.6 - 0.3 - edge), 0.0), 24.0);

  float rimFade = smoothstep(0.0, 0.25, edge);
  float signal = 0.002 + 0.016*grazing;
  signal += lattice * rimFade * (0.007 + 0.03*uWake + 0.30*scan);
  signal += contour * (0.016 + 0.04*uWake);
  signal += scan * 0.020;
  signal += vFlash * (0.02 + 0.30*lattice);

  signal *= fogAt(dist) * smoothstep(0.3, 2.0, dist);
  fragColor = vec4(signal, signal*0.35, 0.0, 1.0);
}

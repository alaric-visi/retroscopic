// Drifting motes, placed entirely from their index so they need no buffer.
out float vBright;

// Integer hash (PCG3D). The usual sin() hash lines neighbours up in visible rows.
vec3 hash3(int n){
  uvec3 v = uvec3(n, n*3 + 1, n*7 + 2) * 1664525u + 1013904223u;
  v += v.yzx * v.zxy;
  v ^= v >> 16u;
  v += v.yzx * v.zxy;
  return vec3(v) / 4294967295.0;
}

void main(){
  vec3 h = hash3(gl_VertexID);
  const float SIZE = 18.0;
  vec3 drift = vec3(0.05, 0.09, 0.03) * uTime * (0.5 + h.y);
  vec3 p = (fract(h + drift/SIZE) - 0.5) * SIZE;
  p += 0.25*sin(uTime*0.2 + h.yzx*TAU);
  p = deform(p);

  float dist = max(length(p - uEye.xyz), 0.1);
  float size = uShape.z * 0.012 * (0.4 + h.x) / dist;
  gl_Position = uViewProj * vec4(p, 1.0);
  gl_PointSize = clamp(size, 1.5, 14.0);
  float twinkle = 0.6 + 0.4*sin(uTime*(0.6 + h.z) + h.x*40.0);
  // Clamped-up points give back the brightness they gained in area; big near ones go soft.
  float area = min(1.0, size*size/2.25) * min(1.0, 5.0/size);
  vBright = (0.35 + clickGlow(p)*2.0) * twinkle * area * fogAt(dist) * smoothstep(0.3, 1.2, dist);
}

// The original's fractal: fold space, stretch it, and do it again. The original coloured a surface with it, too
// darkly to see. Here the lines that space folds down onto are drawn as glowing threads.
// Returns how near the closest thread is, and a number that differs from thread to thread.
vec2 threads(vec3 p, int folds){
  float stretch = 0.7, nearest = 1e3, which = 0.0;
  for (int i = 0; i < folds; i++){
    float e = max(1.2, uTint.x/dot(p, p));
    stretch *= e;
    p = uFold.xyz - abs(abs(p)*e - uFold.w);
    float away = length(p.xz)/stretch;
    if (away < nearest){ nearest = away; which = p.y/stretch + float(i)*0.37; }
  }
  return vec2(nearest, which);
}

// One moment of the same fractal, held still, for etching into metal. Threads would only prick a surface, so this
// is how near the closest crease in space is. Creases cut a surface in lines.
float crease(vec3 p){
  float stretch = 1.0;
  for (int i = 0; i < 3; i++){
    float e = max(1.2, 9.0/dot(p, p));
    stretch *= e;
    p = vec3(1.1, 1.6, 2.0) - abs(abs(p)*e - 2.8);
  }
  return min(abs(p.x), abs(p.z))/stretch;
}

float tint(float which){ return 0.5 + 0.5*sin(TAU*(uTint.y + which*uTint.z)); }

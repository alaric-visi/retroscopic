// The sheet that embedding space is drawn on. Each phase gives it a different shape.

// The hills of the clustering phase: how crowded a place is with neighbours.
float hillAt(vec2 p){
  float sum = 0.0;
  for (int i = 0; i < CLUSTERS; i++){
    vec2 d = (p - uCluster[i].xy)/(uCluster[i].w*1.25);
    sum += exp(-dot(d, d))*(i == 2 ? 0.4 : 1.0);
  }
  return 150.0*sum;
}

vec3 onSheet(vec2 p){
  // Embedding space: the original's bent lines, and a well under each word.
  vec2 bend = vec2(sin(uClock*0.002 + p.x*0.01), cos(uClock*0.002 + p.y*0.01))*40.0*(p.yx/uStage.yx*0.75 + 0.5);
  float wells = 0.0;
  for (int i = 0; i < WORDS; i++){
    vec2 d = (p - uWordPlace[i].xy)/120.0;
    wells += 1.0/(1.0 + dot(d, d));
  }
  // Transformation: a matrix that turns, stretches and shears.
  float turn = 0.35*sin(uClock*0.006), stretch = 1.0 + 0.22*sin(uClock*0.008);
  mat2 matrix = mat2(cos(turn)*stretch, sin(turn), -sin(turn) + 0.3*sin(uClock*0.005), cos(turn)/stretch);

  vec2 flat2 = p + bend*uPhase.y + (matrix*p - p)*uPhase.w;
  float height = -130.0*wells*uPhase.y + hillAt(p)*uPhase.z
    + 34.0*uPhase.w*sin(p.x*0.012 + uClock*0.02)*cos(p.y*0.014 - uClock*0.016) + 46.0*shock(p);
  return vec3(flat2, SHEET_DEPTH + height);
}

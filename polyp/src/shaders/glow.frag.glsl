// The block of light: what reaches each place from the main light, and from the bubbles inside the polyp.
vec4 valueAt(vec3 place){
  float inner = 0.0;
  for (int i = 0; i < BUBBLES; i++){
    vec3 away = place - uBubbles[i].xyz;
    float size = uBubbles[i].w, pulse = 0.6 + 0.4*sin(uTime*1.7 + float(i)*2.1);
    inner += pulse*size*size/(0.02 + dot(away, away));
  }
  return vec4(passage(place, uKey, 0.05, 0.08, 14), inner*4.0*exp(-1.1*max(roughPolyp(place), 0.0)), 0.0, 0.0);
}

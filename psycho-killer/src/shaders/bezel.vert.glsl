// The rim of each word, and a slimmer ring outside it that tilts like a gyroscope's.
void main(){
  int word = gl_InstanceID % WORDS;
  bool outer = gl_InstanceID >= WORDS;
  float size = uWordPlace[word].w, bright = uWordUp[word].w;
  mat3 frame = wordFrame(word);
  float bore = uWordRight[word].w*size, thickness = size;
  if (outer){
    float turn = uTime*0.21 + float(word)*1.3, tip = 0.42*sin(uTime*0.33 + float(word)*2.1);
    vec3 hinge = frame*vec3(direction(turn), 0.0);
    vec3 across = frame*vec3(direction(turn + TAU*0.25), 0.0);
    vec3 face = frame[2]*cos(tip) + across*sin(tip);
    frame = mat3(hinge, cross(face, hinge), face);
    bore *= 1.13;
    thickness *= 0.42;
  }
  placeTurned(uWordPlace[word].xyz, frame, bore, thickness, thickness);
  bool edge = abs(aProfile.z) > 0.9;
  vRibs = vec2(edge ? aTurn.x*180.0 : (outer ? aTurn.x*72.0 : 0.0), 0.0);
  float chase = pow(0.5 + 0.5*cos((aTurn.x + (outer ? 0.13 : -0.09)*uTime)*TAU), 12.0);
  vLight = vec2(0.45 + 0.55*bright, aTurn.y*(bright*(outer ? 0.35 : 0.75) + 0.9*chase));
}

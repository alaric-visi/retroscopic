// Rivets around the face of each bezel. Every fourth is a lamp, for the four sixteenths between spokes.
void main(){
  int word = gl_InstanceID/STUDS, stud = gl_InstanceID % STUDS;
  float size = uWordPlace[word].w;
  vec3 local = vec3(direction(float(stud)/float(STUDS)*TAU)*(uWordRight[word].w - 5.4), 3.0);
  bool lamp = stud % 4 == 0;
  placeBall(uWordPlace[word].xyz + wordFrame(word)*local*size, (lamp ? 2.6 : 1.7)*size);
  float blink = step(0.5, fract(uTime*0.7 + float(stud)/float(STUDS)*2.0));
  vLight = vec2(1.0, lamp ? 0.35 + 0.75*blink : 0.0);
}

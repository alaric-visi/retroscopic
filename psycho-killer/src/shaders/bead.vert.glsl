// The transformation's trail: a string of beads through the places each word has been.
void main(){
  int step = gl_InstanceID % ECHOES;
  float fade = 1.0 - (float(step) + uEchoAge.x)/float(ECHOES);
  float ripple = 0.75 + 0.25*sin(float(step)*0.9 - uTime*5.0);
  placeBall(uEcho[gl_InstanceID].xyz, 5.5*fade*ripple*uPhase.w);
  vLight = vec2(0.6, 1.1*fade*ripple);
}

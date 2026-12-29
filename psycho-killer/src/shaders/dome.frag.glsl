// The boundary of a cluster: a thin glass ball with a slowly turning graticule.
in vec3 vPosition;
in vec3 vBall;
flat in int vCluster;
out vec4 fragColor;

void main(){
  vec3 ball = normalize(vBall), view = normalize(uEye.xyz - vPosition);
  float edge = 1.0 - abs(dot(ball, view));
  float spin = uTime*0.12*(vCluster == 1 ? -1.0 : 1.0);
  float turn = atan(ball.z, ball.x) + spin;
  // Two sets of helices cross into diamonds, and a few parallels hold them.
  float height = asin(clamp(ball.y, -1.0, 1.0));
  float lattice = max(rule(turn/TAU*20.0 + height*2.2, 1.1), rule(turn/TAU*20.0 - height*2.2, 1.1));
  float bands = rule(height*3.0/1.5708, 1.8);
  float scan = exp(-abs(fract(ball.y*0.5 + 0.5 - uTime*0.2) - 0.5)*30.0);
  float strength = uPhase.z*(vCluster == 0 ? 0.6 : vCluster == 1 ? 0.8 : 0.35);
  float light = strength*(0.75*pow(edge, 5.0) + (0.10 + 0.35*edge*edge)*lattice + 0.22*bands + 0.35*scan*(0.3 + lattice));
  fragColor = vec4(light, light*0.18*(1.0 + 2.0*scan), 0.0, 1.0);
}

in vec3 vPos;
in vec3 vAcross;
out vec4 fragColor;

void main(){
  float knot = bump(vAcross.y, 0.05) + bump(1.0 - vAcross.y, 0.05);
  float ripple = 0.5 + 0.5*sin(dot(vPos, vec3(0.021, 0.017, 0.013)) - uTime*0.8);
  float light = (1.0 - vAcross.x*vAcross.x)*vAcross.z*(0.20 + 0.32*ripple*ripple + 0.5*knot);
  fragColor = vec4(light*distanceFade(vPos), 0.0, 0.0, 1.0);
}

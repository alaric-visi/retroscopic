// A pearl: layers of nacre over a small lamp.
in vec3 vPlace;
in vec3 vNormal;
in vec3 vSeed;
out vec4 fragColor;
void main(){
  vec3 view = normalize(uEye.xyz - vPlace);
  vec3 normal = normalize(vNormal);
  float facing = max(dot(normal, view), 0.0);
  float layers = noise(normal.xy*5.0 + vSeed.z*40.0 + 2.0*noise(normal.yz*4.0));
  float nacre = 0.5 + 0.5*sin(facing*9.0 + layers*4.0 + vSeed.z*TAU);
  float lit = lampLight(vPlace, normal);
  float skin = 0.10 + 0.30*max(dot(normal, LAMP), 0.0)*lit + 0.12*nacre*(1.0 - facing);
  float mirror = studio(reflect(-view, normal))*mix(0.25, 1.0, pow(1.0 - facing, 2.0));
  float shine = pow(max(dot(normal, normalize(LAMP + view)), 0.0), 90.0)*lit;
  float inside = pow(facing, 1.6)*(0.75 + 0.25*layers)*(sq(vSeed.x)*1.15 + 0.55*vSeed.y);
  fragColor = vec4(skin + 0.45*mirror + 1.2*shine + inside, inside*(0.25 + 1.2*sq(vSeed.x)) + 0.6*shine, 0.0, 1.0);
}

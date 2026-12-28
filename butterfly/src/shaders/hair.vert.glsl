// One hair: a thin strip that always turns its flat side to the viewer.
in vec3 aRoot;
in vec3 aGrowth;
in vec3 aLook;               // width, brightness, random seed
uniform float uTime;
out vec3 vWorld;
out vec3 vNormal;
out vec2 vLook;              // position along, brightness
void main(){
  float along = position.y, seed = aLook.z;
  vec3 grow = mat3(modelMatrix) * aGrowth;
  float size = length(grow);
  vec3 root = (modelMatrix * vec4(aRoot, 1.0)).xyz;
  vec3 droop = vec3(0.0, -0.30, 0.0) + 0.10*sin(uTime*1.3 + seed*TAU + root*4.0);
  vec3 centre = root + grow*along + droop*size*along*along;
  vec3 toEye = normalize(cameraPosition - centre), side = normalize(cross(grow, toEye));
  vWorld = centre + side*position.x*aLook.x*(1.0 - 0.85*along);
  vNormal = normalize(toEye + 0.7*side*position.x + 0.5*vec3(0.0, 1.0, 0.0));
  vLook = vec2(along, aLook.y);
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
}

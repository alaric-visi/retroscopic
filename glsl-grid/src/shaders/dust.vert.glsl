// Motes drifting through the lattice. They fill a box that follows the camera, wrapping round at its sides.
uniform sampler2D uPicture;
out vec2 vLight;

const float BOX = 14.0;

void main(){
  float id = float(gl_VertexID);
  vec3 seed = vec3(hash(vec3(id, 1.7, 4.1)), hash(vec3(id, 8.3, 2.9)), hash(vec3(id, 5.5, 9.2)));
  float size = hash(vec3(id, 3.3, 6.6));
  vec3 wander = vec3(0.05, 0.08, -0.04)*uTime + 0.15*sin(uTime*0.4*(0.5 + seed) + seed.yzx*TAU);
  vec3 fromEye = mod(seed*BOX + wander - uEye, BOX) - BOX*0.5;

  vec3 view = fromEye*uView;
  float away = length(view);
  vec2 uv = project(view);
  float inFront = step(away, textureLod(uPicture, uv, 0.0).z);
  float pixels = (0.006 + 0.010*size*size)/(max(view.z, 0.1)*pixelAngle());
  float drawn = max(pixels, 1.6);
  float faded = smoothstep(BOX*0.5, BOX*0.25, away)*smoothstep(0.4, 1.2, away);
  float light = inFront*faded*min(pixels*pixels/(drawn*drawn), 1.0)*(0.25 + 0.75*hash(vec3(id, 7.0, 1.0)));

  vLight = light*mix(vec2(0.5, 0.05), vec2(0.7, 0.7), step(0.93, size));
  bool visible = view.z > 0.1 && light > 0.002;
  gl_Position = visible ? vec4(uv*2.0 - 1.0, 0.0, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
  gl_PointSize = drawn*2.0;
}

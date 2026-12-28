// One molecule: a tiny rod that lies the way the liquid lies there, drifts with it, and fades in
// and out so that it can start again from home.
out vec2 vAcross;   // position on the rod, in half-widths
flat out float vHalfLength; // in half-widths
flat out vec2 vLie;
flat out float vStrength;
uniform sampler2D uCrystal;
uniform sampler2D uMolecules;

const float LIFE = 7.0;     // seconds
const float DRIFT = 0.55;

void main(){
  vec3 random = hash3(float(gl_InstanceID));
  float life = uTime/LIFE + random.z, age = fract(life);
  vec2 home = fract(random.xy + hash3(floor(life) + random.z*977.0).xy);
  vec2 span = windowSize(uView)*1.05;
  vec2 place = uView.xy + (fract(home - uView.xy/span) - 0.5)*span; // scattered over the window but fixed to the crystal

  vec4 molecules = textureLod(uMolecules, place/TILE, 0.0);
  place += molecules.zw*(age - 0.5)*DRIFT;
  vec2 along = direction(textureLod(uMolecules, place/TILE, 0.0).xy);
  vLie = molecules.xy;

  vec3 crystal = textureLod(uCrystal, screenAt(place, uView), 0.0).xyz;
  float wet = smoothstep(0.7, 0.25, length(crystal.yz));
  float size = mix(0.6, 1.5, random.x*random.y);
  vStrength = wet*smoothstep(0.0, 0.2, age)*smoothstep(1.0, 0.8, age)*mix(0.35, 1.0, random.y);

  float halfWidth = max(0.00135*size, 0.9*uView.z/uSceneSize.y);
  vHalfLength = 0.011*size/halfWidth;
  vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1)*2.0 - 1.0;
  vAcross = corner*vec2(vHalfLength + 1.0, 2.0);
  place += (along*vAcross.x + vec2(-along.y, along.x)*vAcross.y)*halfWidth;
  gl_Position = vStrength < 0.01 ? vec4(2.0, 2.0, 2.0, 1.0) : vec4(screenAt(place, uView)*2.0 - 1.0, 0.0, 1.0);
}

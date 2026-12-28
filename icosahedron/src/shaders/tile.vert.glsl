// One mosaic tile, stretched over its triangle. See prism() in tiles.ts for the meaning of
// `position` and `normal`. Tiles stand up towards the core and lean on the ripple passing under them.
in vec3 aCornerA;
in vec3 aCornerB;
in vec3 aCornerC;
in vec2 aTile;               // random seed, centredness

out vec3 vWorld;
out vec3 vNormal;
out vec3 vWeights;           // how near to each corner, 0..1
out float vRise;             // 0 at the base, 1 at the top
flat out float vSeed;
flat out vec4 vNature;        // kind of carving, metal, albedo, gloss
flat out float vAltitude;    // the triangle's height, in world units
flat out float vRipple;
flat out float vTop;

const float GAP = 0.006;
const float BEVEL = 0.011;
const float RECESS = 0.17;   // closed tiles stand behind the lattice, so its trusses stay in view

// Faces turned towards the viewer open from the middle, leaving a ragged rim.
float closedness(vec3 inward){
  float facing = dot(mat3(modelMatrix) * -inward, normalize(cameraPosition));
  float opening = smoothstep(0.30, 0.74, facing);
  return 1.0 - smoothstep(0.0, 0.28, opening*0.97 - 0.86*(1.0 - aTile.y) + 0.10*(aTile.x - 0.5));
}

void main(){
  vec3 corners[3] = vec3[3](aCornerA, aCornerB, aCornerC);
  vec3 middle = (aCornerA + aCornerB + aCornerC) / 3.0;
  vec3 inward = -normalize(cross(aCornerB - aCornerA, aCornerC - aCornerA));
  float seed = aTile.x, altitude = length(aCornerA - middle) * 1.5, inradius = altitude / 3.0;
  float closed = closedness(inward);
  vRipple = ripple(middle);

  int corner = int(position.x + 0.5);
  float inset = 1.0 - (GAP + BEVEL*position.y) / inradius;
  float thickness = altitude * (0.10 + 0.30*seed*seed) + 0.12*vRipple*(0.4 + 0.6*fract(seed*5.7));
  float height = thickness*position.z - (position.z > 0.4 && position.y < 0.5 ? BEVEL - thickness*0.5 : 0.0);
  height = max(height, 0.0)*closed + mix(0.10, -RECESS, smoothstep(0.7, 1.0, closed));
  vec3 local = middle + (corners[corner] - middle)*inset*closed + inward*height;

  vec3 lean = normalize(vec3(fract(seed*17.3), fract(seed*31.9), fract(seed*47.1)) - 0.5) * 0.10;
  vec3 aside = normalize(middle - corners[int(abs(normal.x) + 0.5)]);
  vec3 facing = abs(normal.z) > 0.5 ? inward*normal.z + lean : normalize(aside + inward*normal.y);

  vWorld = (modelMatrix * vec4(local, 1.0)).xyz;
  vNormal = mat3(modelMatrix) * facing;
  vWeights = vec3(corner == 0, corner == 1, corner == 2);
  vRise = position.z;
  vSeed = seed;
  vNature = vec4(hash11(seed*91.0), hash11(seed*13.0) > 0.55 ? 0.85 : 0.25, 0.20 + 0.62*hash11(seed*29.0), 0.35 + 0.5*hash11(seed*53.0));
  vAltitude = altitude;
  vTop = normal.z;
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
}

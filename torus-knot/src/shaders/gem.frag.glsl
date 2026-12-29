// Cut glass. Light is followed as it bends going in, bounces off the insides of the faces, and leaves.
in vec3 vPlace;
in vec3 vOwn;
in vec4 vNormal;
uniform mat4 uPlace;
uniform vec4 uSlabs[SLABS];   // pairs of opposite faces: which way they face, and how far out they are
uniform int uSlabCount;
out vec4 fragColor;

const float BEND = 1.62;
const int BOUNCES = 5;

// How much light glass throws back, given how squarely it is met.
float mirrored(float facing){ return 0.056 + 0.944*pow(1.0 - facing, 5.0); }

// What can be seen from the gem in a direction: the studio, and the knot's light.
vec2 around(vec3 place, vec3 way){
  return studio(way, 0.05)*1.2 + light(knotSeen(place, way, 14.0)*0.42, 0.72);
}

void main(){
  mat3 turn = mat3(uPlace);
  vec3 toEye = uEye.xyz - vPlace;
  float depth = length(toEye);
  vec3 ray = -toEye/depth, n = normalize(vNormal.xyz);
  float facing = max(-dot(ray, n), 0.0);
  float thrown = mirrored(facing);
  vec2 sum = around(vPlace, reflect(ray, n))*thrown;
  float key = litAt(vPlace + n*0.02);
  sum += light(key*min(highlight(n, -ray, uKey.xyz, 0.12), 5.0)*0.10, 0.2);

  vec3 p = vOwn, d = refract(ray, n, 1.0/BEND)*turn;
  float left = 1.0 - thrown;
  for (int i = 0; i < BOUNCES; i++){
    float reach = 1e3;
    vec3 face = vec3(0.0);
    for (int k = 0; k < uSlabCount; k++){
      float pace = dot(d, uSlabs[k].xyz), away = (uSlabs[k].w - sign(pace)*dot(p, uSlabs[k].xyz))/max(abs(pace), 1e-5);
      if (away < reach){ reach = away; face = uSlabs[k].xyz*sign(pace); }
    }
    // A thread of the knot's light hangs in the middle of the glass.
    vec3 closest = p + d*clamp(-dot(p, d), 0.0, reach);
    vec2 near = threads(closest*3.6, 2);
    float thread = sq(0.0009/(sq(near.x) + 0.0009))*1.3 + 0.25;
    sum += light(left*thread*exp(-dot(closest, closest)*11.0), 0.3 + 0.7*tint(near.y));

    p += d*max(reach, 0.0);
    left *= exp(-reach*0.28);
    vec3 leaving = refract(d, -face, BEND);
    float kept = 1.0;
    if (dot(leaving, leaving) > 0.0){
      kept = mirrored(dot(leaving, face));
      vec2 seen = around(vPlace, turn*leaving);
      sum += (seen + light(0.35*seen.x*float(i)*0.3, 0.9))*left*(1.0 - kept);
    }
    left *= kept;
    if (left < 0.02) break;
    d = reflect(d, -face);
  }
  sum += light(left*0.04, 0.4);
  fragColor = vec4(sum*faded(depth), 0.0, 0.0);
}

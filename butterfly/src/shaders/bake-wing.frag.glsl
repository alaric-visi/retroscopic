// Paints one wing: either its relief (BAKE_RELIEF) or its pattern.
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uField;    // distance to outline, field, highlight, vein
uniform vec4 uBounds;
uniform vec4 uSpots[SPOT_COUNT];   // centre, radii
uniform vec4 uEyespot;             // centre, radius
uniform float uInset;              // how far inside the outline the amber starts, if the field missed the wing

const float CELLS = 17.0;          // small cells between the veins, per unit

// Distance to the wall between neighbouring cells.
float cellWall(vec2 p){
  vec2 home = floor(p), f = fract(p), nearest = vec2(0.0);
  float best = 9.0, wall = 9.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++){
    vec2 to = vec2(x, y) + 0.15 + 0.7*hash22(home + vec2(x, y)) - f;
    float d = dot(to, to);
    if (d < best){ best = d; nearest = to; }
  }
  for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++){
    vec2 to = vec2(x, y) + 0.15 + 0.7*hash22(home + vec2(x, y)) - f, apart = to - nearest;
    if (dot(apart, apart) > 1e-4) wall = min(wall, dot(0.5*(to + nearest), normalize(apart)));
  }
  return wall;
}

// 1 in the middle of the nearest spot, 0 at its rim, negative outside.
float spotDepth(vec2 p){
  float depth = -9.0;
  for (int i = 0; i < SPOT_COUNT; i++) depth = max(depth, 1.0 - length((p - uSpots[i].xy) / uSpots[i].zw));
  return depth;
}

float height(vec2 p, vec4 field){
  float vein = field.w;
  float pillow = 1.0 - exp(-vein*16.0);                                   // membrane swells between veins
  float cord = exp(-vein*vein*2600.0);
  float walls = 1.0 - smoothstep(0.0, 0.10, cellWall(p*CELLS + 0.35*noise(p*9.0)));
  float rim = exp(-abs(field.x - 0.018)*110.0);                           // rolled edge
  float spots = smoothstep(-0.05, 0.45, spotDepth(p));
  return 0.42*pillow + 0.40*cord + 0.08*walls*smoothstep(0.0, 0.04, vein) + 0.22*rim + 0.16*spots;
}

float amberDistance(vec4 field){ return max(field.y, field.x - uInset); }

vec4 fieldAt(vec2 uv){ return texture(uField, uv); }

#ifdef BAKE_RELIEF
void main(){
  vec2 p = uBounds.xy + vUv*uBounds.zw;
  const float STEP = 0.003;
  float here = height(p, fieldAt(vUv));
  float right = height(p + vec2(STEP, 0.0), fieldAt(vUv + vec2(STEP, 0.0)/uBounds.zw));
  float up = height(p + vec2(0.0, STEP), fieldAt(vUv + vec2(0.0, STEP)/uBounds.zw));
  vec3 normal = normalize(vec3(vec2(here - right, here - up) * 0.045 / STEP, 1.0));

  vec4 field = fieldAt(vUv);
  float spot = spotDepth(p);
  float fieldRim = exp(-abs(amberDistance(field))*150.0) * step(0.02, field.x);
  float glow = 0.42*smoothstep(-0.05, 0.7, spot) + 0.16*fieldRim;
  fragColor = vec4(normal.xy*0.5 + 0.5, here*0.8, glow);
}
#else
void main(){
  vec2 p = uBounds.xy + vUv*uBounds.zw;
  vec4 field = fieldAt(vUv);
  float vein = field.w;
  float ragged = (noise(p*70.0) - 0.5)*0.030 + (noise(p*18.0) - 0.5)*0.030;   // scales do not end in a clean line

  float dusting = 0.75 + 0.5*noise(p*26.0);
  float border = 0.075*dusting + 0.07*smoothstep(0.08, 0.0, field.x);
  float inField = amberDistance(field);
  float amber = smoothstep(-0.004, 0.022, inField + ragged);
  float light = smoothstep(-0.06, 0.09, max(field.z, field.x - uInset - 0.08) + ragged);
  float depth = smoothstep(0.0, 0.30, inField);
  float tone = mix(border, (0.30 + 0.20*depth + 0.26*light)*(0.82 + 0.36*noise(p*vec2(7.0, 13.0))), amber);

  float alongVein = smoothstep(0.006, 0.050, vein + ragged*0.5);
  tone *= mix(0.30, 1.0, alongVein);
  float wall = smoothstep(0.02, 0.10, cellWall(p*CELLS + 0.35*noise(p*9.0)));
  tone *= mix(0.78, 1.0, wall);

  float spot = spotDepth(p);
  tone = mix(tone, 0.04, smoothstep(-0.45, -0.15, spot)*(1.0 - amber*0.4));   // dark ring sets the spot off
  tone = mix(tone, 0.55 + 0.35*smoothstep(0.0, 0.6, spot), smoothstep(-0.02, 0.10, spot + ragged*3.0));

  if (uEyespot.z > 0.0){
    float r = length(p - uEyespot.xy)/uEyespot.z + ragged*2.0;
    float rings = mix(0.70, 0.04, smoothstep(0.66, 0.72, r));
    rings = mix(0.03, rings, smoothstep(0.34, 0.40, r));
    rings = mix(1.0, rings, smoothstep(0.08, 0.14, length(p - uEyespot.xy - uEyespot.z*vec2(-0.10, 0.12))/uEyespot.z));
    tone = mix(rings, tone, smoothstep(1.0, 1.12, r));
  }
  float through = amber*alongVein*(0.45 + 0.55*light)*mix(0.5, 1.0, wall);
  float scales = mix(0.35, 1.0, alongVein);
  fragColor = vec4(tone, 0.30 + 0.30*amber, through, scales);
}
#endif

// Armour plating with real depth: the baked relief is ray-marched, so panels hide what is behind them.
in vec3 vWorld;
in vec3 vNormal;
in vec3 vFaceNormal;
in vec3 vTangent;
in vec4 vSurface;
in float vHeat;
flat in float vSeed;
out vec4 fragColor;

uniform sampler2D uRelief;   // normal xy, height, glow
uniform sampler2D uFinish;   // albedo, gloss

const float RELIEF_DEPTH = 0.012;   // in plating tiles
const float MARCH_STEPS = 9.0;

// Slides uv to where the line of sight really meets the relief.
vec2 meetRelief(vec2 uv, vec2 slope, float lod){
  vec2 stride = slope * RELIEF_DEPTH / MARCH_STEPS;
  float ray = 1.0, height = textureLod(uRelief, uv, lod).b, previous = height;
  for (float i = 0.0; i < MARCH_STEPS && height < ray; i++){
    previous = height;
    uv -= stride;
    ray -= 1.0 / MARCH_STEPS;
    height = textureLod(uRelief, uv, lod).b;
  }
  float under = height - ray, over = ray + 1.0/MARCH_STEPS - previous;
  return under > 0.0 && over > 0.0 ? uv + stride * under / (under + over) : uv;
}

void main(){
  vec3 face = normalize(vFaceNormal), tangent = normalize(vTangent), bitangent = cross(face, tangent);
  vec3 v = normalize(cameraPosition - vWorld);
  vec2 uv = vSurface.xy, dx = dFdx(uv), dy = dFdy(uv);
  float depth = vSurface.z, fromCrack = vSurface.w;
  float lod = 0.5*log2(max(dot(dx, dx), dot(dy, dy))) + log2(float(textureSize(uRelief, 0).x));

  bool top = depth < 0.01;
  if (top && lod < 4.0){
    vec2 slope = vec2(dot(v, tangent), dot(v, bitangent)) / max(dot(v, face), 0.25);
    uv = meetRelief(uv, slope, max(lod, 0.0));
  }
  vec4 relief = textureGrad(uRelief, uv, dx, dy);
  vec2 finish = textureGrad(uFinish, uv, dx, dy).rg;

  Surface s;
  s.normal = normalize(vNormal);
  s.metal = 0.55;
  if (top){
    vec2 bump = relief.xy*2.0 - 1.0;
    s.normal = normalize(face*sqrt(max(1.0 - dot(bump, bump), 0.05)) + tangent*bump.x + bitangent*bump.y);
    s.albedo = finish.r * (0.72 + 0.5*vSeed);
    s.gloss = finish.g;
    s.cavity = 0.35 + 0.65*smoothstep(0.0, 0.55, relief.b);
    s.glow = relief.a * (0.30 + 1.1*vHeat);
    // Scorched next to the crack, with light spilling over the lip.
    float lip = exp(-fromCrack*70.0);
    s.albedo *= 1.0 - 0.45*lip*vHeat;
    s.glow += lip * vHeat * 0.30;
  } else {
    // The broken side: layered like laminate, hottest at the bottom.
    float layers = 0.5 + 0.5*sin(depth*38.0 + 4.0*noise(vSurface.xy*90.0));
    bool bevel = depth < 0.2;
    s.albedo = bevel ? 0.95 : 0.30 + 0.35*layers;
    s.gloss = bevel ? 0.7 : 0.25;
    s.cavity = bevel ? 1.0 : 1.0 - 0.65*depth;
    s.glow = (0.06 + 0.75*vHeat) * depth*depth * (0.25 + 0.75*layers);
  }
  // Seen from behind, a plate is only an outline: the original left these faces empty.
  float presence = mix(0.28, 1.0, smoothstep(-0.05, 0.10, dot(v, face)));
  fragColor = vec4(shade(s, vWorld)*presence, 0.0, 1.0);
}

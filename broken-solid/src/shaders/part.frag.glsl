in vec3 vWorld;
in vec3 vNormal;
in vec2 vUv;
in float vAlong;
flat in int vFinish;
flat in float vSeed;
out vec4 fragColor;

const int METAL = 0, DARK = 1, LAMP = 2, FILAMENT = 3, GHOST = 4;   // must match FINISH in parts.ts

// Packets of light running along a girder's core, each girder with its own rhythm.
float pulse(){
  float direction = vSeed > 0.5 ? 1.0 : -1.0;
  float head = fract(vAlong*0.45*direction - uTime*(0.16 + 0.2*fract(vSeed*7.31)) + vSeed*11.0);
  return pow(head, 14.0);
}

void main(){
  Surface s;
  s.normal = normalize(vNormal);
  s.cavity = 1.0;
  s.glow = 0.0;
  if (vFinish == METAL){
    float brushed = hash21(floor(vec2(vAlong*900.0, 1.0)));
    s.albedo = 0.80 - 0.10*brushed;
    s.gloss = 0.62;
    s.metal = 0.9;
  } else if (vFinish == DARK){
    s.albedo = 0.35;
    s.gloss = 0.4;
    s.metal = 0.5;
  } else {
    s.albedo = 0.2;
    s.gloss = 0.3;
    s.metal = 0.0;
    s.glow = vFinish == GHOST ? 1.7 : vFinish == LAMP ? 0.75 + 0.8*pulse() : 0.30 + 1.8*pulse();
  }
  fragColor = vec4(shade(s, vWorld), 0.0, 1.0);
}

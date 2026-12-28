in vec3 vNormal;
flat in float vFinish;             // Finish in lantern.ts
in float vAlong;
in vec2 vRail;
out vec4 fragColor;

// Engraving on the metal: panel joints, a rivet in each panel, and brushed grain. 0 where cut away.
float engraving(){
  if (vRail.x < 0.0) return 1.0;
  float px = max(fwidth(vRail.x), fwidth(vRail.y)) + 1e-5;
  float along = vRail.x*3.0;
  float joint = smoothstep(0.02, 0.02 + px*3.0, abs(fract(along) - 0.5));
  float rivet = length(vec2((fract(along + 0.5) - 0.5)/3.0, vRail.y - 0.17));
  float ring = 1.0 - smoothstep(0.0, px, 0.008 - abs(rivet - 0.022));
  float grain = 0.86 + 0.28*hash21(floor(vRail*vec2(9.0, 150.0)));
  return mix(joint*mix(0.35, 1.0, ring)*grain, 0.92, smoothstep(0.02, 0.08, px));
}

void main(){
  vec3 view = normalize(uEye - vPos);
  vec3 n = normalize(vNormal);
  float facing = abs(dot(n, view));
  float fade = distanceFade(vPos);
  float wave = railWave(vPos);

  float signal, glow = 0.0;
  if (vFinish > 3.5) {             // rail and wire averaged, for shards too far off to tell them apart
    signal = 0.16 + 0.12*wave + 0.46*wave*wave + lampsOn(n)*0.20;
    glow = signal*signal*0.08;
  } else if (vFinish > 2.5) {             // the globe: hottest where it is seen face on
    float lamp = lampLight(vPos);
    signal = 0.16 + lamp*(0.12 + 0.75*facing*facing*facing);
    glow = lamp*lamp*0.30*facing;
  } else if (vFinish > 1.5) {      // the wire in the rail, with a spark running along it
    float spark = pow(0.5 + 0.5*sin(TAU*(vAlong - uTime*0.35 - vUnitSeed.y)), 24.0);
    signal = 0.34 + 1.25*wave*wave + spark*0.8*wave;
    glow = signal*signal*0.22;
  } else {
    bool polished = vFinish > 0.5;
    float diffuse = 0.07 + 0.20*max(dot(n, KEY), 0.0) + 0.22*wave;
    float shine = surroundings(reflect(-view, n)) * fresnel(facing, polished ? 0.62 : 0.24);
    signal = engraving() * (diffuse + lampsOn(n)*0.42)*(polished ? 0.55 : 0.8) + shine*(polished ? 0.75 : 0.45);
  }
  fragColor = vec4(min(signal, 1.15)*fade, glow*fade, 0.0, 1.0);
}

flat in vec3 vLampA, vLampB, vLampC, vNeighbour;
flat in vec4 vLampLight;
flat in vec2 vUnitSeed;
in vec3 vPos;

const vec3 KEY = vec3(0.36, 0.80, 0.48);   // a faint, distant light that gives metal its shape in the dark

// Light from one lamp. It softens near the lamp and wraps a little round the edge of things.
float fromLamp(vec3 lamp, float brightness, vec3 normal, float reach){
  vec3 to = lamp - vPos;
  float d2 = dot(to, to);
  float facing = max(dot(normal, to)/sqrt(d2 + 1e-4)*0.75 + 0.25, 0.0);
  return brightness * facing * reach*reach/(d2 + reach*reach*0.35);
}

float lampsOn(vec3 normal){
  float reach = vUnitSeed.x*0.8;
  return fromLamp(vLampA, vLampLight.x, normal, reach)
       + fromLamp(vLampB, vLampLight.y, normal, reach)
       + fromLamp(vLampC, vLampLight.z, normal, reach)
       + fromLamp(vNeighbour, vLampLight.w, normal, 7.0);
}

// What a polished surface sees: the wave itself, far off in that direction, and a few bright windows.
float surroundings(vec3 direction){
  float wave = railWave(vPos + direction*260.0);
  float window = smoothstep(0.90, 0.96, dot(direction, KEY));
  float bars = smoothstep(0.80, 0.95, sin(direction.x*9.0 + direction.y*4.0)) * smoothstep(0.1, 0.7, direction.z);
  return 0.04 + 0.42*wave*wave + 1.3*window + 0.35*bars;
}

float fresnel(float facing, float base){ return base + (1.0 - base)*pow(1.0 - clamp(facing, 0.0, 1.0), 5.0); }

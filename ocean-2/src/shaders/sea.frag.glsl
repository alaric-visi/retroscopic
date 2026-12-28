in vec2 vPatch;
in vec2 vBent;
in vec3 vSeen;
in float vHeight;
flat in float vSunlit;
out vec4 fragColor;            // brightness and heat
uniform sampler2DArray uRipples;
uniform sampler2D uHeavens;

const float SMOOTHEST = 0.0012;    // slope left over at the finest scale, squared
const vec2 TO_SUN = normalize(SUNLIGHT.xz);
const float HEAVENS_TEXEL = TAU/3072.0; // radians; the width is set in renderer.ts
const float SUN_SPREAD = 0.0012;   // the sun is a disc and not a point, which widens each glint

/** A net of thin threads, 1 along each. Where they are too fine for a pixel to follow, their average. */
float net(vec2 p, float layer, float pixel){
  vec2 n = abs(noises(p, layer));
  return mix(1.0 - min(n.x, n.y), 0.76, smoothstep(0.15, 0.7, pixel));
}

struct Water {
  vec2 slope;
  float rough;   // spread of the slopes too small to see, squared
  float foam;
};

/** Patches of wind that ruffle the water as they cross it. Around 1. */
float gust(vec2 place){
  vec2 p = downWind(place - WIND*uTime*7.0)*vec2(0.6, 1.0);
  return clamp(1.0 + 0.55*noises(p*0.011, 0.1).x + 0.45*noises(p*0.029, 0.3).y, 0.35, 1.7);
}

Water waterHere(){
  Swell swell = swellAt(vBent, dFdx(vBent), dFdy(vBent));
  Water water = Water(swell.slope, SMOOTHEST + swell.lost, 0.0);
  float ruffled = gust(vPatch);
  for (int i = 0; i < TABLES; i++){
    vec4 r = texture(uRipples, vec3(vPatch/PATCH[i], i));
    float strength = i == 0 ? 1.0 : ruffled;
    water.slope += r.xy*strength;
    water.rough += max(r.w - dot(r.xy, r.xy), 0.0)*strength*strength;   // ripples too small to see from here
    water.foam += r.z*strength;
  }
  return water;
}

/** The sun's image, broken into glints by the ripples. */
float glitter(vec3 normal, vec3 toEye, float rough){
  vec3 halfway = normalize(SUNLIGHT + toEye);
  float up = max(dot(normal, halfway), 1e-3), c2 = up*up;
  float spread = 2.0*rough + SUN_SPREAD;
  float fresnel = 0.02 + 0.98*pow(1.0 - max(dot(toEye, halfway), 0.0), 5.0);
  return exp((c2 - 1.0)/(c2*spread))/(spread*c2*c2)*fresnel;
}

/** A lacy net that closes up where there is most of it. Gives how much it covers, and its shading. */
vec2 foam(float amount, vec2 slope, float pixel){
  if (amount < 0.02) return vec2(0.0);
  vec2 p = vPatch + slope*0.4;
  p += 0.6*noises(p*0.8, 0.2);
  float wide = net(p*0.7, 0.4, pixel*0.7), fine = net(p*2.3, 0.6, pixel*2.3);
  float bubbles = 0.5 + 0.5*noises(p*11.0, 0.8).x*smoothstep(0.09, 0.02, pixel);
  float lace = wide*0.55 + fine*0.33 + bubbles*0.12;
  float edge = 1.03 - 0.42*min(amount, 1.0);
  return vec2(smoothstep(edge, edge + 0.20, lace)*0.95, 0.20 + 0.95*fine*fine*fine*(0.45 + 0.55*bubbles));
}

/** Old foam and bubbles, drawn out by the wind into long streaks. */
float streaks(vec2 place){
  vec2 p = downWind(place);
  p.y += 3.0*noises(place*0.03, 0.7).x;
  float lines = noises(p*vec2(0.014, 0.10), 0.5).x + 0.6*noises(p*vec2(0.04, 0.27), 0.9).y;
  return smoothstep(0.10, 1.1, lines);
}

/** The sky seen in the water, blurred by how rough it is. */
float reflected(vec3 toEye, vec3 normal, float sigma){
  vec3 bounced = reflect(-toEye, normal);
  bounced.y = abs(bounced.y) + sigma*0.35;
  return textureLod(uHeavens, heavensAt(normalize(bounced)), clamp(log2(sigma/HEAVENS_TEXEL), 0.0, 8.0)).r*1.45;
}

/** How much of what is seen is reflection. Rough water shows less of it at a glancing angle. */
float mirror(float facing, float sigma){
  return 0.02 + 0.98*pow(1.0 - facing, 5.0*exp(-2.69*sigma))/(1.0 + 22.7*pow(sigma, 1.5));
}

/** The water's own light: darker in the troughs, and glowing where the sun shines through a crest. */
float body(vec2 slope, float raised, float into, float facing){
  float leaning = -dot(slope, TO_SUN);   // above 0 on slopes that face the sun
  float through = raised*raised*into*into*clamp(0.5 + leaning*1.6, 0.0, 1.0)*(0.25 + 0.75*facing)*vSunlit;
  return (0.036 + 0.085*raised)*clamp(1.0 + leaning*1.5, 0.35, 2.2) + 0.42*through;
}

/** Sea mist, thicker further off and in drifting banks, taking its light from the sky behind it. */
vec2 misted(vec2 seen, float away){
  float banks = 1.0 + 0.6*noises((vPatch - WIND*uTime*3.0)*0.0035, 0.15).x;
  float haze = 1.0 - exp(-max(away - 60.0, 0.0)*0.00034*banks);
  float behind = textureLod(uHeavens, heavensAt(normalize(vec3(vSeen.x, 0.0, vSeen.z))), 6.0).r;
  return mix(seen, vec2(behind*0.85, 0.0), haze);
}

void main(){
  Water water = waterHere();
  float away = length(vSeen);
  float pixel = sqrt(length(dFdx(vPatch))*length(dFdy(vPatch)));   // metres of water across a pixel, typically
  vec3 toEye = -vSeen/away;
  vec3 normal = normalize(vec3(-water.slope.x, 1.0, -water.slope.y));
  float facing = max(dot(normal, toEye), 0.02), sigma = sqrt(water.rough), sunward = dot(normal, SUNLIGHT);
  float raised = smoothstep(-2.6, 3.2, vHeight);
  float into = max(-dot(toEye.xz, TO_SUN), 0.0);    // looking towards the sun

  float light = mix(body(water.slope, raised, into, facing), reflected(toEye, normal, sigma), mirror(facing, sigma));
  float shine = glitter(normal, toEye, water.rough)*0.24*vSunlit*smoothstep(-0.02, 0.10, sunward);
  vec2 seen = vec2(light, 0.0) + shine*vec2(1.0, 0.55);

  // Foam catches the sun side-on, and the sky from above.
  float lit = 0.38 + 0.26*raised + 0.55*vSunlit*clamp(sunward*2.2 + 0.25*into, 0.0, 1.0);
  float fresh = water.foam*(0.5 + 0.9*raised), old = 0.45*streaks(vPatch + water.slope)*smoothstep(1.5, 0.4, pixel);
  vec2 froth = foam(fresh + old, water.slope, pixel);
  seen = mix(seen, vec2(1.0, 0.12)*lit*froth.y, froth.x);

  fragColor = vec4(misted(seen, away), 0.0, 1.0);
}

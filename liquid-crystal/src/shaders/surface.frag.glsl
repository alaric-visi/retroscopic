// The crystal under a polarising microscope: depth becomes engraved fringes on steep ground, and
// smooth ground is covered by the liquid.
in vec2 vUv;
out vec4 fragColor; // light, heat
uniform sampler2D uCrystal;
uniform sampler2D uMolecules;
uniform sampler2D uFingerprint;

const float LINES_PER_HEIGHT = 95.0; // engraved lines that would fit down the window
const float MOST_SPLITS = 10.0;
const float RELIEF = 0.55;
const float CROWDED = 0.02;

struct Groove { float height; float slope; float spark; };

float depthAt(vec2 uv){ return texture(uCrystal, uv - uCrystalJitter).x; }

struct Ground { float depth; vec2 slope; float fault; };

/**
 * The crystal at any point, from the nearest place it was worked out, and whether it jumps nearby.
 * Where jumps crowd closer than pixels they would blur to a flat wash, so there we see the smooth
 * shape they follow instead.
 */
Ground groundAt(vec2 uv){
  ivec2 size = textureSize(uCrystal, 0);
  vec2 position = (uv - uCrystalJitter)*vec2(size);
  ivec2 cell = clamp(ivec2(floor(position)), ivec2(0), size - 1);
  vec2 away = position - (vec2(cell) + 0.5);
  vec2 unit = windowSize(uView)/vec2(size);
  vec4 here = texelFetch(uCrystal, cell, 0);

  float jump = 0.0, crowding = 0.0;
  vec2 smoothSlope;
  for (int axis = 0; axis < 2; axis++){
    ivec2 aside = ivec2(0);
    aside[axis] = away[axis] < 0.0 ? -1 : 1;
    vec4 near = texelFetch(uCrystal, clamp(cell + aside, ivec2(0), size - 1), 0);
    vec4 far = texelFetch(uCrystal, clamp(cell - aside, ivec2(0), size - 1), 0);
    float expected = dot(here.yz, vec2(aside)*unit);
    float nearJump = abs(near.x - here.x - expected), farJump = abs(far.x - here.x + expected);
    jump = max(jump, nearJump);
    crowding = max(crowding, min(nearJump, farJump));
    smoothSlope[axis] = (near.w - far.w)*float(aside[axis])*0.5/unit[axis];
  }
  if (crowding > CROWDED) return Ground(here.w + dot(smoothSlope, away*unit), smoothSlope, 0.0);
  return Ground(here.x + dot(here.yz, away*unit), here.yz, smoothstep(0.02, 0.09, jump));
}

/** One set of lines of equal depth, `count` to each unit of depth. A few carry a spark along their length. */
Groove grooves(float depth, float count, float along){
  float line = depth*count, wave = line*TAU;
  float height = cos(wave), chance = hash(vec2(floor(line + 0.5), count));
  float spark = pow(fract(along*0.9 + chance*37.0 - uTime*(chance - 0.75)*0.5), 9.0)*step(0.62, chance)*smoothstep(0.55, 1.0, height);
  return Groove(height, -sin(wave), spark);
}

/** Lines of equal depth that split in two wherever there is room, so they are evenly fine everywhere. */
Groove engraving(float depth, float steepness, float along){
  float splits = clamp(log2(LINES_PER_HEIGHT/(uView.z*max(steepness, 1e-4))), -3.0, MOST_SPLITS);
  float whole = floor(splits), between = smoothstep(0.0, 1.0, splits - whole);
  Groove coarse = grooves(depth, exp2(whole), along), fine = grooves(depth, exp2(whole + 1.0), along);
  return Groove(mix(coarse.height, fine.height, between), mix(coarse.slope, fine.slope, between), mix(coarse.spark, fine.spark, between));
}

/** How much of the lamp reaches here past taller ground, and how much of the sky is in view. */
vec2 shelter(vec2 uv, float depth, vec2 slope){
  vec2 toLamp = lamp().xy, page = vec2(1.0)/windowSize(uView);
  float shade = 0.0, closed = 0.0;
  float start = hash(gl_FragCoord.xy + uJitter*9e5);
  for (int i = 0; i < 8; i++){
    float reach = 0.09*(float(i) + start + 0.1)/8.0;
    shade = max(shade, (depth - depthAt(uv + toLamp*reach*page))/reach - 1.1);
    float a = TAU*(float(i) + start)/8.0;
    vec2 aside = vec2(cos(a), sin(a))*0.035;
    closed += clamp((depth + dot(slope, aside) - depthAt(uv + aside*page))*9.0, 0.0, 1.0);
  }
  return vec2(1.0 - 0.8*clamp(shade, 0.0, 1.0), 1.0 - 0.75*closed/8.0);
}

/** Twinning: fine sheets that cross the grooves at a slant, in bands, as crystals grow them. */
float twins(vec2 place, vec2 downhill, float along){
  float slant = dot(place, vec2(0.5*downhill.x - 0.866*downhill.y, 0.866*downhill.x + 0.5*downhill.y));
  float band = smoothstep(0.1, 0.7, sin(along*23.0 + 3.0*sin(slant*7.0)));
  return band*(0.5 + 0.5*cos(slant*TAU*150.0/uView.z));
}

/** Solid terraces, engraved. `tone` is the broad light and dark banding, `open` is how much lamplight arrives. */
vec2 stone(Ground ground, vec2 place, float tone, float open){
  float steepness = length(ground.slope);
  vec2 downhill = ground.slope/max(steepness, 1e-4);
  float along = dot(place, vec2(-downhill.y, downhill.x));
  Groove groove = engraving(ground.depth, steepness, along);
  float twin = twins(place, downhill, along);

  vec3 toLamp = lamp(), halfway = normalize(toLamp + vec3(0.0, 0.0, 1.0));
  vec3 normal = normalize(vec3(ground.slope/(1.0 + steepness)*RELIEF - downhill*groove.slope*0.5, 1.0));
  float lit = max(dot(normal, toLamp), 0.0)*open;
  float glint = pow(max(dot(normal, halfway), 0.0), 40.0);
  float across = halfway.x*downhill.y - halfway.y*downhill.x;
  float sheen = pow(max(1.0 - across*across, 0.0), 14.0); // light caught along the grooves, as on a record

  float body = (0.12 + 0.75*tone)*(0.25 + 0.75*smoothstep(-0.7, 0.6, groove.height))*(0.12 + 1.15*lit)*(1.0 - 0.35*twin);
  float polish = (0.8*sheen*(0.35 + 0.65*groove.height*groove.height) + 0.5*glint)*open*(0.35 + 0.65*tone);
  return vec2(body + polish + 0.10*twin*(1.0 - tone), 0.9*groove.spark);
}

/** The liquid, between crossed polarisers. Its molecules lose their way at a few points, which glow. */
vec2 liquid(Ground ground, vec2 place, float tone, float open){
  vec2 tile = place/TILE, texel = 1.0/vec2(textureSize(uFingerprint, 0));
  vec2 lie = texture(uMolecules, tile).xy;
  float print = texture(uFingerprint, tile).r;
  vec2 printSlope = vec2(
    texture(uFingerprint, tile + vec2(texel.x, 0.0)).r - texture(uFingerprint, tile - vec2(texel.x, 0.0)).r,
    texture(uFingerprint, tile + vec2(0.0, texel.y)).r - texture(uFingerprint, tile - vec2(0.0, texel.y)).r);

  vec3 toLamp = lamp(), halfway = normalize(toLamp + vec3(0.0, 0.0, 1.0));
  vec3 normal = normalize(vec3(ground.slope*RELIEF - printSlope*0.75, 1.0));
  float lit = max(dot(normal, toLamp), 0.0)*open;
  float glint = pow(max(dot(normal, halfway), 0.0), 60.0)*open;

  float through = brush(lie);
  float body = through*(0.04 + 0.22*tone + 0.42*smoothstep(-0.3, 0.9, print))*(0.25 + 1.1*lit);
  float defect = smoothstep(0.42, 0.08, length(lie));
  return vec2(body + 0.5*glint*(0.15 + through), 1.3*defect);
}

void main(){
  vec2 uv = vUv + uJitter, place = placeAt(uv, uView);
  Ground ground = groundAt(uv);
  vec2 open = shelter(uv, ground.depth, ground.slope);
  float tone = 0.5 + 0.5*cos(TAU*(uTone.x + ground.depth*uTone.y));

  float wet = smoothstep(0.75, 0.30, length(ground.slope));
  vec2 glow = mix(stone(ground, place, tone, open.x), liquid(ground, place, tone, open.x), wet);
  float light = glow.x*open.y;

  float pulse = pow(0.5 + 0.5*sin(place.x*9.0 + place.y*7.0 - uTime*0.9), 3.0);
  float heat = glow.y + ground.fault*(0.26 + 0.49*pulse);
  fragColor = vec4(squeeze(vec2(light + heat*0.4, heat)), 0.0, 1.0);
}

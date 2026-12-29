// One step of flight, for every firefly. The first half is the original's formula, number for number.
layout(location = 0) out vec4 oPlace;   // xyz, w = size
layout(location = 1) out vec4 oPace;    // xyz, in units a step
layout(location = 2) out vec4 oMood;    // x = the lantern's clock, y = alarm
uniform sampler2D uPlaces;
uniform sampler2D uPaces;
uniform sampler2D uMoods;
uniform sampler2D uGlow;
uniform float uSwirl;

const float TOP_PACE = 0.25;
const float FLASH_STEPS = 230.0;     // between one flash and the next, for a firefly on its own

void main(){
  ivec2 at = ivec2(gl_FragCoord.xy);
  uint who = uint(whoAt(gl_FragCoord.xy));
  vec4 place = texelFetch(uPlaces, at, 0);
  vec3 p = place.xyz, pace = texelFetch(uPaces, at, 0).xyz;
  vec2 mood = texelFetch(uMoods, at, 0).xy;
  float size = place.w;

  pace += size*0.75*noiseGradient(p*0.01, uSwirl)*0.0025;
  float far = length(p);
  pace -= size*smoothstep(150.0, 250.0, far)*p/max(far, 0.001);

  // Flight from a click, just as its ring of alarm passes.
  float startled = 0.0;
  for (int i = 0; i < ALARMS; i++){
    if (uAlarms[i].w < 0.0) continue;
    vec3 away = p - uAlarms[i].xyz;
    float off = length(away), ring = uAlarms[i].w*ALARM_PACE;
    float hit = fall(0.0, 9.0, abs(off - ring))*exp(-off/110.0);
    startled = max(startled, hit);
    pace += away/max(off, 0.001)*hit*0.35;
  }
  float alarm = max(mood.y*0.975, startled);
  float top = TOP_PACE*(1.0 + 5.0*alarm);
  pace = clamp(pace, -top, top);

  // A flash nearby hurries the clock along, so neighbours fall into step. One that has just
  // fired does not see it, or a flash would go round and round.
  float clock = mood.x;
  float seen = readGrid(uGlow, p).r;
  float rate = (0.75 + 0.5*hash(who*3u + 1u))/FLASH_STEPS;
  clock += rate*(1.0 + 7.0*smoothstep(0.35, 0.6, clock)*seen/(seen + 1.2));
  if (startled > 0.25 && clock > 0.12) clock = 1.0;
  if (clock >= 1.0) clock = 0.0;

  oPlace = vec4(p + pace, size);
  oPace = vec4(pace, 0.0);
  oMood = vec4(clock, alarm, 0.0, 0.0);
}

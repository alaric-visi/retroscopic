// Graduations, and the word's 16 values joined into one closed shape.
in vec2 vAt;
flat in vec4 vReach[4];
flat in vec3 vWord;
flat in int vIndex;
out vec4 fragColor;

float reachOf(int dimension){
  int i = dimension % DIMENSIONS;
  return vReach[i/4][i % 4];
}

void main(){
  float away = length(vAt), angle = atan(vAt.y, vAt.x);
  float unit = fwidth(away);
  if (away > vWord.y - 4.0) discard;
  float inside = smoothstep(vWord.y - 8.0, vWord.y - 9.0, away);

  // Circles every tenth of a value, and a ruler of 128 ticks just inside the rim.
  float light = 0.10*rule(away/7.0, 1.0)*inside + 0.16*rule(away/35.0, 1.4)*inside;
  float turn = angle/TAU, arc = unit/max(away, 1.0)/TAU; // one pixel, as a share of a turn
  float tick = turn*128.0, near = abs(fract(tick + 0.5) - 0.5)/(arc*128.0);
  bool long8 = mod(floor(tick + 0.5), 8.0) == 0.0;
  float band = step(vWord.y - (long8 ? 24.0 : 15.0), away)*inside;
  light += 0.40*smoothstep(1.2, 0.3, near)*band;

  // The original's 16 faint spokes stay still while the values turn over them.
  float fixedSpoke = abs(fract(turn*16.0 + 0.5) - 0.5)/(arc*16.0);
  light += 0.13*smoothstep(1.1, 0.3, fixedSpoke)*inside*step(24.0, away);

  float dimension = mod((vWord.x - angle)/TAU*float(DIMENSIONS) + float(DIMENSIONS), float(DIMENSIONS));
  int first = int(dimension);
  float outline = mix(reachOf(first), reachOf(first + 1), smoothstep(0.0, 1.0, fract(dimension)));
  float within = away/outline;
  float membrane = step(within, 1.0);
  light += (0.05 + 0.20*within*within*within)*membrane;
  light += 0.55*smoothstep(1.9, 0.6, abs(away - outline)/unit);
  light += 0.22*membrane*smoothstep(1.2, 0.3, abs(fract(within*4.0 + 0.5) - 0.5)/max(unit/outline*4.0, 1e-4));

  // A radar beam that goes round with a fading tail.
  float beam = fract(turn + uTime*0.16);
  light *= 0.75 + 0.9*exp(-(1.0 - beam)*7.0);
  light = 0.012 + light*(0.55 + 0.45*vWord.z) + 0.5*shock(uWordPlace[vIndex].xy);
  fragColor = vec4(light, light*0.10, 0.0, 1.0);
}

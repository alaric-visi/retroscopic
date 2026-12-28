// Run once: how strong each wave is, and where in its cycle it starts.
layout(location = 0) out vec4 table0;
layout(location = 1) out vec4 table1;
layout(location = 2) out vec4 table2;

const float LONGEST = 11.0;       // the wind raises little beyond this; the swell formula covers longer waves
const float STRENGTH = 0.0085;
const float FIRST_WAVE = 6.0;     // each table starts here, where the one before it stops
const float LAST_WAVE = 64.0;

vec2 gaussian(vec2 seed){
  float size = sqrt(-2.0*log(max(hash(seed), 1e-5))), turn = TAU*hash(seed + 71.7);
  return size*vec2(cos(turn), sin(turn));
}

float strength(vec2 k, int table){
  float n = length(k);
  float perWave = TAU/PATCH[table];
  float from = table == 0 ? 0.5*perWave : FIRST_WAVE*perWave;
  float to = table == TABLES - 1 ? LAST_WAVE*perWave : FIRST_WAVE*TAU/PATCH[table + 1];
  if (n < from || n >= to) return 0.0;
  float along = dot(k/n, WIND);
  float spread = mix(0.12, 1.0, along*along)*(along < 0.0 ? 0.35 : 1.0); // some waves run back against the wind
  float peak = TAU/LONGEST;
  return sqrt(STRENGTH*spread*exp(-peak*peak/(n*n))/(n*n*n*n)*0.25)*perWave;
}

vec4 wave(int table){
  ivec2 at = ivec2(gl_FragCoord.xy), opposite = (TABLE_SIZE - at) % TABLE_SIZE;
  vec2 k = waveNumber(at, table);
  float seed = float(table)*311.0 + 17.0;
  vec2 mine = gaussian(vec2(at) + seed)*strength(k, table);
  vec2 other = gaussian(vec2(opposite) + seed)*strength(-k, table);
  return vec4(mine, other.x, -other.y);
}

void main(){
  table0 = wave(0);
  table1 = wave(1);
  table2 = wave(2);
}

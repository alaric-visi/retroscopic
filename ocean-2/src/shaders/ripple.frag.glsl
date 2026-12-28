// Slopes and foam, from how the water has moved.
uniform sampler2DArray uMovement;
uniform sampler2DArray uBefore;
uniform float uStep;
layout(location = 0) out vec4 table0;
layout(location = 1) out vec4 table1;
layout(location = 2) out vec4 table2;

const float FOAM_LIFE = 1.6;                    // seconds for foam to thin to a third
const float BREAKS_AT[TABLES] = float[](0.81, 0.58, 0.0); // how far water must be squeezed before it breaks

vec3 moved(ivec2 at, int table){ return texelFetch(uMovement, ivec3((at + TABLE_SIZE) % TABLE_SIZE, table), 0).grb; }

vec4 ripple(int table){
  ivec2 at = ivec2(gl_FragCoord.xy);
  vec3 acrossX = moved(at + ivec2(1, 0), table) - moved(at - ivec2(1, 0), table);
  vec3 acrossZ = moved(at + ivec2(0, 1), table) - moved(at - ivec2(0, 1), table);
  float gap = 2.0*PATCH[table]/float(TABLE_SIZE);
  vec2 stretch = max(1.0 + vec2(acrossX.x, acrossZ.z)/gap, 0.25);
  vec2 slope = vec2(acrossX.y, acrossZ.y)/gap/stretch;
  float room = stretch.x*stretch.y - acrossX.z*acrossZ.x/(gap*gap);   // below 1 where water is squeezed together
  float fresh = smoothstep(BREAKS_AT[table], BREAKS_AT[table] - 0.35, room);
  float old = texelFetch(uBefore, ivec3(at, table), 0).b*exp(-uStep/FOAM_LIFE);
  return vec4(slope, max(fresh, old), dot(slope, slope));
}

void main(){
  table0 = ripple(0);
  table1 = ripple(1);
  table2 = ripple(2);
}

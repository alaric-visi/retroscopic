// A fan of ribbons spread over the sea ahead: fine near the eye, wider further off, so that every
// triangle ends up a few pixels across. Nothing is stored; each point is worked out from its number.
uniform sampler2DArray uMovement;
uniform float uRows;
uniform float uColumns;
out vec2 vPatch;     // where this water lies when the sea is still, which is where its ripples are looked up
out vec3 vSeen;      // where it is now, from the eye
out vec2 vSwell;     // slope of the long waves

const float FIRST = 1.1, LAST = 3000.0; // nearest and furthest ribbon

const mat2 TURN = mat2(1.6, 1.2, -1.2, 1.6);

// ---- the original sea formula: its two longest waves. The tables take over from there. ----
float octave(vec2 p){
  p += noise(p);
  vec2 peaks = 1.0 - abs(sin(p));
  peaks = mix(peaks, abs(cos(p)), peaks);
  return 1.0 - pow(peaks.x*peaks.y, 0.65);
}
float swell(vec2 p){
  p.x *= 0.75;
  float first = octave((p + uTime)*0.16) + octave((p - uTime)*0.16);
  p = p*TURN;
  float second = octave((p + uTime)*0.304) + octave((p - uTime)*0.304);
  return first*0.6 + second*0.132;
}

void main(){
  float row = (float(gl_InstanceID) + float(gl_VertexID & 1))/uRows;
  float column = float(gl_VertexID >> 1)/uColumns*2.0 - 1.0;
  float away = FIRST*pow(LAST/FIRST, row);
  float reach = atan(uAspect/uFocal*1.25) + 0.08;
  vec2 ahead = normalize(uForward.xz), side = vec2(-ahead.y, ahead.x);
  float turn = column*reach;
  vec2 fromEye = (ahead*cos(turn) + side*sin(turn))*away;
  vec2 place = uEye.xz + fromEye;

  // Waves fade out where the ribbons get too wide to follow them. Their slopes still show in the shading.
  float gap = max(0.03, away*0.012);
  float height = swell(place);
  vSwell = vec2(swell(place + vec2(gap, 0.0)), swell(place + vec2(0.0, gap))) - height;
  float calm = 1.0 - smoothstep(250.0, 1200.0, away);
  vSwell *= calm/gap;
  vec3 moved = texture(uMovement, vec3(place/PATCH[0], 0)).grb*(1.0 - smoothstep(50.0, 220.0, away))
             + texture(uMovement, vec3(place/PATCH[1], 1)).grb*(1.0 - smoothstep(6.0, 28.0, away));

  vPatch = place;
  vSeen = vec3(fromEye.x, height*calm - uEye.y, fromEye.y) + moved;
  gl_Position = project(vSeen);
}

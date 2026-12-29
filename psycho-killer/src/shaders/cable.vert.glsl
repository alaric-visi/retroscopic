// A core wire with strands wound round it, bowed towards the eye, carrying packets of light.
layout(location = 0) in vec3 aStrand;    // along, angle around the strand, which strand (0 is the core)

const float WIND_LENGTH = 44.0;          // units for one full turn of a strand
const float PACKET_LENGTH = 34.0;

void main(){
  vec3 from = uLinkFrom[gl_InstanceID].xyz, to = uLinkTo[gl_InstanceID].xyz;
  float strength = uLinkFrom[gl_InstanceID].w, along = aStrand.x;
  float reach = max(length(to - from), 1.0);
  mat3 frame = frameAlong((to - from)/reach);
  float bow = sin(along*TAU*0.5);
  vec3 centre = mix(from, to, along) + vec3(0.0, sin(along*TAU + uTime)*0.02*reach, uLinkTo[gl_InstanceID].w)*bow;

  float girth = 3.6*strength*smoothstep(0.0, 0.05, strength);
  bool wound = aStrand.z > 0.5;
  if (wound){
    vec2 wind = direction((along*reach/WIND_LENGTH + aStrand.z*0.25 - uTime*0.15)*TAU);
    centre += (frame[0]*wind.x + frame[1]*wind.y)*(girth*1.7 + 2.5*strength*(1.0 - bow));
  }
  vec2 facing = direction(aStrand.y);
  vNormal = frame[0]*facing.x + frame[1]*facing.y;
  vPosition = centre + vNormal*girth*(wound ? 0.42 : 0.8);
  vRibs = vec2(0.0);
  float packet = fract(along*reach/PACKET_LENGTH - uTime*1.3 + (wound ? aStrand.z*0.25 : 0.0));
  float glow = smoothstep(0.55, 0.75, packet)*smoothstep(1.0, 0.8, packet);
  vLight = vec2(1.0, (wound ? 0.35 : 1.3)*glow + 0.08);
  gl_Position = uViewProj*vec4(vPosition, 1.0);
}

// The face of each dial, behind the spokes.
out vec2 vAt;              // on the face, in the word's own units
flat out vec4 vReach[4];   // length of each of the 16 spokes
flat out int vIndex;
flat out vec3 vWord;       // angle of the first spoke, radius of the rim, brightness

const float HALF = 170.0;

void main(){
  int word = gl_InstanceID;
  vIndex = word;
  float size = uWordPlace[word].w;
  mat3 frame = wordFrame(word);
  for (int i = 0; i < DIMENSIONS; i++){
    vec2 tip = ((uNode[word*DIMENSIONS + i].xyz - uWordPlace[word].xyz)*frame).xy;
    if (i == 0) vWord = vec3(atan(tip.y, tip.x), uWordRight[word].w, uWordUp[word].w);
    vReach[i/4][i % 4] = length(tip)/size;
  }
  vAt = (vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1))*2.0 - 1.0)*HALF;
  gl_Position = uViewProj*vec4(uWordPlace[word].xyz + frame*vec3(vAt, -12.0)*size, 1.0);
}

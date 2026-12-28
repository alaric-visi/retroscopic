// Finds the shard being drawn, and hands its lamps on to lighting.glsl.
uniform sampler2D uLamps;          // drawn by lamps.frag.glsl
in float aShard;

ivec2 shardCell(){ int i = int(aShard); return ivec2(i % 200, i/200); }   // 200 = SHARDS_PER_ROW in shards.ts

vec3 faceNormal(Shard s){ return normalize(cross(s.corner[1] - s.corner[0], s.corner[2] - s.corner[0])); }

flat out vec3 vLampA, vLampB, vLampC, vNeighbour;
flat out vec4 vLampLight;          // brightness of the three lamps, then of the neighbour
flat out vec2 vUnitSeed;
out vec3 vPos;

void passLights(Shard s){
  vLampA = s.corner[0]; vLampB = s.corner[1]; vLampC = s.corner[2]; vNeighbour = s.neighbour;
  vLampLight = texelFetch(uLamps, shardCell(), 0) * BRIGHTEST_LAMP;
  vUnitSeed = vec2(s.unit, s.seed);
}

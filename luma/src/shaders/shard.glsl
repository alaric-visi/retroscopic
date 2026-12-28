// One shard, as packed by packShards in shards.ts.
uniform highp sampler2D uShards;

struct Shard { vec3 corner[3]; vec3 centre; vec3 neighbour; float unit; float seed; };

Shard shardAt(ivec2 cell){
  ivec2 at = ivec2(cell.x*5, cell.y);
  vec4 a = texelFetch(uShards, at, 0);
  vec4 b = texelFetch(uShards, at + ivec2(1, 0), 0);
  vec4 c = texelFetch(uShards, at + ivec2(2, 0), 0);
  return Shard(vec3[3](a.xyz, b.xyz, c.xyz), texelFetch(uShards, at + ivec2(3, 0), 0).xyz,
               texelFetch(uShards, at + ivec2(4, 0), 0).xyz, b.w, a.w);
}

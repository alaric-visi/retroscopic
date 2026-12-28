// One pixel per shard: how bright its three lamps and its neighbour are. Working this out here,
// once, saves doing it again at every one of the shard's few hundred points.
out vec4 fragColor;
void main(){
  Shard s = shardAt(ivec2(gl_FragCoord.xy));
  fragColor = vec4(lampLight(s.corner[0]), lampLight(s.corner[1]), lampLight(s.corner[2]), lampLight(s.neighbour)) / BRIGHTEST_LAMP;
}

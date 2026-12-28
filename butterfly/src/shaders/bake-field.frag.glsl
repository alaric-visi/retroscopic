// Distances from every point of a wing to its outline, amber field, highlight and nearest vein.
// The first three are positive inside the shape.
in vec2 vUv;
out vec4 fragColor;
uniform highp sampler2D uPaths;   // one curve per row
uniform vec4 uBounds;

vec2 pathPoint(int i, int row){ return texelFetch(uPaths, ivec2(i, row), 0).xy; }

float squaredDistance(vec2 fromStart, vec2 edge){
  vec2 d = fromStart - edge*clamp(dot(fromStart, edge) / max(dot(edge, edge), 1e-9), 0.0, 1.0);
  return dot(d, d);
}

float insideDistance(vec2 p, int row){
  int count = textureSize(uPaths, 0).x;
  float nearest = 1e9, side = -1.0;
  vec2 a = pathPoint(count - 1, row);
  for (int i = 0; i < count; i++){
    vec2 b = pathPoint(i, row), edge = b - a, w = p - a;
    nearest = min(nearest, squaredDistance(w, edge));
    bvec3 crossing = bvec3(p.y >= a.y, p.y < b.y, edge.x*w.y > edge.y*w.x);
    if (all(crossing) || all(not(crossing))) side = -side;
    a = b;
  }
  return side*sqrt(nearest);
}

float veinDistance(vec2 p){
  ivec2 size = textureSize(uPaths, 0);
  float nearest = 1e9;
  for (int row = 3; row < size.y; row++){
    vec2 a = pathPoint(0, row);
    for (int i = 1; i < size.x; i++){
      vec2 b = pathPoint(i, row);
      nearest = min(nearest, squaredDistance(p - a, b - a));
      a = b;
    }
  }
  return sqrt(nearest);
}

void main(){
  vec2 p = uBounds.xy + vUv*uBounds.zw;
  fragColor = vec4(insideDistance(p, 0), insideDistance(p, 1), insideDistance(p, 2), veinDistance(p));
}

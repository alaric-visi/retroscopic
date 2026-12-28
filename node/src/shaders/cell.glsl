uniform highp sampler2D uCells;    // three rows, written by network.ts

struct Cell { vec3 centre; float reach; vec4 turn; float charge; float seed; };

Cell cellAt(float index){
  int i = int(index + 0.5);
  vec4 place = texelFetch(uCells, ivec2(i, 0), 0);
  vec4 state = texelFetch(uCells, ivec2(i, 2), 0);
  return Cell(place.xyz, place.w, texelFetch(uCells, ivec2(i, 1), 0), state.x, state.y);
}

vec3 turned(vec3 v, vec4 q){ return v + 2.0*cross(q.xyz, cross(q.xyz, v) + q.w*v); }

// As a cell fires, light runs out along its branches from the body (0) to the tips (1).
float firing(float along, float charge){ return bump(along - (1.0 - charge)*1.25, 0.16)*smoothstep(0.0, 0.25, charge); }

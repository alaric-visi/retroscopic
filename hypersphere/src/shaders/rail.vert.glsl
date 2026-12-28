// A jointed rail bent round a whole ring. Each copy is one of the long strips that make up its surface.
layout(location = 0) in vec3 aRing; // torus, ring, thickness
out vec3 vPosition;
out vec3 vOutward;
out vec3 vAlong;
out vec2 vPlace;       // sections along the rail, and turns around it
flat out float vSlope; // how steeply this piece flares
flat out float vKind;

// One section: how far along, how thick, and what the piece ending here is made of.
const float CONDUIT = 0.0, COLLAR = 1.0, LAMP = 2.0;
const vec3 PROFILE[int(RAIL_POINTS)] = vec3[](
  vec3(0.000, 0.50, CONDUIT), vec3(0.110, 0.50, CONDUIT), vec3(0.220, 0.50, CONDUIT), vec3(0.330, 0.50, CONDUIT),
  vec3(0.430, 0.50, CONDUIT), vec3(0.440, 1.00, COLLAR), vec3(0.490, 1.00, COLLAR), vec3(0.493, 0.76, COLLAR),
  vec3(0.527, 0.76, LAMP), vec3(0.530, 1.00, COLLAR), vec3(0.580, 1.00, COLLAR), vec3(0.590, 0.50, COLLAR),
  vec3(0.690, 0.50, CONDUIT), vec3(0.790, 0.50, CONDUIT), vec3(0.890, 0.50, CONDUIT), vec3(1.000, 0.50, CONDUIT)
);

void main(){
  int pieces = int(RAIL_POINTS) - 1;
  int index = gl_VertexID >> 1;
  int item = index % pieces;
  vec3 profile = PROFILE[item];
  vec3 end = item == 0 ? PROFILE[pieces] : profile;
  vec3 start = PROFILE[item == 0 ? pieces - 1 : item - 1];

  float section = TAU/RAIL_PERIODS;
  float sections = float(index/pieces) + profile.x;
  float turn = sections*section;
  float side = float((gl_InstanceID % int(RAIL_SIDES)) + (gl_VertexID & 1))/RAIL_SIDES;

  vec4 q = uTurn[0]*onRing(aRing.x, aRing.y, turn);
  vec4 onward = uTurn[0]*onRing(aRing.x, aRing.y, turn + TAU*0.25);  // a quarter turn on is the way it is heading
  vec4 off = uTurn[0]*onRing(aRing.x + TAU*0.25, aRing.y, turn);     // straight up from the torus
  vec3 along = flattenStep(q, onward);
  float speed = length(along);
  along /= speed;
  vec3 up = flattenStep(q, off);
  up = normalize(up - along*dot(up, along));
  vec3 outward = up*cos(side*TAU) + cross(along, up)*sin(side*TAU);

  vec3 middle = flatten4(q);
  float away = distanceTo(middle);
  float thickness = max(aRing.z*nearness(q)*away/(away + 0.5), 0.6*away/uFocal); // slimmer beside the eye, never lost far off
  vPosition = middle + outward*thickness*profile.y;
  vOutward = outward;
  vAlong = along;
  vPlace = vec2(sections, side);
  vSlope = (end.y - start.y)*thickness/((end.x - start.x)*section*speed);
  vKind = end.z;
  gl_Position = toScreen(vPosition);
}

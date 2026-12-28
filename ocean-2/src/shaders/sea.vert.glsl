// Ribbons across the view, each a little further off than the last, so that triangles are a few pixels
// wide wherever the camera is. Nothing is stored; each point is worked out from its number.
uniform sampler2DArray uMovement;
uniform sampler2D uHeavens;
uniform float uRows;
uniform float uColumns;
out vec2 vPatch;     // where this water lies when the sea is still, which is where its ripples are looked up
out vec2 vBent;      // the same for the long waves
out vec3 vSeen;      // where it is now, from the eye
out float vHeight;
flat out float vSunlit; // how much of the sun the clouds let through

const float FURTHEST = 20000.0;
const float CREST = 5.0;       // no wave stands higher

void main(){
  float row = (float(gl_InstanceID) + float(gl_VertexID & 1))/uRows;
  float column = float(gl_VertexID >> 1)/uColumns*2.0 - 1.0;

  // Depths at which the sea meets the bottom and the top of the picture.
  float down = -uForward.y, level = length(uForward.xz);
  float nearest = max(uEye.y - CREST, 1.0)/(down + level/uFocal);
  float topDown = down - level/uFocal;   // zero or less when the horizon is in view
  float furthest = min(FURTHEST, (uEye.y + CREST)/max(topDown, 1e-4));
  float ratio = furthest/nearest;
  float depth = nearest*pow(ratio, row);

  vec2 ahead = uForward.xz/level, side = uRight.xz;
  float halfWidth = depth*uAspect/uFocal*1.06 + CREST;
  vec2 fromEye = ahead*(depth - uEye.y*down)/level + side*column*halfWidth;
  vec2 along = ahead*depth*log(ratio)/uRows/level, across = side*halfWidth*2.0/uColumns;
  vec2 place = uEye.xz + fromEye;

  float gap = length(along);
  vBent = bend(place);
  vec3 moved = texture(uMovement, vec3(place/PATCH[0], 0)).grb*(1.0 - smoothstep(3.0, 14.0, gap))
             + texture(uMovement, vec3(place/PATCH[1], 1)).grb*(1.0 - smoothstep(0.25, 1.0, gap));
  moved.y += swellAt(vBent, across, along).height;

  vPatch = place;
  vHeight = moved.y;
  vSeen = vec3(fromEye.x, -uEye.y, fromEye.y) + moved;
  vSunlit = 0.35 + 0.65*smoothstep(0.05, 0.6, textureLod(uHeavens, heavensAt(SUNLIGHT), 5.0).g);
  gl_Position = project(vSeen);
}

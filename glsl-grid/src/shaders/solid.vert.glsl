// Places one copy of a part. See meshes.ts for how the corners are stored.
layout(location = 0) in vec3 aFixed;
layout(location = 1) in vec3 aScaled;
layout(location = 2) in vec3 aNormal;
layout(location = 3) in vec2 aKind;     // what it is made of, and how open it is
layout(location = 4) in vec4 aInstance; // where its middle is, then the axis it runs along or BALL_COPY
out vec3 vWorld;
out vec3 vNormal;
flat out float vPart;
out float vOpen;

const float NEAR = 0.3; // the lens cuts pillars open here as it passes through them

vec3 along(vec3 v, float axis){ return axis < 0.5 ? v : axis < 1.5 ? v.zxy : v.yzx; }
vec2 turned(vec2 v, float angle){ return mat2(cos(angle), sin(angle), -sin(angle), cos(angle))*v; }

/** The gyroscope rings tumble, each ball's at its own moment. */
vec3 tumbled(vec3 v){
  float angle = uTime*0.45 + hash(aInstance.xyz + 7.3)*TAU;
  if (aKind.x == OUTER_RING) v.xy = turned(v.xy, angle);
  if (aKind.x == INNER_RING) v.yz = turned(v.yz, -1.7*angle);
  return v;
}

/** The radius that a part's scaled half is a multiple of. */
float size(){
  if (aKind.x == STAY) return stayWidth(distance(aInstance.xyz + aFixed, uEye));
  return aInstance.w == BALL_COPY ? uBall : uPillar;
}

void main(){
  vPart = aKind.x;
  vOpen = aKind.y;
  float axis = aInstance.w == BALL_COPY ? 0.0 : aInstance.w;
  vWorld = aInstance.xyz + along(tumbled(aFixed + aScaled*size()), axis);
  vNormal = along(tumbled(aNormal), axis);

  vec3 view = (vWorld - uEye)*uView;
  vec2 screen = view.xy/FIELD*vec2(uSceneSize.y/uSceneSize.x, 1.0);
  float depth = (view.z*(SIGHT + NEAR) - 2.0*SIGHT*NEAR)/(SIGHT - NEAR);
  gl_Position = vec4(screen - uJitter*2.0*view.z, depth, view.z);
}

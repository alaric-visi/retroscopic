// The unicorn's body, seen three ways: normally, from the sun (SHADOW), and mirrored in the sand (MIRROR).
in vec4 aBones;
in vec4 aWeights;
in vec2 aCoord;
in vec4 aFlow;
in vec4 aPaint;
uniform mat4 uBones[BONE_COUNT];
uniform mat4 uSunView;

out vec3 vRest;
out vec3 vAt;
out vec3 vNormal;
out vec3 vRestNormal;
out vec3 vFlow;
out vec3 vRestFlow;
out vec2 vCoord;
out vec4 vPaint;

void main(){
  vec4 weight = aWeights/dot(aWeights, vec4(1.0));     // stored roughly, so they do not quite add up to one
  mat4 bone = uBones[int(aBones.x)]*weight.x + uBones[int(aBones.y)]*weight.y
            + uBones[int(aBones.z)]*weight.z + uBones[int(aBones.w)]*weight.w;
  vec3 at = (bone * vec4(position, 1.0)).xyz;
  vRest = position;
  vAt = at;
  vRestNormal = normal;
  vRestFlow = aFlow.xyz;
  vNormal = mat3(bone)*normal;
  vFlow = mat3(bone)*aFlow.xyz;
  vCoord = aCoord;
  vPaint = vec4(floor(aPaint.x*255.0 + 0.5), aPaint.yzw);
#ifdef SHADOW
  gl_Position = uSunView * vec4(at, 1.0);
#else
  #ifdef MIRROR
    at.y = -at.y;
  #endif
  gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
#endif
}

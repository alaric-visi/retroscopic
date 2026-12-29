// Every solid shape. The locations match Mesh in mesh.ts.
layout(location = 0) in vec3 aPoint;
layout(location = 1) in vec4 aNormal;   // w = how open it is to the light around it
layout(location = 2) in vec3 aAxis;     // the way the part runs, or for a plate, the way it lifts
layout(location = 3) in int aPart;
layout(location = 4) in vec2 aPattern;  // along and across
uniform mat4 uPlace;
uniform float uSize;   // of a sphere, or of the light inside something; otherwise 0

out vec3 vPlace;
out vec3 vOwn;       // the point as modelled
out vec4 vNormal;
out vec3 vAxis;
out vec2 vPattern;
out vec4 vKnotLight;
flat out int vPart;
out float vLift;

// Plates lift in slow waves.
float lift(vec3 way){
  float wave = sin(dot(way, vec3(2.1, 3.3, 1.2)) - uTime*0.7) + 0.6*sin(dot(way, vec3(-3.9, 1.7, 2.8)) + uTime*0.43);
  return smoothstep(0.1, 1.5, wave);
}

void main(){
  vec3 own = aPoint;
  vLift = 0.0;
  if (uSize > 0.0 && aPart != CORE){
    vLift = lift(aAxis);
    own += aAxis*vLift*0.09*uSize;
  }
  vec4 place = uPlace*vec4(own, 1.0);
#ifdef SHADOW
  gl_Position = uToShadow*place;
#else
  vPlace = place.xyz;
  vOwn = aPoint;
  vNormal = vec4(mat3(uPlace)*aNormal.xyz, aNormal.w);
  vAxis = mat3(uPlace)*aAxis;
  vPattern = aPattern;
  vPart = aPart;
  vKnotLight = knotLight(place.xyz, vNormal.xyz);
  gl_Position = uToScreen*place;
#endif
}

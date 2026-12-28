// Trusses and hubs. All are instanced.
in float aFinish;
centroid out vec3 vWorld;    // centroid: slim rods would otherwise sparkle along their edges
centroid out vec3 vNormal;
out vec3 vPart;              // position on the part itself, in world units
out float vSpill;            // how much of the wire's light lands here
out float vRipple;
flat out int vFinish;
flat out float vSeed;
void main(){
  vec3 stretch = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
  vec4 placed = instanceMatrix * vec4(position, 1.0);
  vWorld = (modelMatrix * placed).xyz;
  vNormal = mat3(modelMatrix) * mat3(instanceMatrix) * (normal / (stretch*stretch));
  vPart = position * stretch;
  vSpill = clamp(-dot(position.xy, normal.xy) / max(dot(position.xy, position.xy), 1e-5) * 0.022, 0.0, 1.0);
  vRipple = ripple(placed.xyz);
  vFinish = int(aFinish + 0.5);
  vSeed = fract(float(gl_InstanceID)*0.61803 + 0.137);
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
}

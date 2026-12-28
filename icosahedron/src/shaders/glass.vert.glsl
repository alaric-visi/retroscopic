in vec3 aWeights;            // how near to each corner of the pane
out vec3 vWorld;
out vec3 vNormal;
out vec3 vWeights;
out float vRipple;
flat out float vSeed;
void main(){
  vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
  vNormal = mat3(modelMatrix) * normalize(position);
  vWeights = aWeights;
  vRipple = ripple(position);
  vSeed = hash11(float(gl_VertexID / 3));
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
}

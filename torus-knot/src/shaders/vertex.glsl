precision highp float;
varying vec3 vPos;
varying vec3 vNormal;
varying vec2 vUv;
varying float vDepth;
void main(){
  vPos    = (modelMatrix * vec4(position,1.0)).xyz;
  vNormal = normalize(normalMatrix * normal);
  vUv     = uv;
  vec4 mvPos = modelViewMatrix * vec4(position,1.0);
  vDepth  = -mvPos.z;
  gl_Position = projectionMatrix * mvPos;
}

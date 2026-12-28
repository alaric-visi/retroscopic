// A feather stretched to fill one blade. The shaft lies along z, barbs reach out along x.
in float aBarb;              // signed barb number, 0 for the shaft
in vec4 aPlace;              // centre, half-width
in vec2 aLook;               // brightness, random seed
uniform float uTime;
out vec3 vWorld;
out vec3 vNormal;
out vec4 vFeather;           // across, along, barb number, seed
flat out float vBrightness;
void main(){
  float seed = aLook.y, along = position.y;
  bool shaft = aBarb == 0.0;
  float ragged = hash21(vec2(aBarb*517.0, seed*91.0));
  float reach = shaft ? 0.075 : (ragged > 0.93 ? 0.70 : 1.0 - 0.10*ragged);       // a few barbs are broken
  float width = aPlace.w * sqrt(max(1.0 - along*along, 0.0));
  float out_ = position.x*reach;

  float sway = along*along*0.035*sin(uTime*0.8 + seed*TAU + along*2.0);
  float dish = -0.30*abs(out_)*width + (shaft ? 0.004 : 0.0);                     // barbs fall away from the shaft
  vec3 local = aPlace.xyz + vec3(out_*width, dish + sway, -along);
  vWorld = (modelMatrix * vec4(local, 1.0)).xyz;
  vNormal = mat3(modelMatrix) * normalize(vec3(0.45*sign(position.x)*abs(out_), 1.0, 0.0));
  vFeather = vec4(position.x, along, aBarb, seed);
  vBrightness = aLook.x;
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
}

in vec3 vAt;
in vec3 vNormal;
in vec2 vUv;
flat in int vPart;
flat in vec3 vSkin;
flat in vec4 vLight;
flat in vec4 vAir;
out vec4 fragColor;
uniform sampler2D uWing;     // r = veins, g = where there is any wing
void main(){
  vec2 wing = texture(uWing, vUv.yx).rg;
  vec3 look = wingLook(Look(vPart, vSkin, vLight, vAir), vAt, vNormal, vUv, wing.r)*wing.g;
  fragColor = vec4(look.xy, 0.0, look.z);
}

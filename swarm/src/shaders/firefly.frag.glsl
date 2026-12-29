in vec3 vAt;
in vec3 vNormal;
in vec2 vUv;
flat in int vPart;
flat in vec3 vSkin;
flat in vec4 vLight;
flat in vec4 vAir;
out vec4 fragColor;
void main(){
  fragColor = vec4(solidLook(Look(vPart, vSkin, vLight, vAir), vAt, vNormal, vUv), 0.0, 0.0);
}

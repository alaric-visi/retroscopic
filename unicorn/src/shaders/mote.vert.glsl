// A small flying thing: a flat square facing the camera, stretched along its path if it is a falling drop.
in vec4 aSpot;                // position, size
in vec4 aMotion;              // velocity, look
in vec2 aState;               // share of its life left, random number
out vec2 vUv;
flat out int vLook;
out float vStrength;
out float vSun;
void main(){
  vUv = position.xy;
  vLook = int(aMotion.w + 0.5);
  float life = aState.x, twinkle = 0.55 + 0.45*sin(uTime*14.0 + aState.y*50.0);
  vStrength = vLook == 0 ? min(1.0, life*2.5)*twinkle : vLook == 3 ? life*life*smoothstep(1.0, 0.85, life) : min(1.0, life*3.0);
  vec4 centre = viewMatrix*vec4(aSpot.xyz, 1.0);
  vec2 along = vec2(0.0, 1.0);
  float stretch = 1.0, size = aSpot.w;
  if (vLook == 1 || vLook == 2){
    vec2 path = (viewMatrix*vec4(aMotion.xyz, 0.0)).xy;
    float speed = length(path);
    if (speed > 0.01) along = path/speed;
    stretch = 1.0 + (vLook == 1 ? 0.55 : 0.2)*speed;
  }
  float pixel = -centre.z/(projectionMatrix[1][1]*uSceneSize.y)*1.1, drawn = max(size, pixel);
  if (size > 0.0) vStrength *= size/drawn; else drawn = 0.0;
  centre.xy += (vec2(along.y, -along.x)*position.x + along*position.y*stretch)*drawn;
  vSun = sunlight(aSpot.xyz, 0.002);
  gl_Position = projectionMatrix*centre;
}

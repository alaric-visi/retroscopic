// A gull circling over the sea, beating its wings in bursts and gliding between.
in vec3 aFinish;              // tone, how far out along the wing (right +, left -), how much light shines through
in vec4 aPlace;               // middle of its circle (x, z), size, start
in vec4 aLook;                // height, radius, brightness, speed
out vec3 vAt;
out vec3 vNormal;
out vec3 vLocal;
out vec2 vFinish;

void main(){
  float way = aPlace.w > 3.14159 ? 1.0 : -1.0, angle = aPlace.w + way*aLook.w*uTime;
  float flap = uTime*7.0 + aPlace.w*9.0, effort = smoothstep(-0.2, 0.5, sin(uTime*0.45 + aPlace.w*5.0));
  float beat = sin(flap)*effort;
  float out_ = abs(aFinish.y);
  vec3 at = position;
  // The outer half of the wing trails the inner half, as a real wing does.
  float lift = out_*(0.16 + 0.42*beat) - max(out_ - 0.45, 0.0)*(0.42 - 0.5*sin(flap - 1.0)*effort);
  at.y += lift*0.8 + 0.02*beat;
  at.x *= 1.0 - 0.18*lift*lift;
  float bank = way*0.32, cb = cos(bank), sb = sin(bank);
  at.xy = mat2(cb, sb, -sb, cb)*at.xy;
  vec3 forward = vec3(-sin(angle)*way, 0.0, cos(angle)*way), side = vec3(forward.z, 0.0, -forward.x);
  mat3 turn = mat3(side, vec3(0.0, 1.0, 0.0), forward);
  vAt = turn*at*aPlace.z + vec3(aPlace.x + cos(angle)*aLook.y, aLook.x + 0.8*sin(uTime*0.5 + aPlace.w), aPlace.y + sin(angle)*aLook.y);
  vNormal = turn*normal;
  vLocal = position*3.0;
  vFinish = vec2(aFinish.x*aLook.z, aFinish.z);
  gl_Position = projectionMatrix*viewMatrix*vec4(vAt, 1.0);
}

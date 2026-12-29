// Something on the shore, scrolling past. It shrinks away at the ends of the beach instead of popping.
in vec3 aFinish;              // tone, how far it bends in the wind, how much light shines through
in vec4 aPlace;               // distance out to sea, distance along the beach, size, turn
in vec4 aLook;                // how deep it sits, how flat it is, brightness, random number
out vec3 vAt;
out vec3 vNormal;
out vec3 vLocal;
out vec2 vFinish;

void main(){
  float z = mod(aPlace.y - uScroll + SPAN*0.5, SPAN) - SPAN*0.5, along = z + uScroll;
  float size = aPlace.z*smoothstep(SPAN*0.5, SPAN*0.5 - 12.0, abs(z)), c = cos(aPlace.w), s = sin(aPlace.w);
  mat3 turn = mat3(c, 0.0, s, 0.0, 1.0, 0.0, -s, 0.0, c);
  vec3 at = turn*(position*vec3(1.0, aLook.y, 1.0))*size;
  float gust = sin(uTime*1.7 + along*TAU*29.0/WORLD_LENGTH + aPlace.x*0.5) + 0.5*sin(uTime*4.1 + aLook.w*40.0 + position.y*2.0);
  at.xz += vec2(-0.45, 0.25)*aFinish.y*size*(1.0 + 0.5*gust);
  at.y -= aFinish.y*size*0.12*gust*gust;
  vAt = at + vec3(aPlace.x, duneHeight(aPlace.x, along) - aLook.x, z);
  vNormal = normalize(turn*(normal*vec3(1.0, 1.0/aLook.y, 1.0)));
  vLocal = position + aLook.w*7.0;
  vFinish = vec2(aFinish.x*aLook.z, aFinish.z);
  gl_Position = projectionMatrix*viewMatrix*vec4(vAt, 1.0);
}

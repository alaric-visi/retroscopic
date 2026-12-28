// One of the 96 triangular faces, subdivided so it bends with the struts around it.
layout(location = 0) in vec2 aCorner;
layout(location = 3) in uvec4 aLink;
out vec3 vWorld;
out vec3 vBary;
out float vFlash;
flat out float vSeed;

void main(){
  vBary = vec3(1.0 - aCorner.x - aCorner.y, aCorner);
  vec3 p = uVerts[aLink.x].xyz*vBary.x + uVerts[aLink.y].xyz*vBary.y + uVerts[aLink.z].xyz*vBary.z;
  vWorld = deform(p);
  vFlash = clickGlow(vWorld);
  vSeed = fract(float(aLink.w)*0.61803);
  gl_Position = uViewProj * vec4(vWorld, 1.0);
}

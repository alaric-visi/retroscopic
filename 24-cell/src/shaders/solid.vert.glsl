// Bends a detailed part around its link. See meshes.ts for the vertex layout.
layout(location = 0) in vec4 aPlace;    // t, axial, x, y
layout(location = 1) in vec3 aNormal;   // axial, x, y
layout(location = 2) in vec2 aSurface;  // material, angle 0..1
layout(location = 3) in uvec4 aLink;    // a, b, ref, instance

out vec3 vWorld;
out vec3 vNormal;
out vec3 vAxis;
out vec4 vCoord;                        // distance along in radii, angle 0..1, nearness in w, t
out float vFlash;
flat out ivec2 vPart;                   // material, instance

void main(){
  vec4 a = uVerts[aLink.x], b = uVerts[aLink.y];
  vec3 ref = uVerts[aLink.z].xyz - a.xyz;
  vec3 span = b.xyz - a.xyz;
  float len = max(length(span), 1e-4);
  vec3 dir = span / len;

  // End fittings shrink together on struts that 4D rotation has made very short.
  float fit = min(1.0, len / (uRadius * 20.0));
  float along = aPlace.x*len + aPlace.y*uRadius*fit;

  vec3 axis;
  vec3 centre = deformAlong(a.xyz + dir*along, dir, axis);
  vec3 side = ref - axis*dot(ref, axis);
  side = dot(side, side) > 1e-6 ? normalize(side) : normalize(cross(axis, vec3(0.31, 0.95, 0.07)));
  vec3 up = cross(axis, side);

  // Parts slim down as they pass the lens instead of filling the screen.
  float radius = uRadius * smoothstep(0.2, 1.8, length(centre - uEye.xyz));
  vWorld = centre + (side*aPlace.z + up*aPlace.w) * radius;
  vNormal = axis*aNormal.x + side*aNormal.y + up*aNormal.z;
  vAxis = axis;
  vFlash = clickGlow(centre);
  vCoord = vec4(along/uRadius, aSurface.y, mix(a.w, b.w, aPlace.x), aPlace.x);
  vPart = ivec2(int(aSurface.x + 0.5), int(aLink.w));
  gl_Position = uViewProj * vec4(vWorld, 1.0);
}

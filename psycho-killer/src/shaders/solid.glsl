// What every solid part's vertex shader hands to solid.frag.glsl.
out vec3 vPosition;
out vec3 vNormal;
out vec2 vRibs;        // counts engraved ribs in two directions; 0 for none
out vec2 vLight;       // brightness of the surface, own glow

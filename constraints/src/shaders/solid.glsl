// What every solid part's vertex shader hands to solid.frag.glsl.
out vec3 vPosition;
out vec3 vNormal;
out vec2 vSurface;     // x counts engraved ribs (0 for smooth), y = position across a blade
out vec2 vLight;       // surface brightness, own glow
out float vPulse;      // a pulse of light sits halfway between whole numbers; 0 for none

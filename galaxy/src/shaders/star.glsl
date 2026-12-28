// What the star shaders share: placing a point, and hiding it behind gas.
uniform sampler2D uGas;
out vec2 vLight;   // x: phosphor, y: heat
out float vSpikes; // 1 for the few stars bright enough to flare

void place(vec3 view, float pixels){
  vSpikes = 0.0;
  vec2 uv = project(view);
  gl_Position = view.z > 0.3 ? vec4(uv*2.0 - 1.0, 0.0, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
  gl_PointSize = max(pixels*shortEdge()/1100.0, 2.0);
}

float visibility(vec3 view){
  vec4 gas = textureLod(uGas, project(view), 0.0);
  return mix(1.0, gas.a, smoothstep(-1.0, 1.0, length(view) - gas.z));
}

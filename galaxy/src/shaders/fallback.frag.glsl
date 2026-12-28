#version 300 es
precision highp float;
out vec4 O;
uniform float time;
uniform vec2 resolution;
void main() {
    vec2 uv = gl_FragCoord.xy / resolution;
    float scan = sin(gl_FragCoord.y * 1.02) * 0.5 + 0.5;
    float g = (sin(uv.x * 8.0 - time) * 0.25 + 0.75) * mix(0.8, 1.0, scan);
    O = vec4(0.1 * g, g, 0.3 * g, 1.0);
}

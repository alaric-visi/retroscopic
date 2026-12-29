// Fills eight neighbouring layers of a block at once. The shader that uses this says what goes at each place.
in vec2 vUv;
uniform float uFirstLayer;
uniform float uLayers; // in the whole block
layout(location = 0) out vec4 layer0;
layout(location = 1) out vec4 layer1;
layout(location = 2) out vec4 layer2;
layout(location = 3) out vec4 layer3;
layout(location = 4) out vec4 layer4;
layout(location = 5) out vec4 layer5;
layout(location = 6) out vec4 layer6;
layout(location = 7) out vec4 layer7;

vec4 valueAt(vec3 place);

vec4 inLayer(float i){
  return valueAt(MIDDLE + (vec3(vUv.x, (uFirstLayer + i + 0.5)/uLayers, vUv.y)*2.0 - 1.0)*ROOM);
}
void main(){
  layer0 = inLayer(0.0); layer1 = inLayer(1.0); layer2 = inLayer(2.0); layer3 = inLayer(3.0);
  layer4 = inLayer(4.0); layer5 = inLayer(5.0); layer6 = inLayer(6.0); layer7 = inLayer(7.0);
}

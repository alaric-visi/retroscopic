// Shared by every shader, after the numbers in constants.ts. The order of this block must match writeFrameBlock in renderer.ts.
layout(std140) uniform Frame {
  mat3 uView;       // turns view directions into world directions
  mat3 uLastView;   // the same, one frame ago
  vec3 uEye;
  float uTime;      // seconds
  vec3 uLastEye;
  float uFrame;     // 0 to 255, repeating
  vec2 uSceneSize;  // pixels
  vec2 uJitter;     // where in its cell this frame samples, in uv units
  float uPillar;    // radii of the pillars and the balls
  float uBall;
  float uRimPower;
  float uHasHistory; // 0 on the first frame after a change of size
};

const float TAU = 6.2831853;
const float STAY_WIRE = 0.003;

/** Screen position (0 to 1) to a view ray, and back. */
vec3 viewRay(vec2 uv){ return vec3((uv*2.0 - 1.0)*vec2(uSceneSize.x/uSceneSize.y, 1.0)*FIELD, 1.0); }
vec2 project(vec3 view){ return view.xy/(view.z*FIELD)*vec2(uSceneSize.y/uSceneSize.x, 1.0)*0.5 + 0.5; }

/** How wide one scene pixel is at a distance of one. */
float pixelAngle(){ return 2.0*FIELD/uSceneSize.y; }

/** Light is carried between frames squeezed into 0 to 1, so that one very bright sample cannot flicker. */
vec2 squeeze(vec2 light){ return light/(1.0 + light); }
vec2 unsqueeze(vec2 light){ return light/max(1.0 - light, 0.02); }

/** Half the thickness to draw a stay with: never much less than a pixel. */
float stayWidth(float distance){ return max(STAY_WIRE, pixelAngle()*distance*0.6); }

float hash(vec3 p){
  p = fract(p*0.1031);
  p += dot(p, p.zyx + 31.32);
  return fract((p.x + p.y)*p.z);
}

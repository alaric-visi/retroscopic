import * as THREE from 'three';

/* ------------------------------------------------------------------ retroscope post pass */
export const RetroShader = {
  uniforms: { tDiffuse: { value: null }, tHeat: { value: null }, uTime: { value: 0 }, uMode: { value: 1 }, uRes: { value: new THREE.Vector2(1, 1) } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `
  uniform sampler2D tDiffuse; uniform sampler2D tHeat; uniform float uTime; uniform float uMode; uniform vec2 uRes; varying vec2 vUv;
  float h(vec2 p){ p = fract(p*vec2(443.897,441.423)); p += dot(p, p.yx+19.19); return fract((p.x+p.y)*p.x); }
  vec3 thermal(float t){
    vec3 c0=vec3(.02,.0,.08), c1=vec3(.22,.02,.5), c2=vec3(.78,.05,.45), c3=vec3(1.,.38,.05), c4=vec3(1.,.82,.15), c5=vec3(1.,1.,.88);
    t = clamp(t,0.,1.)*5.;
    if(t<1.) return mix(c0,c1,t); if(t<2.) return mix(c1,c2,t-1.); if(t<3.) return mix(c2,c3,t-2.); if(t<4.) return mix(c3,c4,t-3.); return mix(c4,c5,t-4.);
  }
  void main(){
    float asp = uRes.x/uRes.y;
    vec2 cc = vUv - .5; vec2 ca = cc*vec2(asp,1.);
    float r2 = dot(ca,ca);
    float k = uMode < .5 ? 0.015 : 0.07;
    vec2 uv = .5 + cc*(1. - k + k*r2*1.4);
    vec3 col;
    float n = h(floor(vUv*uRes/1.6) + floor(uTime*24.)*7.13);
    if(uMode < .5){
      float ab = 0.0012 + 0.003*r2;
      col = vec3(texture2D(tDiffuse, uv + cc*ab).r, texture2D(tDiffuse, uv).g, texture2D(tDiffuse, uv - cc*ab).b);
      col += (n-.5)*0.04;
      col *= 1. - 0.5*smoothstep(0.25, 1.05, sqrt(r2)*1.2);
      col = mix(col, col*vec3(1.04,1.,.95), .5);
    } else {
      vec3 c = texture2D(tDiffuse, uv).rgb;
      vec3 bl = (texture2D(tDiffuse, uv+vec2(1.5,0.)/uRes).rgb + texture2D(tDiffuse, uv-vec2(1.5,0.)/uRes).rgb + texture2D(tDiffuse, uv+vec2(0.,1.5)/uRes).rgb + texture2D(tDiffuse, uv-vec2(0.,1.5)/uRes).rgb)*.25;
      c = mix(c, bl, .45);
      float l = dot(c, vec3(.299,.587,.114));
      float scan = 0.9 + 0.1*sin(vUv.y*uRes.y*1.7 + uTime*6.);
      if(uMode < 1.5){
        float ir = 0.; for(int i=-1;i<=1;i++) for(int j=-1;j<=1;j++) ir += texture2D(tHeat, uv + vec2(float(i),float(j))*2./uRes).r;
        l = smoothstep(0.1, 1.0, l)*0.95 + ir/9.*0.22 + 0.02;
        l += (n-.5)*0.17;
        l *= scan * (0.95 + 0.05*sin(uTime*31.)) * (0.97 + 0.03*h(vec2(floor(uTime*9.),1.)));
        col = vec3(.10,1.,.36)*l + vec3(.7,1.,.8)*pow(max(l-.8,0.),1.6)*1.4;
      } else {
        float ht = 0.; for(int i=-2;i<=2;i++) for(int j=-2;j<=2;j++) ht += texture2D(tHeat, uv + vec2(float(i),float(j))*2.5/uRes).r;
        ht /= 25.;
        float t = pow(l, 0.9)*0.42 + ht*0.6 + texture2D(tHeat, uv).r*0.1 + (n-.5)*0.05;
        col = thermal(t) * (0.93 + 0.07*scan);
      }
      float rr = sqrt(r2) / (0.5*sqrt(asp*asp+1.));
      col *= smoothstep(1.02, 0.66, rr);
      col += vec3(0.,.05,.02)*(1.-smoothstep(0.,.8,rr))*(uMode<1.5?1.:0.);
    }
    if(uv.x<0.||uv.x>1.||uv.y<0.||uv.y>1.) col = vec3(0.);
    gl_FragColor = vec4(col, 1.);
  }`
};

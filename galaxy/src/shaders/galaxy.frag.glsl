#version 300 es
precision highp float;
out vec4 O;
uniform float time;
uniform vec2 resolution;
uniform vec2 move;
#define FC gl_FragCoord.xy
#define R resolution
#define T time
#define N normalize
#define S smoothstep
#define MN min(R.x,R.y)
#define rot(a) mat2(cos((a)-vec4(0,11,33,0)))
#define csqr(a) vec2(a.x*a.x-a.y*a.y,2.*a.x*a.y)
float rnd(vec3 p) {
    p=fract(p*vec3(12.9898,78.233,156.34));
    p+=dot(p,p+34.56);
    return fract(p.x*p.y*p.z);
}
float swirls(in vec3 p) {
    float d=.0;
    vec3 c=p;
    for(float i=min(.0,time); i<9.; i++) {
        p=.7*abs(p)/dot(p,p)-.7;
        p.yz=csqr(p.yz);
        p=p.zxy;
        d+=exp(-19.*abs(dot(p,c)));
    }
    return d;
}
vec3 march(in vec3 p, vec3 rd) {
    float d=.2, t=.0, c=.0, k=mix(.9,1.,rnd(rd)),
    maxd=length(p)-1.;
    vec3 col=vec3(0);
    for(float i=min(.0,time); i<120.; i++) {
        t+=d*exp(-2.*c)*k;
        c=swirls(p+rd*t);
        if (t<5e-2 || t>maxd) break;
        col+=vec3(c*c,c/1.05,c)*8e-3;
    }
    return col;
}
float rnd(vec2 p) {
    p=fract(p*vec2(12.9898,78.233));
    p+=dot(p,p+34.56);
    return fract(p.x*p.y);
}
vec3 sky(vec2 p, bool anim) {
    p.x-=.17-(anim?2e-4*T:.0);
    p*=500.;
    vec2 id=floor(p), gv=fract(p)-.5;
    float n=rnd(id), d=length(gv);
    if (n<.975) return vec3(0);
    return vec3(S(3e-2*n,1e-3*n,d*d));
}
void cam(inout vec3 p) {
    p.yz*=rot(move.y*6.3/MN-T*.05);
    p.xz*=rot(-move.x*6.3/MN+T*.025);
}
float grain(vec2 p, float t) {
    return fract(sin(dot(p, vec2(41.3, 289.1)) + t * 13.7) * 43758.5453);
}

void main() {
    vec2 uv=(FC-.5*R)/MN;

    vec3 col=vec3(0),
    p=vec3(0,0,-16),
    rd=N(vec3(uv,1)), rdd=rd;
    cam(p); cam(rd);
    col=march(p,rd);
    col=S(-.2,.9,col);
    vec2 sn=.5+vec2(atan(rdd.x,rdd.z),atan(length(rdd.xz),rdd.y))/6.28318;
    col=max(col,vec3(sky(sn,true)+sky(2.+sn*2.,true)));
    float t=min((time-.5)*.3,1.);
    col=mix(vec3(0),col,t);
    col=max(col,.08);

    float lum = dot(col, vec3(0.299, 0.587, 0.114));
    vec3 phosphor = vec3(0.12, 1.0, 0.35);
    vec3 amber = vec3(1.0, 0.55, 0.08);
    vec3 tinted = mix(lum * phosphor, lum * amber, S(0.55, 1.0, lum) * 0.35);
    col = mix(col, tinted, 0.88);

    col = floor(col * 14.0 + 0.5) / 14.0;

    float scan = sin(FC.y * 1.02) * 0.5 + 0.5;
    col *= mix(0.82, 1.0, scan);

    float sweep = smoothstep(0.0, 0.02, abs(fract(uv.y * 0.5 + T * 0.06) - 0.5));
    col += (1.0 - sweep) * 0.03 * phosphor;

    col += (grain(FC, T) - 0.5) * 0.035;

    col *= 0.94 + 0.06 * sin(T * 47.0);

    O=vec4(col,1);
}

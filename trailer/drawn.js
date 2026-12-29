// Drawn animals in the real evening. The site's picture is left exactly as it is: no treatment of sky, city or water.
// Where machines form an animal, its body is drawn in under them, in flat tones, hatching and a brush line, and the
// machines' own light lies on top. The gate says how far the drawing has spread from the amber drone.
export const DRAWN = { drawn: 1, grow: 4.4, keep: 0.8, fill: 1, lineW: 2.2, sun: [-0.5, 0.7, 0.5] };
export const drawnFS = (NOISE) => `#version 300 es
precision highp float; in vec2 vUv; out vec4 o; ${NOISE}
uniform sampler2D uMassC,uMassP,uRaw,uSite; uniform vec2 uRes; uniform vec4 uGate; uniform vec3 uSun; uniform float uOwn,uSeed,uKeep,uFill,uLineW; float u;
float hatch(vec2 p,float a,float s){ float c=cos(a),n=sin(a); vec2 q=mat2(c,-n,n,c)*p/(s*u); q.y+=(vn(vec2(q.x*.08,floor(q.y)*3.7+uSeed*11.))-.5)*.9; return abs(fract(q.y)-.5)*2.; }
void main(){
  u=uRes.y*.001; vec2 px=vUv*uRes; vec3 site=texture(uSite,vUv).rgb; o=vec4(site,1.);
  float ink=1.; if(uGate.z>-9e3){ float k=(uGate.z-length(px-uGate.xy)/u)/uGate.w; ink=smoothstep(-.08,.08,1.-k*1.3-hatch(px,-.85,6.)); }
  vec2 h=px+(vec2(fbm(px/(24.*u)+uSeed*3.7),fbm(px/(24.*u)+31.+uSeed*5.3))-.5)*3.5*u; vec4 M=texture(uMassC,h/uRes); float w=M.a, ed=max(fwidth(w),1e-4); vec2 gr=vec2(dFdx(w),dFdy(w)); if(w<uKeep*.05||ink<=0.) return;
  float in0=smoothstep(uKeep-ed,uKeep+ed,w), gl=length(gr), dist=(w-uKeep)/max(gl,1e-5)/u; vec2 e=vec2(8.*u,0.);
  vec4 A=texture(uMassP,(h+e.xy)/uRes),B=texture(uMassP,(h-e.xy)/uRes),C=texture(uMassP,(h+e.yx)/uRes),D=texture(uMassP,(h-e.yx)/uRes);
  vec3 n=normalize(cross(A.xyz/max(A.w,1e-6)-B.xyz/max(B.w,1e-6),C.xyz/max(C.w,1e-6)-D.xyz/max(D.w,1e-6))+vec3(0,0,1e-4)); if(n.z<0.) n=-n;
  vec3 own=M.rgb/max(w,1e-4); own/=max(own.r,max(own.g,own.b)); float warm=smoothstep(-.05,.22,own.r-own.b);
  // night, half light, lamplight: slate blue for the back, bone for the belly
  vec3 deep=mix(vec3(.030,.058,.150),vec3(.115,.120,.185),warm), mid=mix(vec3(.070,.155,.360),vec3(.390,.375,.400),warm), top=mix(vec3(.220,.400,.680),vec3(.800,.745,.640),warm);
  // or, for the figures of the opening, tones of the colour the machines have there
  vec3 hue=mix(own,vec3(dot(own,vec3(.33))),.12); deep=mix(deep,hue*.16+vec3(.012,.012,.05),uOwn); mid=mix(mid,hue*.46+vec3(.02,.01,.05),uOwn); top=mix(top,min(hue*.9+.04,1.),uOwn);
  float t=(dot(n,normalize(uSun))*.5+.5)*2.6-.55+warm*.25, hz=hatch(px,-.85,6.5); vec3 b=mix(deep,mid,smoothstep(-.1,.1,t-.2-hz*.55)); b=mix(b,top,smoothstep(-.1,.1,t-1.05-hz*.45));
  float side=clamp(dot(gr/max(gl,1e-6),-normalize(uSun.xy))*.5+.5,0.,1.); b=mix(b,mix(vec3(.62,.80,1.),vec3(1.,.94,.82),warm),smoothstep(.6,.85,side)*(1.-smoothstep(2.4,3.4,dist)));
  vec3 li=max(site-texture(uRaw,vUv).rgb,0.); vec3 body=1.-(1.-b)*(1.-li); vec3 col=mix(site,body,in0*ink*uFill);
  float lw=uLineW*mix(1.6,.45,side)*(.5+vn(px/(18.*u)+uSeed*2.)); col=mix(col,vec3(.010,.014,.040),(1.-smoothstep(lw-.5,lw+.5,abs(dist)))*step(1e-4,gl)*ink*uFill);
  o=vec4(clamp(col,0.,1.),1.); }`;

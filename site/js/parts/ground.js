// The launch field: wet concrete apron, joints, puddles, painted pads, the lamps' pools and their smeared reflections.
// const ground = await create(gl, {rows, cols}); ground.pads (Float32Array rgb + height per pad); ground.update(); ground.draw(frame, opts)
import { program, parallel, FULL_VS } from './gl.js';
import { AIR, hour } from './air.js';
import { createWet, AREA } from './wet.js';
import { kit, ENV, NUMBER, BRDF, HASH, FIELD_Y, PARK_H, LAMP_I, PITCH, FILL } from './kit.js';

const AGG = 0.62, MAC = 19.0;            // metres per tile
const SEED = 11;                         // moves every stone and puddle
const X0 = -90, X1 = 90, Z0 = 6, Z1 = 175;
const BN = 96, BX = -96, BZ = -8;        // broad light map: 96 x 96 texels of 2 m
// The eye opens up under a sheet of lamps: the field below machines that hang high answers this much more than the falloff says.
const LIFT = 3;
const LOW = 5;                           // lamps under this many metres light the field one by one, higher ones through the broad map alone
export const NO_PAD = 1000;              // height that means nobody is here

// Tiling textures, painted once on the GPU. Split into two small shaders (fbm base/macro + per-layer stones) so FXC links 4x faster on Firefox.
const N2_VEC = `
float n2(vec2 u,float m){
  vec2 p=u*m,i=floor(p),f=p-i; f=f*f*f*(f*(f*6.-15.)+10.);
  uvec2 q0=uvec2(ivec2(mod(i+.5,m))),q1=uvec2(ivec2(mod(i+1.5,m)));
  uvec4 b=uvec4(q0.x,q1.x,q0.x,q1.x)*0x9E3779B1u+uvec4(q0.y,q0.y,q1.y,q1.y)*0x6C62272Fu+(uint(m)*${SEED}u)*0x3D4D51CBu;
  b^=b>>15u; b*=0x7FB5D329u; b^=b>>13u; b*=0x4B1D8E67u; b^=b>>16u;
  vec4 c=vec4(b&0xFFFFFFu)*(1./16777216.);
  vec2 g=mix(c.xz,c.yw,f.x); return mix(g.x,g.y,f.y);
}
float fbm(vec2 u,float m,int n){ float a=.5,s=0.,t=0.; for(int i=0;i<n*uOne;i++){ s+=a*n2(u,m); t+=a; a*=.52; m*=2.; } return s/t; }`;

const MAC_FS = `#version 300 es
precision highp float; in vec2 vUv; uniform float uKind; uniform int uOne; out vec4 o;
${N2_VEC}
const vec3 K6[6]=vec3[6](vec3(0.,6.,3.),vec3(.5,6.,3.),vec3(0.,5.,6.),vec3(.31,9.,6.),vec3(.63,14.,5.),vec3(.17,64.,3.));
void main(){
  if(uKind<.5){
    float m=fbm(vUv,48.,5);
    float h=.40+.16*(m-.5)+.10*(fbm(vUv+.2,300.,2)-.5),t=.44+.30*(m-.5)+.18*(n2(vUv,420.)-.5);
    o=vec4(h,t,0.,1.);
  } else {
    float f0=0.,f1=0.,w=0.,d=0.,s=0.,t=0.;
    for(int k=0;k<6*uOne;k++){ float v=fbm(vUv+(k==2?.05*(vec2(f0,f1)-.5):vec2(K6[k].x)),K6[k].y,int(K6[k].z)); if(k==0) f0=v; else if(k==1) f1=v; else if(k==2) w=v; else if(k==3) d=v; else if(k==4) s=v; else t=v; }
    o=vec4(clamp((w-.5)*2.1+.5,0.,1.),clamp((d-.5)*1.9+.5,0.,1.),clamp((s-.5)*2.+.5,0.,1.),clamp((t-.5)*1.7+.5,0.,1.));
  }
}`;

const STONE_FS = `#version 300 es
precision highp float; precision highp sampler2D; in vec2 vUv; uniform sampler2D uPrev; uniform vec4 uK; uniform int uOne,uLayer; out vec4 o;
${HASH}
vec2 h2(vec2 p,float m){ return hash2(ivec2(mod(p+.5,m)),uint(m)*${SEED}u); }
${N2_VEC}
void main(){
  vec2 u=vUv+uK.x; float m=uK.y,dens=uK.z;
  vec2 p=u*m,i=floor(p),f=p-i; vec3 s=vec3(0);
  for(int y=-1;y<=uOne;y++)for(int x=-1;x<=uOne;x++){
    vec2 g=vec2(x,y),k=h2(i+g,m),q=h2(i+g+37.,m),e=h2(i+g+71.,m); if(q.x>dens) continue;
    vec2 d=g+k-f; float an=q.y*6.28; d=mat2(cos(an),-sin(an),sin(an),cos(an))*d; d.x*=1.+.7*e.x;
    d+=.10*(vec2(n2(u+k,m*3.),n2(u+q,m*3.))-.5); float r=mix(.24,.56,e.y),l=length(d)/r;
    float hh=(1.-smoothstep(.55,1.,l)); if(hh>s.x) s=vec3(hh,e.x*.6+q.y*.4,smoothstep(1.,.86,l));
  }
  vec4 pv=texelFetch(uPrev,ivec2(gl_FragCoord.xy),0); float h=pv.x,t=pv.y,az=pv.z;
  if(uLayer==0){ h=mix(h,h+.06,s.x*.7); t=mix(t,mix(.25,.75,s.y),s.z*.6); }
  else if(uLayer==1){ h=mix(h,.47,s.x*.8); t=mix(t,mix(.14,.84,s.y),s.z*.85); }
  else if(uLayer==2){ h=mix(h,.50,s.x*.85); t=mix(t,mix(.12,.92,s.y),s.z*.9); az=s.z; }
  else { float pit=s.x*(1.-az); h-=.20*pit; t*=1.-.5*pit; }
  o=vec4(h,t,az,1.);
}`;

// second step for the stones: height and tone in, slope (rg), height, tone out
const SLOPE_FS = `#version 300 es
precision highp float; precision highp sampler2D; uniform sampler2D uT; out vec4 o;
void main(){ ivec2 p=ivec2(gl_FragCoord.xy); vec2 a=texelFetch(uT,p,0).xy; float hx=texelFetch(uT,(p+ivec2(1,0))&1023,0).x,hy=texelFetch(uT,(p+ivec2(0,1))&1023,0).x; o=vec4(clamp((a.x-vec2(hx,hy))*3.2+.5,0.,1.),a); }`;

const VS = `#version 300 es
precision highp float; layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; uniform mat4 uVP; out vec3 vW; flat out vec3 vN;
void main(){ vW=aP; vN=aN; gl_Position=uVP*vec4(aP,1.); }`;

// The field after rain, shared by nothing else: the map of parts/wet.js, the mirror, and what is painted and built on the field.
const WET = `uniform sampler2D uMacro,uMap,uMirF,uRun; uniform vec4 uMirK; uniform vec2 uHero; // uMirK: 1 with a mirror, its top row, half the lens across and upright
const mat2 RM=mat2(.8,.6,-.6,.8);
float line(float d,float w,float f){ f=max(f,1e-5); return clamp((w-d)/f+.5,0.,1.)-clamp((-w-d)/f+.5,0.,1.); } // how much of the pixel a line of half width w covers; d = distance to its centre, f = pixel size across it
// lines round every 8 by 8 pads, the block's number, the name at the back. All between the pads
float marks(vec2 p,vec2 fw,vec2 gx,vec2 gy,vec4 grid){
  vec2 b=p-vec2(0.,grid.y-1.),l=abs(fract(b/16.+.5)-.5)*16.; float in0=step(abs(p.x),grid.z+.06)*step(-.06,b.y)*step(b.y,grid.w*2.+.06);
  float m=max(line(l.x,.055,fw.x),line(l.y,.055,fw.y))*in0; m=max(m,line(abs(abs(p.x)-grid.z),.055,fw.x)*in0);
  vec2 i=floor(b/16.),c=b-i*16.-vec2(2.,14.),s=vec2(1.06,.92),q=c/s+.5; if(in0>0.&&all(lessThan(abs(q-.5),vec2(.5)))) m=max(m,numberMask(vec2(.5+q.x*.5,q.y),i.y*8.+i.x+mod(ceil(grid.z/16.),8.)+1.,gx*vec2(.5,1.)/s,gy*vec2(.5,1.)/s));
  return m; }
// channel drains, 32 m apart, running to the water. x: iron, y: gap
vec2 drain(vec2 p,vec2 fw){ float d=abs(fract((p.x-uHero.x-11.)/32.+.5)-.5)*32.; if(d>.16+fw.x||p.y<9.||p.y>173.) return vec2(0.); float in0=clamp((.10-d)/fw.x+.5,0.,1.); float z=abs(fract(p.y/.062)-.5)*.062; float gap=clamp((.019-z)/fw.y+.5,0.,1.); gap=mix(gap,.6,smoothstep(.015,.05,fw.y))*clamp((.075-d)/fw.x+.5,0.,1.); return vec2(in0*(1.-gap),in0*gap); }
`;

const FS = (noUnroll) => `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; precision highp samplerCube;
in vec3 vW; flat in vec3 vN; uniform vec3 uEye; uniform vec2 uRes; uniform float uTime,uFill,uMirR,uMirL,uBelow; uniform vec3 uGlow; uniform vec4 uGrid,uWash; uniform sampler2D uAgg,uPads,uFlux,uBroad,uMir,uStD; uniform highp usampler2D uNear; uniform float uSt; ${noUnroll ? 'uniform int uOne;' : ''} layout(location=0) out vec4 o;
${AIR}${ENV}${NUMBER}${BRDF}${WET}
const float I=${LAMP_I.toFixed(2)},PARK=${PARK_H.toFixed(4)},GY=${FIELD_Y.toFixed(2)};
float box(vec2 p,vec2 b){ vec2 q=abs(p)-b; return length(max(q,0.))+min(max(q.x,q.y),0.); }
// air pushed down by machines that hang low: rings run out over the water under each of the nine nearest
vec2 rotors(vec2 p,vec2 ci){ ivec2 ic=ivec2(ci),gn=ivec2(uGrid.zw); vec2 s=vec2(0); if(any(lessThan(ic,ivec2(-1)))||any(greaterThan(ic,gn))) return s; uint who=texelFetch(uNear,ic+1,0).r; if(who==0u) return s;
  for(int k=0;k<9;k++){ if(((who>>uint(k))&1u)==0u) continue; ivec2 q=ic+ivec2(k%3-1,k/3-1); float c0=texelFetch(uPads,q,0).a,am=smoothstep(.015,.12,c0)*(1.-smoothstep(1.4,4.5,c0)); if(am<=0.) continue; vec2 d=p-(uGrid.xy+vec2(q)*${PITCH.toFixed(1)}); float r=length(d)+.001,x=r/(.55+c0*.5); am*=x*exp(1.-x*x)*.9; float n=float(k)*2.1; s+=d/r*am*(sin(r*31.-uTime*17.+n)+.6*sin(r*53.-uTime*23.+n+sin(d.x*9.+uTime*3.))); } return s*.011; }
void main(){
  vec3 V=uEye-vW; float dist=length(V); V/=dist; vec2 p=vW.xz,gx=dFdx(p),gy=dFdy(p); vec2 fw=max(abs(gx),abs(gy))+1e-6; float f=max(length(gx),length(gy));
  if(uBelow>.5&&vW.y<0.) discard; // water pass: nothing under the surface
  if(uBelow>.5&&vN.y>.5&&uEye.y<GY){ o=vec4(haze(vec3(.0012,.0014,.0019),dist,-V),1.); return; } // the slab from underneath: dark, but it hides what stands on it
  if(vN.y<.5){ // quay wall: poured concrete with a dark tide band
    vec2 q=vec2(abs(vN.x)>.5?vW.z:vW.x,vW.y); vec4 a=texture(uAgg,q/${AGG.toFixed(2)}),m=texture(uMacro,q*vec2(.09,.4)); float tide=smoothstep(.55,.25,vW.y+m.r*.2); vec3 al=vec3(.085,.086,.088)*(.6+.8*m.b)*(.7+.6*a.a)*mix(1.,.35,tide); float jj=line(abs(fract(q.x/6.)-.5)*6.,.012,fwidth(q.x)); al*=1.-.7*jj;
    vec3 c=al*envDiff(vN)*uFill+envSpec(reflect(-V,vN),.6)*.03*uFill; o=vec4(haze(c,dist,-V),1.); return; }
  vec2 vd=normalize(-V.xz+1e-6); float fl=length(vec2(dot(gx,vd),dot(gy,vd)))+1e-6; vec2 vt=vec2(-vd.y,vd.x); float ft=length(vec2(dot(gx,vt),dot(gy,vt)))+1e-6;

  vec4 m1=texture(uMacro,p/${MAC.toFixed(1)}),m2=texture(uMacro,RM*p/4.7+.3),m3=texture(uMacro,p*RM/1.37+.7); float nearK=smoothstep(.0011,.0003,f);
  // stones: the fine layer only where it is seen, and past the point where a whole tile falls into two pixels only its mean
  vec4 a2=nearK>0.?textureGrad(uAgg,RM*p/.173+.4,RM*gx/.173,RM*gy/.173):vec4(.5),ag=f<.32?textureGrad(uAgg,p/${AGG.toFixed(2)},gx/${AGG.toFixed(2)},gy/${AGG.toFixed(2)}):textureLod(uAgg,vec2(.5),10.);
  // slabs of 4 m, two by two pads, joints between
  vec2 sl=p/4.+vec2(0.,-.25),si=floor(sl); vec2 jd=abs(sl-floor(sl+.5))*4.; vec4 sh=fract(sin(vec4(dot(si,vec2(12.9,78.2)),dot(si,vec2(39.3,11.1)),dot(si,vec2(73.1,52.2)),dot(si,vec2(27.7,91.4))))*43758.5);
  float jx=line(jd.x,.0085,fw.x),jz=line(jd.y,.0085,fw.y),joint=max(jx,jz); float lip=max(line(jd.x,.055,fw.x),line(jd.y,.055,fw.y))*(1.-joint);
  float quay=smoothstep(6.9+fw.y,6.9-fw.y,vW.z); float qj=max(line(abs(vW.z-6.9),.006,fw.y),quay*line(abs(fract(p.x/1.5)-.5)*1.5,.005,fw.x)); joint=max(joint*(1.-quay),qj);

  // standing water, the wet margin round it, and concrete that has run off but is still dark
  vec4 fm=texture(uMap,(p-vec2(${AREA[0].toFixed(1)},${AREA[1].toFixed(1)}))/vec2(${AREA[2].toFixed(1)},${AREA[3].toFixed(1)})); vec2 dr=drain(p,fw); float iron=dr.x+dr.y;
  float depth=(fm.r-.5)*2.-(ag.b-.42)*.17-(m3.g-.5)*.17-(m2.r-.5)*.15; float film=smoothstep(-.012,.030,depth)*(1.-quay*.6)*(1.-iron),thin=max(smoothstep(-.34,-.02,depth),iron*.8),damp=mix(.72,1.,thin);
  float tone=.5*ag.a+.5*mix(.5,a2.a,nearK*.8); tone=smoothstep(.12,.88,tone); vec3 alb=mix(vec3(.027,.031,.037),vec3(.150,.164,.178),tone*tone*.6+tone*.4); alb*=(.84+.30*sh.x)*(.85+.30*m2.a)*(.80+.40*m1.b)*(.62+.76*mix(m3.b,m3.a,.45)); alb=mix(alb,vec3(.18,.185,.185)*(.6+.7*tone),quay*.8);

  // painted pads: thin cross, corner ticks, number to the lower right
  vec2 g=(p-uGrid.xy)/${PITCH.toFixed(1)},ci=floor(g+.5),c=(g-ci)*${PITCH.toFixed(1)}; float pad=(ci.x>=0.&&ci.y>=0.&&ci.x<uGrid.z&&ci.y<uGrid.w)?1.:0.; float paint=0.;
  if(pad>0.&&f<.07){ vec2 ac=abs(c); paint=max(line(ac.x,.0045,fw.x)*smoothstep(.30+fw.y*.5,.30-fw.y*.5,ac.y)*smoothstep(.062-fw.y,.062+fw.y,ac.y),line(ac.y,.0045,fw.y)*smoothstep(.30+fw.x*.5,.30-fw.x*.5,ac.x)*smoothstep(.062-fw.x,.062+fw.x,ac.x));
    vec2 tk=abs(ac-vec2(.40)); float k1=line(ac.x-.40,.0035,fw.x)*smoothstep(.40+fw.y,.40-fw.y,ac.y)*smoothstep(.34-fw.y,.34+fw.y,ac.y),k2=line(ac.y-.40,.0035,fw.y)*smoothstep(.40+fw.x,.40-fw.x,ac.x)*smoothstep(.34-fw.x,.34+fw.x,ac.x); paint=max(paint,max(k1,k2)*.9);
    vec2 b=vec2(.150,.052),q=(c-vec2(.215,.345))/b+.5; paint=max(paint,numberMask(q,ci.y*uGrid.z+ci.x+1.,gx/b,gy/b)*smoothstep(.03,.012,ft)); paint*=smoothstep(.07,.04,f); }
  paint=max(paint,line(abs(vW.z-9.),.05,fw.y)*.8); float big=marks(p,fw,gx,gy,uGrid)*(1.-iron); paint=max(paint,big*(.25+.75*smoothstep(.22,.50,fm.a+(ag.b-.42)*.5+(m3.a-.5)*.3)));
  float wear=smoothstep(.40,.56,ag.b*.75+m2.a*.25-.02)*.45+smoothstep(.60,.90,m2.g)*.35+smoothstep(.62,.9,a2.a)*.25*nearK; paint*=clamp(1.-wear,.25,1.); alb=mix(alb,vec3(.40,.40,.385)*(.75+.35*tone),paint);
  { float g=fm.g*2.; alb*=g*sqrt(g); } // stains and rubber lie over the paint as well
  float tar=line(fm.b*.5,.030+.02*(m3.r-.5),f); alb=mix(alb,vec3(.011,.012,.013),tar*.9); alb=mix(alb,vec3(.045,.047,.050)*(.6+.8*m3.b),dr.x); alb*=1.-dr.y;
  alb*=1.-.85*joint; alb*=1.-.30*lip; alb*=mix(1.,.46,damp); alb*=mix(1.,.55,film);

  // surface: stones, trowel marks, a slight tilt per slab, ripples where the rotors blow
  vec2 s=(ag.rg*2.-1.)*.62+(a2.rg*2.-1.)*.34*nearK; s*=(1.-film)*(1.-.35*paint); s+=((sh.yz-.5)*.006*(1.-quay)+(m3.ra-.5)*.035)*(1.-film); s+=(jx>jz?vec2(sign(sl.x-floor(sl.x+.5)),0.):vec2(0.,sign(sl.y-floor(sl.y+.5))))*lip*.02*smoothstep(.02,.004,f);
  if(film>0.){ // a breath of wind on the puddles, and the machines' own
    float near=smoothstep(.06,.004,f); if(near>0.){ vec4 w1=textureGrad(uMacro,p/2.9+uTime*vec2(.021,.009),gx/2.9,gy/2.9),w2=textureGrad(uMacro,RM*p/1.7-uTime*vec2(.013,.024),RM*gx/1.7,RM*gy/1.7); s+=(w1.ra+w2.ar-1.)*.0075*near*film; } if(f<.03) s+=rotors(p,floor((p-uGrid.xy)/${PITCH.toFixed(1)}+.5))*film*smoothstep(.03,.008,f); }
  if(uWash.z>0.){ vec2 q=p-uWash.xy; float r=length(q); float am=uWash.z*exp(-r*r/(uWash.w*uWash.w))*film*smoothstep(.02,.004,f); float ph=r*210.-uTime*26.; s+=q/max(r,.01)*am*(.030*sin(ph)+.020*sin(ph*.63+m2.b*14.)); vec2 cz=vec2(sin(p.x*173.+uTime*17.+sin(p.y*97.+uTime*9.)*2.),sin(p.y*181.-uTime*15.+sin(p.x*113.-uTime*11.)*2.)); s+=cz*am*.028; }
  vec3 N=normalize(vec3(s.x,1.,s.y)); float lost=smoothstep(.0004,.006,f); float nv=max(dot(N,V),.012);
  float rg=mix(mix(.50,.36,damp),.05,film); rg=mix(rg,.42,paint*(1.-film)*.7); rg=mix(rg,.24,max(tar,dr.x)*(1.-film)); float a=rg*rg; a=min(1.,sqrt(a*a+.030*lost*(1.-film)+.0004)); float rr=sqrt(a);

  // sum the pools of the nine nearest pads; pools are widened by the pixel footprint so far ones never flicker
  vec3 E=vec3(0),S=vec3(0); float sky=1.; vec2 lo=vec2(.55*fl,.55*ft); float far=smoothstep(.18,.5,fl);
  ivec2 ic=ivec2(ci),gn=ivec2(uGrid.zw); vec4 e0=pad>0.?texelFetch(uPads,ic,0):vec4(0.,0.,0.,${NO_PAD.toFixed(1)});
  if(far<1.){ vec2 d=c; float c0=max(e0.a,0.),r=length(d);
    if(r<.6&&c0<1.){ // the machine hides the sky: body, arms, motors, feet
      vec2 ad=abs(d); float kh=1./(1.+c0*c0*60.),bd=max(box(d,vec2(.047,.062)),0.),tb=bd/(.030+c0*.6),oc=.90/(1.+tb*tb); vec2 dg=vec2(ad.x+ad.y,ad.x-ad.y)*.7071; oc=max(oc,.42*exp(-dg.y*dg.y/.0016)*smoothstep(.27,.20,dg.x)); float mo=length(ad-vec2(.1485)); oc=max(oc,.52*exp(-mo*mo/.0022)); float fo=length(ad-vec2(.1509)); oc=max(oc*kh,.92*exp(-fo*fo/.00007)*exp(-c0*160.)); sky*=1.-oc; } }
  uint who=0u; if(far<1.&&all(greaterThan(ic,ivec2(-2)))&&all(lessThan(ic,gn+1))) who=texelFetch(uNear,ic+1,0).r; // one bit for each of the nine that has a lit lamp below ${LOW} m
  if(who!=0u) for(int k=0;k<${noUnroll ? '9*uOne' : '9'};k++){ if(((who>>uint(k))&1u)==0u) continue; ivec2 q=ic+ivec2(k%3-1,k/3-1); vec2 d=p-(uGrid.xy+vec2(q)*${PITCH.toFixed(1)}); float r2=dot(d,d); if(r2>8.41) continue; vec4 e=texelFetch(uPads,q,0); float c0=max(e.a,0.),r=sqrt(r2),low=.65*clamp(1.1-c0*5.5,0.,1.); if(r+low>2.9) continue; float H=c0+PARK; vec3 C=e.rgb*I*(1.-smoothstep(${LOW-2}.,${LOW}.,c0)); // higher up the lamp is in the coarse map alone
    float win=1.-smoothstep(1.7,2.9,r+low); vec2 dv=vec2(dot(d,vd),dot(d,vt)),h2=vec2(H*H+.0002)+lo*lo; float x=1.+dv.x*dv.x/h2.x+dv.y*dv.y/h2.y; float en=1./(sqrt(h2.x*h2.y)*x*sqrt(x))*win;
    float rk=max(0.,1.-dot(d,s)/max(H,.30*r+.01)); en*=mix(rk,1.,.25+.75*lost);
    // legs draw long shadows through the pool; they run outward as the machine climbs
    float sha=1.; if(H<1.6&&f<.05){ vec2 ad=abs(d); float al=(ad.x+ad.y)*.7071,b=abs(ad.x-ad.y)*.7071; const float DL=.213; float pn=.0125*max(al-DL,0.)/max(al,.01)+f*.4,wl=.0052; float bb=b*DL/max(al,.05); float v=wl/sqrt(wl*wl+pn*pn)*exp(-bb*bb/(wl*wl*.9+pn*pn*1.1)); float st=DL*H/PARK; v*=smoothstep(st*.985,st*1.03,al); sha=1.-.93*v; }
    float dl=sqrt(r2+H*H); C*=.42+.58*H/dl; E+=C*en*sha;
    // mirror-like part of the same lamp, as a small sphere
    vec3 L=vec3(-d.x,H,-d.y)/dl; float off=length(uEye.xz-(p-d))*H/(uEye.y-GY+H); float mine=1.-smoothstep(1.0,1.9,off); if(mine<=0.) continue; float md=length(uEye-vec3(p.x-d.x,GY+H,p.y-d.y)); float inMir=uMirR>0.?1.-smoothstep(uMirR*.8,uMirR,md):0.; inMir=max(inMir,uMirK.x*smoothstep(3.5,6.5,md)); // from here on the mirror shows the lamp itself
    vec3 Hh=normalize(L+V); float nl=max(dot(N,L),0.),nh=clamp(dot(N,Hh),0.,1.),ap=min(1.,a+.03/(2.*dl)+min(fl*.12/max(dl,.05),.6)),f1=1.-max(dot(V,Hh),0.),f2=f1*f1; float sp=D_ggx(nh,ap)*V_smith(nv,max(nl,.01),ap)*nl*(.02+.98*f2*f2*f1); S+=C*min(sp/(dl*dl)*mix(sha,1.,film),mix(40.,3.,smoothstep(.002,.03,f)))*mine*win*(1.-film*inMir);
  }
  vec2 fu=(g+.5)/uGrid.zw; if(far>0.){ vec3 av=textureGrad(uFlux,fu,gx/${PITCH.toFixed(1)}/uGrid.zw,gy/${PITCH.toFixed(1)}/uGrid.zw).rgb*I*1.115*step(0.,min(fu.x,fu.y))*step(max(fu.x,fu.y),1.); E=mix(E,av,far); }
  vec3 broad=texture(uBroad,(p-vec2(${BX.toFixed(1)},${BZ.toFixed(1)}))/${(BN * 2).toFixed(1)}).rgb*I*.5; E+=mix(broad,vec3(.9,1.,1.1)*dot(broad,vec3(.3,.55,.15)),.6)+uGlow; // the many lamps high up leave grey concrete grey

  vec3 col=alb*(E*.3183+envDiff(N)*mix(vec3(1.),vec3(1.7,1.25,.85),uHour)*sky*uFill);
  // sky in the wet: sharp in standing water, a stretched sheen on the damp concrete
  vec3 R=reflect(-V,N); R.y=abs(R.y); vec3 Rr=normalize(vec3(R.x,R.y+rr*rr*.55,R.z)); float fw1=1.-max(dot(vec3(s.x*.2,1.,s.y*.2),V),0.),fw2=fw1*fw1,Fw=.055+.945*fw2*fw2*fw1; // 0.02 is water's; lamps are far brighter than this picture can hold, so what steep water gives back of them is lifted
  vec3 drySky=film<1.?envSpec(Rr,rr*.8):vec3(0),eb=envBrdf(vec3(.028),rr,nv); vec3 sheen=drySky*eb*mix(.55,1.,damp)*(1.-.5*lost*(1.-damp)); vec3 wetSky=vec3(0);
  if(uMirK.x>0.){ // the mirrored picture stands at this very pixel; a slope moves it, upright by twice its angle, sideways less the flatter we look
    vec2 at=gl_FragCoord.xy/uRes,go=vec2(dot(s,vt)*V.y,dot(s,vd))*2.*uMirK.zw; vec2 a=at+go*film,b=at+go*.12; a.y=min(a.y,uMirK.y); b.y=min(b.y,uMirK.y); vec3 run=texture(uRun,b).rgb; wetSky=mix(texture(uMirF,a).rgb,run,.18+.30*smoothstep(.01,.12,f)); float wetK=(.30+.60*thin)*(1.-film)*(1.-.6*paint); sheen=mix(sheen*sqrt(uFill),run*Fw*.66*(.55+.9*tone),wetK)/sqrt(uFill); }
  else wetSky=film>0.?skyRadiance(R):vec3(0);
  vec3 refl=wetSky*Fw; float so=mix(sky,1.,.25);
  if(uMirR>0.){ vec2 uv=gl_FragCoord.xy/uRes+s*vec2(.05,.10)*(1.-film*.5)/max(dist,.3)*.6; vec4 m=textureLod(uMir,uv,uMirL+film*.12+(1.-film)*3.2); refl=refl*(1.-m.a)+m.rgb*Fw; vec4 mr=textureLod(uMir,uv+vec2(0.,-.004)/max(dist,.3),uMirL+4.); sheen=sheen*(1.-mr.a*.8)+mr.rgb*eb*.45; so=1.; }
  if(uSt>0.){ vec2 uv=gl_FragCoord.xy/uRes; S+=texture(uStD,uv).rgb*mix(.45,1.1,damp)*(1.-film)*(1.-.6*thin*uMirK.x); }
  col+=mix(sheen*sqrt(uFill),refl,film)*so*(1.-.9*joint*(1.-.7*film))*(1.-dr.y)+S*(1.-dr.y);
  o=vec4(haze(col,dist,-V),1.);
}`;

// Light that falls outside a pad's own neighbourhood: every lamp splats the far part of its pool into a coarse map.
const BVS = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; uniform sampler2D uPads; uniform vec4 uGrid; flat out vec3 vC; flat out float vH; out vec2 vD;
uniform int uFrom; // a high lamp's pool is wide and smooth: from 5 m up one lamp in four stands for its block, from 14 m one in sixteen
void main(){ gl_Position=vec4(2.,2.,2.,1.); int c=int(uGrid.z),id=gl_InstanceID+uFrom; ivec2 at=ivec2(id%c,id/c); vec4 e=texelFetch(uPads,at,0); float H=max(e.a,0.)+${PARK_H.toFixed(4)}; if(e.a>=75.||H<.25||dot(e.rgb,vec3(1))<=0.) return;
  float t1=smoothstep(5.,8.,H),t2=smoothstep(14.,20.,H),k=((at.x|at.y)&1)==0?mix(1.,4.,t1)*(((at.x|at.y)&3)==0?mix(1.,4.,t2):1.-t2):1.-t1; if(k<=0.) return; vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; float R=min(4.+4.*H,64.); vD=q*R; vH=H; vC=e.rgb*(1.-smoothstep(45.,75.,H))*k;
  vec2 p=uGrid.xy+vec2(at)*${PITCH.toFixed(1)}+t1+t2*2.+vD; gl_Position=vec4((p-vec2(${BX.toFixed(1)},${BZ.toFixed(1)}))/${BN.toFixed(1)}-1.,0.,1.); }`;
const BFS = `#version 300 es
precision highp float; flat in vec3 vC; flat in float vH; in vec2 vD; out vec4 o; void main(){ float r=length(vD),R=min(4.+4.*vH,64.); float out0=smoothstep(1.7,2.9,r),was=max(out0,smoothstep(7.,12.,vH)),now=max(out0,smoothstep(${LOW-2}.,${LOW}.,vH-${PARK_H.toFixed(3)})),l=sqrt(vH*vH+r*r); o=vec4(vC*vH/(l*l*l)*(was*(1.+${LIFT.toFixed(1)}*smoothstep(4.,16.,vH))+(now-was)*(.84+1.16*vH/l))*smoothstep(R,R*.6,r),1.); }`;

// Far rows are closer together than the strips are long, so every second, then every fourth stands for its neighbours.
// Reflections of machines that have left the ground: one strip on the field per lamp, shaped by the same highlight model.
const SVS = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; uniform sampler2D uPads; uniform vec4 uGrid; uniform mat4 uVP; uniform vec3 uEye; uniform float uA; layout(location=0) in uint aId; out vec3 vW; out vec2 vE; flat out vec4 vC; flat out vec3 vL;
void main(){ gl_Position=vec4(2.,2.,2.,1.); float A=uA; int c=int(uGrid.z),id=int(aId); vec4 e=texelFetch(uPads,ivec2(id%c,id/c),0); if(e.a>=70.||dot(e.rgb,vec3(1))<=0.) return; float H=max(e.a,0.)+${PARK_H.toFixed(4)},ey=uEye.y-${FIELD_Y.toFixed(2)}; vec2 pp=uGrid.xy+vec2(id%c,id/c)*${PITCH.toFixed(1)}; vec2 dv=pp-uEye.xz; float D=length(dv); dv/=D;
  float off=D*H/(ey+H),w=smoothstep(1.0,1.9,off)*(1.-smoothstep(40.,70.,H))*smoothstep(1.,3.,D); int row=id/c; float t1=smoothstep(24.,34.,D),t2=smoothstep(56.,72.,D); w*=(row&1)==0?(1.+t1)*((row&3)==0?1.+t2:1.-t2):1.-t1; if(w<=0.) return; vC=vec4(e.rgb*w,1.); vL=vec3(pp.x,${FIELD_Y.toFixed(2)}+H,pp.y);
  float t0=atan(ey+H,D); float u=float(gl_VertexID>>1)/5.; vE=vec2(float(gl_VertexID&1)*2.-1.,u*2.-1.); float el=mix(min(t0+A*1.9,1.45),max(t0-A*1.2,t0*.35),u); float t=min(ey/tan(el),D*.98); float sv=ey/length(vec2(ey,t)),sl=H/length(vec2(H,D-t)); float wd=A*(sv+sl)/(1./max(t,.05)+1./max(D-t,.05));
  vec2 p=uEye.xz+dv*t+vec2(-dv.y,dv.x)*wd*(float(gl_VertexID&1)*2.-1.); vW=vec3(p.x,${FIELD_Y.toFixed(2)},p.y); gl_Position=uVP*vec4(vW,1.); if(ey<=0.) gl_Position=vec4(2.,2.,2.,1.); }`;
// Two small pictures: what damp concrete would show (wide lobe, an eighth of the size) and what standing water would show (narrow lobe, a quarter). The field picks between them.
const SFS = `#version 300 es
precision highp float; in vec3 vW; in vec2 vE; flat in vec4 vC; flat in vec3 vL; uniform vec3 uEye,uLobe; layout(location=0) out vec4 o;
${BRDF}
void main(){ vec3 V=uEye-vW; float dist=length(V); V/=dist; vec3 L=vL-vW; float dl=length(L); L/=dl;
  vec3 H=normalize(V+L); float nh=clamp(H.y,0.,1.),nv=max(V.y,.012),nl=max(L.y,.01),F=.02+.98*pow(1.-max(dot(V,H),0.),5.);
  vec3 c=vC.rgb*${LAMP_I.toFixed(2)}*F*nl/(dl*dl)*exp(-dist*.0006)*pow(max(1.-vE.x*vE.x,0.),1.5)*(1.-pow(abs(vE.y),6.));
  o=vec4(c*min(D_ggx(nh,uLobe.x)*V_smith(nv,nl,uLobe.x)*uLobe.y,uLobe.z),0.); }`;

export async function create(gl, opts = {}) {
  const rows = opts.rows || 64, cols = opts.cols || 64, noUnroll = !parallel(gl);
  const hero = opts.hero || [0, 50], [K, wet, pm, pst, pf, pg, pb, ps] = await Promise.all([kit(gl, opts), createWet(gl, { hero, small: opts.small, aniso: gl.getExtension('EXT_texture_filter_anisotropic') }), program(gl, FULL_VS, MAC_FS, 'field macro'), program(gl, FULL_VS, STONE_FS, 'field stones'), program(gl, FULL_VS, SLOPE_FS, 'field slopes'), program(gl, VS, FS(noUnroll), 'field'), program(gl, BVS, BFS, 'field light'), program(gl, SVS, SFS, 'field streaks')]);
  const empty = gl.createVertexArray(), fbo = gl.createFramebuffer(), was = gl.getParameter(gl.FRAMEBUFFER_BINDING);
  const mk = (w, h, fmt, levels, wrap, min) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, levels, fmt, w, h); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, min); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, min === gl.NEAREST ? gl.NEAREST : gl.LINEAR); return t; };
  const aniso = (t, n) => { if (K.aniso) { gl.bindTexture(gl.TEXTURE_2D, t); gl.texParameterf(gl.TEXTURE_2D, K.aniso.TEXTURE_MAX_ANISOTROPY_EXT, n); } };
  const agg = mk(1024, 1024, gl.RGBA8, 11, gl.REPEAT, gl.LINEAR_MIPMAP_LINEAR), mac = mk(512, 512, gl.RGBA8, 10, gl.REPEAT, gl.LINEAR_MIPMAP_LINEAR);
  gl.bindVertexArray(empty); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  const rawA = mk(1024, 1024, gl.RGBA16F, 1, gl.REPEAT, gl.NEAREST), rawB = mk(1024, 1024, gl.RGBA16F, 1, gl.REPEAT, gl.NEAREST);
  gl.useProgram(pm.p); gl.uniform1i(pm.u.uOne, 1);
  [[rawA, 1024, 0], [mac, 512, 1]].forEach(([t, s, k]) => { gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.viewport(0, 0, s, s); gl.uniform1f(pm.u.uKind, k); gl.drawArrays(gl.TRIANGLES, 0, 3); });
  gl.useProgram(pst.p); gl.uniform1i(pst.u.uOne, 1); gl.uniform1i(pst.u.uPrev, 0); gl.viewport(0, 0, 1024, 1024); gl.activeTexture(gl.TEXTURE0);
  let src = rawA, dst = rawB;
  [[0.71, 360, 0.6], [0.37, 170, 0.55], [0, 82, 0.40], [0.13, 64, 0.10]].forEach((k, l) => {
    gl.bindTexture(gl.TEXTURE_2D, src); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, dst, 0);
    gl.uniform4f(pst.u.uK, k[0], k[1], k[2], 0); gl.uniform1i(pst.u.uLayer, l); gl.drawArrays(gl.TRIANGLES, 0, 3);
    const tmp = src; src = dst; dst = tmp;
  });
  gl.useProgram(pf.p); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, agg, 0); gl.viewport(0, 0, 1024, 1024); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, src); gl.uniform1i(pf.u.uT, 0); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.deleteTexture(rawA); gl.deleteTexture(rawB);
  for (const t of [agg, mac]) { gl.bindTexture(gl.TEXTURE_2D, t); gl.generateMipmap(gl.TEXTURE_2D); } aniso(agg, 8); aniso(mac, 4);
  const lcols = cols + 2, near = new Uint16Array(lcols * (rows + 2)), padTex = mk(cols, rows, gl.RGBA16F, 1, gl.CLAMP_TO_EDGE, gl.NEAREST), flux = mk(cols, rows, gl.RGBA16F, 1 + Math.floor(Math.log2(Math.max(cols, rows))), gl.CLAMP_TO_EDGE, gl.LINEAR_MIPMAP_LINEAR); aniso(flux, 16);
  const nearTex = mk(lcols, rows + 2, gl.R16UI, 1, gl.CLAMP_TO_EDGE, gl.NEAREST), broad = mk(BN, BN, gl.RGBA16F, 1, gl.CLAMP_TO_EDGE, gl.LINEAR);
  gl.bindFramebuffer(gl.FRAMEBUFFER, was); gl.deleteProgram(pm.p); gl.deleteProgram(pst.p); gl.deleteProgram(pf.p);
  // field top and the three walls that meet the water
  const Y = FIELD_Y, v = [], quad = (a, b, c, d, n) => { for (const p of [a, b, c, a, c, d]) v.push(...p, ...n); };
  quad([X0, Y, Z1], [X1, Y, Z1], [X1, Y, Z0], [X0, Y, Z0], [0, 1, 0]); quad([X1, -2, Z0], [X0, -2, Z0], [X0, Y, Z0], [X1, Y, Z0], [0, 0, -1]); quad([X0, -2, Z0], [X0, -2, Z1], [X0, Y, Z1], [X0, Y, Z0], [-1, 0, 0]); quad([X1, -2, Z1], [X1, -2, Z0], [X1, Y, Z0], [X1, Y, Z1], [1, 0, 0]);
  const vao = gl.createVertexArray(), vb = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12); gl.bindVertexArray(null);

  const n = rows * cols, pads = new Float32Array(n * 4), fluxA = new Float32Array(n * 4), gx = -(cols - 1) / 2 * PITCH, gz = 14; for (let i = 0; i < n; i++) pads[i * 4 + 3] = NO_PAD;
  const w1 = Math.max(1, cols >> 1), h1 = Math.max(1, rows >> 1), w2 = Math.max(1, w1 >> 1), h2 = Math.max(1, h1 >> 1);
  const fluxM1 = new Float32Array(w1 * h1 * 3), fluxM2 = new Float32Array(w2 * h2 * 3);
  const bilerp = (arr, w, h, u, v, k, out, o) => {
    const sx = Math.min(w - 1, Math.max(0, u * w - 0.5)), sy = Math.min(h - 1, Math.max(0, v * h - 0.5));
    const x0 = sx | 0, y0 = sy | 0, x1 = x0 + 1 < w ? x0 + 1 : x0, y1 = y0 + 1 < h ? y0 + 1 : y0, fx = sx - x0, fy = sy - y0;
    const w00 = (1 - fx) * (1 - fy) * k, w10 = fx * (1 - fy) * k, w01 = (1 - fx) * fy * k, w11 = fx * fy * k;
    const a = (y0 * w + x0) * 3, b = (y0 * w + x1) * 3, c = (y1 * w + x0) * 3, d = (y1 * w + x1) * 3;
    out[o] += arr[a] * w00 + arr[b] * w10 + arr[c] * w01 + arr[d] * w11;
    out[o + 1] += arr[a + 1] * w00 + arr[b + 1] * w10 + arr[c + 1] * w01 + arr[d + 1] * w11;
    out[o + 2] += arr[a + 2] * w00 + arr[b + 2] * w10 + arr[c + 2] * w01 + arr[d + 2] * w11;
  };
  const tex = (unit, target, t, loc) => { if (!loc) return; gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(target, t); gl.uniform1i(loc, unit); };
  let flying = 0, streaks = 0, from = 0, many = 0, strips = false, st = null, hasFlux = false; // streaks: how many lamps have a strip in this view, list: which
  const list = new Uint16Array(n), lb = gl.createBuffer(), lv = gl.createVertexArray(); gl.bindVertexArray(lv); gl.bindBuffer(gl.ARRAY_BUFFER, lb); gl.bufferData(gl.ARRAY_BUFFER, list.byteLength, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribIPointer(0, 1, gl.UNSIGNED_SHORT, 0, 0); gl.vertexAttribDivisor(0, 1); gl.bindVertexArray(null);
  const drop = () => { if (st) st.forEach((t) => { gl.deleteTexture(t.tex); gl.deleteFramebuffer(t.fbo); }); st = null; };
  const pmX = gx - PITCH / 2, pmZ = gz - PITCH / 2, pmSX = 1 / (PITCH * cols), pmSZ = 1 / (PITCH * rows);
  const padMap = {
    flux, x: gx, z: gz, pitch: PITCH, cols, rows, get empty() { return !hasFlux; },
    // Matches textureLod(uFlux, g, 1.6) * LAMP_I * exp(-max(y - 1.6, 0) * 0.5) on CPU so drone VS avoids 200k+ vertex texture fetches.
    sample(x, y, z, out, o) {
      out[o] = out[o + 1] = out[o + 2] = 0;
      if (!hasFlux) return;
      const u = (x - pmX) * pmSX, v = (z - pmZ) * pmSZ;
      if (u <= 0 || u >= 1 || v <= 0 || v >= 1) return;
      const gain = LAMP_I * Math.exp(-Math.max(y - 1.6, 0) * 0.5);
      bilerp(fluxM1, w1, h1, u, v, gain * 0.4, out, o);
      bilerp(fluxM2, w2, h2, u, v, gain * 0.6, out, o);
    },
  };
  const api = {
    rows, cols, pads, wet, padMap, padX: (c) => gx + c * PITCH, padZ: (r) => gz + r * PITCH,
    // Fills pads from the swarm: P xyz (lamp centres), L rgb * gain, n machines, home[i] = pad index of machine i (default i).
    // A machine that has drifted off its pad's axis counts for less and is gone 6 m to the side.
    // dim: how much a lamp's hold on the field weakens as it climbs, beyond the physical falloff (the eye adapts to the swarm overhead).
    fill(P, L, count, home, dim = 0.5) {
      for (let i = 0; i < n; i++) { pads[i * 4] = pads[i * 4 + 1] = pads[i * 4 + 2] = 0; pads[i * 4 + 3] = NO_PAD; }
      for (let i = 0; i < count; i++) {
        const h = home ? home[i] : i, o = h * 4, c = h % cols, r = (h / cols) | 0, dx = P[i * 3] - (gx + c * PITCH), dz = P[i * 3 + 2] - (gz + r * PITCH), y = P[i * 3 + 1] - FIELD_Y - PARK_H, q = Math.max(0, y) / 2.5, k = Math.max(0, 1 - (dx * dx + dz * dz) / 36) * (1 - dim * (q * q) / (1 + q * q));
        if (k <= 0 || y > 75) continue; pads[o] = L[i * 3] * k; pads[o + 1] = L[i * 3 + 1] * k; pads[o + 2] = L[i * 3 + 2] * k; pads[o + 3] = Math.max(0, y);
      }
    },
    // Uploads pads, refreshes the broad light and draws the climbing lamps' reflections for this view. Once per frame, before binding your colour target if you can.
    update(f, o = {}) {
      const ex = f ? f.eye[0] : 0, ez = f ? f.eye[2] : 0, ey = f ? Math.max(0, f.eye[1] - FIELD_Y) : 0; flying = 0; streaks = 0; from = n; many = 0; near.fill(0); hasFlux = false;
      for (let i = 0; i < n; i++) { const o = i * 4, h = pads[o + 3], lit0 = pads[o] + pads[o + 1] + pads[o + 2] > 6e-3, H = h + PARK_H, k = h >= NO_PAD ? 0 : 1 - H / Math.sqrt(H * H + 5.3); fluxA[o] = pads[o] * k; fluxA[o + 1] = pads[o + 1] * k; fluxA[o + 2] = pads[o + 2] * k; if (lit0 && k > 0) hasFlux = true; if (lit0 && h <= LOW) { const at = (((i / cols) | 0) + 1) * lcols + (i % cols) + 1; for (let k = 0; k < 9; k++) near[at - (((k / 3) | 0) - 1) * lcols - (k % 3) + 1] |= 1 << k; } if (!lit0) pads[o] = pads[o + 1] = pads[o + 2] = 0; /* a lamp going out never quite reaches zero */ if (lit0 && h < 75) { if (i < from) from = i; many = i + 1 - from; const row = (i / cols) | 0, dx = gx + (i % cols) * PITCH - ex, dz = gz + row * PITCH - ez, d2 = dx * dx + dz * dz, over = (ey + H) / H; if (h < 70 && d2 > 1 && d2 > over * over && (d2 < 1156 || !(row & 1)) && (d2 < 5184 || !(row & 3))) list[streaks++] = i; /* the limits of w, t1 and t2 in SVS */ if (h > 0.2) flying++; } }
      if (hasFlux) {
        for (let y = 0; y < h1; y++) for (let x = 0; x < w1; x++) {
          const a = ((y * 2) * cols + x * 2) * 4, b = a + 4, c = a + cols * 4, d = c + 4, o = (y * w1 + x) * 3;
          fluxM1[o] = (fluxA[a] + fluxA[b] + fluxA[c] + fluxA[d]) * 0.25;
          fluxM1[o + 1] = (fluxA[a + 1] + fluxA[b + 1] + fluxA[c + 1] + fluxA[d + 1]) * 0.25;
          fluxM1[o + 2] = (fluxA[a + 2] + fluxA[b + 2] + fluxA[c + 2] + fluxA[d + 2]) * 0.25;
        }
        for (let y = 0; y < h2; y++) for (let x = 0; x < w2; x++) {
          const a = ((y * 2) * w1 + x * 2) * 3, b = a + 3, c = a + w1 * 3, d = c + 3, o = (y * w2 + x) * 3;
          fluxM2[o] = (fluxM1[a] + fluxM1[b] + fluxM1[c] + fluxM1[d]) * 0.25;
          fluxM2[o + 1] = (fluxM1[a + 1] + fluxM1[b + 1] + fluxM1[c + 1] + fluxM1[d + 1]) * 0.25;
          fluxM2[o + 2] = (fluxM1[a + 2] + fluxM1[b + 2] + fluxM1[c + 2] + fluxM1[d + 2]) * 0.25;
        }
      }
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, nearTex); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 2); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, lcols, rows + 2, gl.RED_INTEGER, gl.UNSIGNED_SHORT, near); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, padTex); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, cols, rows, gl.RGBA, gl.FLOAT, pads);
      gl.bindTexture(gl.TEXTURE_2D, flux); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, cols, rows, gl.RGBA, gl.FLOAT, fluxA); gl.generateMipmap(gl.TEXTURE_2D);
      const prev = gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, broad, 0); gl.viewport(0, 0, BN, BN); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      if (flying) { gl.useProgram(pb.p); gl.bindVertexArray(empty); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); tex(0, gl.TEXTURE_2D, padTex, pb.u.uPads); gl.uniform4f(pb.u.uGrid, gx, gz, cols, rows); gl.uniform1i(pb.u.uFrom, from); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, many); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.bindVertexArray(null); }
      strips = false;
      if (f && o.streaks !== false) { // made with the first field picture, not when the first lamp climbs
        const w = Math.max(2, f.w >> 3), h = Math.max(2, f.h >> 3); if (!st || st[0].w !== w || st[0].h !== h) { drop(); st = [[w, h]].map(([W, H]) => { const t = { w: Math.max(2, W), h: Math.max(2, H), fbo: gl.createFramebuffer() }; t.tex = mk(t.w, t.h, gl.R11F_G11F_B10F, 1, gl.CLAMP_TO_EDGE, gl.LINEAR); gl.bindFramebuffer(gl.FRAMEBUFFER, t.fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.tex, 0); return t; }); }
      }
      if (f && streaks && o.streaks !== false && f.eye[1] > FIELD_Y) {
        gl.useProgram(ps.p); gl.uniformMatrix4fv(ps.u.uVP, false, f.viewProj); gl.uniform3f(ps.u.uEye, f.eye[0], f.eye[1], f.eye[2]); gl.uniform4f(ps.u.uGrid, gx, gz, cols, rows); tex(0, gl.TEXTURE_2D, padTex, ps.u.uPads);
        gl.bindVertexArray(lv); gl.bindBuffer(gl.ARRAY_BUFFER, lb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, list, 0, streaks); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
        st.forEach((t) => { gl.bindFramebuffer(gl.FRAMEBUFFER, t.fbo); gl.viewport(0, 0, t.w, t.h); gl.clear(gl.COLOR_BUFFER_BIT); gl.uniform1f(ps.u.uA, 0.34); gl.uniform3f(ps.u.uLobe, 0.185, 0.32, 40); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 12, streaks); });
        gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.bindVertexArray(null); strips = true;
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, prev); if (f) gl.viewport(0, 0, f.w, f.h);
    },
    // o: {mirror: texture from drone.mirror(), mirrorRadius: metres (5.5), mirrorScale (1), wash: [x, z, strength, radius], glow: [r, g, b], fill}
    draw(f, o = {}) {
      const e = f.mirrored && f.eye[1] > 0 ? [f.eye[0], -f.eye[1], f.eye[2]] : f.eye;
      gl.useProgram(pg.p); if (pg.u.uOne) gl.uniform1i(pg.u.uOne, 1); gl.uniformMatrix4fv(pg.u.uVP, false, f.viewProj); gl.uniform3f(pg.u.uEye, e[0], e[1], e[2]); gl.uniform1f(pg.u.uHour, hour.k); gl.uniform2f(pg.u.uRes, f.w, f.h); gl.uniform1f(pg.u.uTime, f.time); gl.uniform1f(pg.u.uFill, o.fill ?? opts.fill ?? FILL); gl.uniform1f(pg.u.uMirR, o.mirror && !f.mirrored ? o.mirrorRadius ?? 5.5 : 0); gl.uniform1f(pg.u.uMirL, Math.max(0.5, 1 + Math.log2(o.mirrorScale ?? 1))); gl.uniform3fv(pg.u.uGlow, o.glow || [0, 0, 0]); gl.uniform4fv(pg.u.uWash, o.wash || [0, 0, 0, 1]); gl.uniform4f(pg.u.uGrid, gx, gz, cols, rows);
      tex(0, gl.TEXTURE_CUBE_MAP, K.envS, pg.u.uEnvS); tex(1, gl.TEXTURE_CUBE_MAP, K.envD, pg.u.uEnvD); tex(2, gl.TEXTURE_2D, agg, pg.u.uAgg); tex(3, gl.TEXTURE_2D, mac, pg.u.uMacro); tex(4, gl.TEXTURE_2D, padTex, pg.u.uPads); tex(5, gl.TEXTURE_2D, flux, pg.u.uFlux); tex(6, gl.TEXTURE_2D, broad, pg.u.uBroad); tex(7, gl.TEXTURE_2D, K.atlas, pg.u.uAtlas); tex(8, gl.TEXTURE_2D, o.mirror || K.atlas, pg.u.uMir); const sOn = strips && !f.mirrored; tex(9, gl.TEXTURE_2D, sOn ? st[0].tex : K.atlas, pg.u.uStD); { const on = wet.tex && !f.mirrored; tex(10, gl.TEXTURE_2D, wet.map, pg.u.uMap); tex(12, gl.TEXTURE_2D, on ? wet.tex : K.atlas, pg.u.uMirF); tex(13, gl.TEXTURE_2D, on ? wet.run : K.atlas, pg.u.uRun); gl.uniform4f(pg.u.uMirK, on ? 1 : 0, wet.top, f.proj[0] / 2, f.proj[5] / 2); gl.uniform2f(pg.u.uHero, hero[0], hero[1]); }
      gl.uniform1f(pg.u.uSt, sOn ? 1 : 0); tex(11, gl.TEXTURE_2D, nearTex, pg.u.uNear);
      gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.uniform1f(pg.u.uBelow, f.mirrored ? 1 : 0); if (f.mirrored) gl.disable(gl.CULL_FACE); else { gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); } gl.bindVertexArray(vao); gl.drawArrays(gl.TRIANGLES, 0, 24); gl.disable(gl.CULL_FACE);
      gl.bindVertexArray(null);
    },
    dispose() { [agg, mac, padTex, nearTex, flux, broad].forEach((t) => gl.deleteTexture(t)); [pg, pb, ps].forEach((q) => gl.deleteProgram(q.p)); gl.deleteBuffer(vb); gl.deleteBuffer(lb); gl.deleteVertexArray(lv); gl.deleteVertexArray(vao); gl.deleteVertexArray(empty); gl.deleteFramebuffer(fbo); drop(); wet.dispose(); },
  };
  return api;
}

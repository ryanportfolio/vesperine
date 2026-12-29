// The dandelion clock and the gust, drawn on the site's own seedhead: its stem, core, leaves and 138 seeds, bent by the same
// springs and wind tables. Every line is one tapering pen stroke with a width in pixels and exact coverage, so nothing steps in 4K.
// Each seed is then moved to where its own drones really are. A torn seed takes its stalk and fruit along; a few lines show its way.
import { expose } from './expose.js';
import { unpack } from '/site/js/show.js';
import { program, target, FULL_VS } from '/site/js/parts/gl.js';
const START = 281, COLS = 16, FIL = 42, SEGS = 26, BINS = 9, TRAILS = 9, TP = 48, ROOT = 11, CORE = 7.6, LEAVES = 10, PITS = 330; // START: FILM.seed; ROOT: where the lamps of a stalk begin
const { min, max, abs, sin, cos, sqrt, hypot, floor, PI } = Math, clamp = (x, a = 0, b = 1) => max(a, min(b, x)), mix = (a, b, k) => a + (b - a) * k, ss = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); }, ss5 = (x) => { x = clamp(x); return x * x * x * (x * (x * 6 - 15) + 10); };
const WD = [1 / hypot(1, .24), 0, .24 / hypot(1, .24)], SD = [-WD[2], 0, WD[0]], FOOT = [0, 3.2, -300], BANK = [-30, 4, -20], LEAN = .62, BEND = .62, TEAR = 1.15, FOLD = .5;
const vec = (v) => `vec3(${v.map((x) => x.toFixed(6)).join()})`;

const HEAD = (NOISE) => `#version 300 es
precision highp float; precision highp int; ${NOISE}
uniform float uU,uSeed,uK,uLit; uniform vec2 uRes;
float hh(float n){ return fract(sin(n*12.9898+4.137)*43758.5453); }`;
// The site's pose, in metres along the wind, up, and across it.
const POSE = `
uniform highp sampler2D uS; uniform mat4 uVP; uniform vec4 uC; uniform vec3 uTilt,uEye,uBase; uniform float uPpm;
const vec3 WD=${vec(WD)}, SD=${vec(SD)}, FOOT=${vec(FOOT)};
struct Seed{ int id; vec3 d,e1,e2,h,tip,stk; float hub,spin,open,m,ph,tear,near,w,go,pull,here,lit; vec4 cl; };
vec4 S_(int s,int c){ return texelFetch(uS,ivec2(c,s),0); }
Seed seedAt(int s){ Seed S; vec4 a=S_(s,0),b=S_(s,1),c=S_(s,2),d=S_(s,3); S.id=s; S.d=a.xyz; S.hub=a.w; S.e1=b.xyz; S.spin=b.w; S.e2=c.xyz; S.open=c.w; S.m=d.x; S.ph=d.y; S.tear=d.z; S.near=d.w; S.cl=S_(s,4); a=S_(s,5); S.h=a.xyz; S.w=a.w; a=S_(s,6); S.go=a.w; S.tip=a.xyz; a=S_(s,7); S.stk=a.xyz; S.here=a.w; S.lit=S_(s,8).w;
  S.pull=${TEAR}*S.w*S.tear*(S.h.x>-.35?(S.h.x+.35)/1.35:0.); return S; }
vec3 air(vec3 p){ return p.x*WD+vec3(0,p.y,0)+p.z*SD; }
vec3 world(vec3 p){ return FOOT+air(p+uC.xyz); }
vec3 stalk(Seed S,float f){ f=max(f,0.); float x=S.h.x+${BEND}*S.w*f*sqrt(f), r=${ROOT}.+(S.hub-${ROOT}.)*f; return vec3(x,S.h.yz)*(r*(1.+S.w*f*(S.h.x<0.?${FOLD}*S.h.x:0.)+S.pull*f*f)/length(vec3(x,S.h.yz))); }
vec3 fly(Seed S,vec3 p){ p.x+=S.cl.x*S.go; p.y+=S.cl.z*S.go+2.4*S.go*sin(uC.w*.9+S.ph+p.x*.05); p.z+=S.cl.w*S.go; return p; }
// the stalk as it stands in the globe
vec3 held(Seed S,float f){ return world(stalk(S,f))+mix(mix(uBase,S.stk,clamp(f*1.5,0.,1.)),S.tip,S.go>0.?0.:smoothstep(.72,1.,f)); }
// the stalk of a seed on its way: shorter, its fruit hanging back and down
vec3 loose(Seed S,float f){ vec3 e=stalk(S,1.), r=stalk(S,0.)-e; float k=mix(1.,15./length(r),smoothstep(0.,.35,S.go)), g=(1.-f)*(1.-f)*smoothstep(0.,.5,S.go); vec3 p=fly(S,e)+(stalk(S,f)-e)*k; p.y-=4.6*g; p.z+=2.2*g*sin(uC.w*.8+S.ph); return world(p)+S.tip; }
vec3 body(Seed S,float f){ return S.go>0.?loose(S,f):held(S,f); }
// a hair of the tuft. a: its place round the tuft in turns, l: 0 to 1 along it, o: how much steeper it stands than the lit ones
vec3 hair(Seed S,float a,float l,float len,float o){ float A=S.spin+a*6.2831853, op=S.open+o; vec3 v=S.d*cos(op)+(S.e1*cos(A)+S.e2*sin(A))*sin(op); vec3 r=vec3(v.x*uTilt.x+v.y*uTilt.y,v.y*uTilt.x-v.x*uTilt.y,v.z);
  float q=l*len, sf=sqrt(max(1e-6,1.-r.x*r.x)), tn=1.15*S.w*(.12+.88*q*q)*sf, si=sin(tn)/sf, m2=cos(tn)-r.x*si, L=6.4*q*(1.+.9*S.pull); vec3 p=stalk(S,1.)+vec3(r.x*m2+si,r.yz*m2)*L;
  float k=fract(a)*S.m; int M=int(S.m+.5), i=min(int(k),M-1); vec3 off=mix(S_(S.id,8+i).xyz,S_(S.id,8+(i+1>=M?0:i+1)).xyz,k-float(i)); return world(fly(S,p))+S.tip+off*q; }
float ppm(vec4 p){ return uPpm/max(p.w,.5); }`;
const PEN = `
out vec2 vY; out vec4 vC; out float vL;
// a point of a stroke: P on it, Q a little further, w half its width in pixels
void pen(vec3 P,vec3 Q,float side,float w){ vec4 p=uVP*vec4(P,1.), q=uVP*vec4(Q,1.); vec2 d=(q.xy*p.w-p.xy*q.w)*uRes; float l=length(d); vec2 n=l>1e-6?vec2(-d.y,d.x)/l:vec2(0,1); vY=vec2(side*(w+.8),w); vL=dot(n,normalize(vec2(-.8,.6))); gl_Position=p; gl_Position.xy+=n*vY.x/uRes*2.*p.w; }
vec3 depthInk(float near,float wind){ vec3 c=mix(mix(vec3(.060,.105,.235),vec3(.250,.360,.570),smoothstep(.05,.55,near)),vec3(.640,.705,.800),smoothstep(.45,1.,near)); return mix(c,c*vec3(.72,.98,1.20)+vec3(0,.012,.05),wind); }`;
const INK_FS = (NOISE) => `${HEAD(NOISE)} in vec2 vY; in vec4 vC; in float vL; out vec4 o;
void main(){ float y=vY.x,w=vY.y, a=clamp(min(w,y+.5)-max(-w,y-.5),0.,1.)*vC.a; if(a<.004) discard; vec3 c=vC.rgb; float t=y/max(w,.01)*(vL<0.?-1.:1.); c=mix(c,mix(c*vec3(.42,.47,.62),c,smoothstep(-.18-.5/max(w,.5),-.18+.5/max(w,.5),t)),smoothstep(1.1,2.2,w)); o=vec4(c*a,a); }`;

const STALK_VS = (N) => `${HEAD(N)} ${POSE} ${PEN} uniform float uPart; uniform vec2 uHalf;
void main(){ Seed S=seedAt(int(S_(gl_InstanceID,15).x)); float f=float(gl_VertexID>>1)/18., sd=float(gl_VertexID&1)*2.-1., r=hh(float(S.id)), g=clamp(((uK*S.here)-.08-.22*r)/.34,0.,1.), front=S.go>0.?1.:smoothstep(-.02,.02,S.h.x*0.+S_(gl_InstanceID,15).y-.5);
  if(uHalf.x!=S_(gl_InstanceID,15).y||(uPart>.5&&S.go<=0.)||g<=0.){ gl_Position=vec4(9.); return; }
  bool free=uPart>.5; f*=g; vec3 P=free?loose(S,f):held(S,f), Q=free?loose(S,f+.02):held(S,f+.02); vec4 p=uVP*vec4(P,1.); float m=ppm(p), near=free?max(S.near,.85*smoothstep(0.,.3,S.go)):S.near;
  float leave=free?1.:1.-.80*smoothstep(0.,.25,S.go), w=max(mix(.17,.085,f)*m,mix(.62,1.22,near)*uU*mix(1.,.72,f))*.5*(.82+.36*vn(vec2(f*7.,float(S.id)*3.1+uSeed*.9)));
  w*=mix(1.,smoothstep(0.,.08,g-f+.001),step(g,.999)); vec3 c=mix(depthInk(near,smoothstep(.1,-.8,S.h.x)),vec3(.74,.62,.46)*mix(.30,1.,near),.62*smoothstep(.62,.0,f)); vC=vec4(c,mix(.62,.92,near)*leave*S.lit*smoothstep(1.5,5.,p.w)); pen(P,Q,sd,w); }`;
const HAIR_VS = (N) => `${HEAD(N)} ${POSE} ${PEN} uniform vec2 uHalf;
void main(){ int k=gl_InstanceID/${FIL}; vec4 O=S_(k,15); Seed S=seedAt(int(O.x)); float i=float(gl_InstanceID%${FIL}), per=floor(${FIL}./S.m), t=float(gl_VertexID>>1)/${SEGS}., sd=float(gl_VertexID&1)*2.-1., id=float(S.id)*57.+i, r=hh(float(S.id)), g=clamp(((uK*S.here)-.36-.24*r-.08*hh(id))/.30,0.,1.);
  if(uHalf.x!=O.y||i>=per*S.m||g<=0.){ gl_Position=vec4(9.); return; }
  bool lit=mod(i,per)<.5; float a=(i+(lit?0.:(hh(id+3.)-.5)*.75))/(per*S.m), len=lit?1.05:mix(.70,1.06,hh(id+7.)), o=lit?0.:(hh(id+11.)-.62)*.42; t=g*(1.-pow(1.-t,1.6)); /* closer points where it bends most */
  vec3 P=hair(S,a,t,len,o), Q=hair(S,a,t+.03,len,o); vec4 p=uVP*vec4(P,1.); float m=ppm(p), near=mix(S.near,max(S.near,.9),smoothstep(0.,.3,S.go)), taper=pow(max(0.,1.-t/max(g,.01)),.55);
  float w=max(.052*m,(lit?mix(.55,1.18,near):mix(.34,.74,near))*uU)*.5*taper*(.8+.4*vn(vec2(t*4.,id+uSeed*.7)))+.04; vec3 c=depthInk(near*(lit?1.:.86),smoothstep(.1,-.8,S.h.x)); vC=vec4(c,(lit?.95:.62)*mix(.55,1.,near)*S.lit*smoothstep(1.5,5.,p.w)); pen(P,Q,sd,w); }`;
// tiny side hairs, only on seeds that come close
const BARB_VS = (N) => `${HEAD(N)} ${POSE} ${PEN} uniform float uOne;
void main(){ Seed S=seedAt(int(uOne)); float n=float(gl_InstanceID), i=mod(n,${FIL}.), j=floor(n/${FIL}.), per=floor(${FIL}./S.m), t=float(gl_VertexID>>1)/3., sd=float(gl_VertexID&1)*2.-1., id=float(S.id)*57.+i, r=hh(float(S.id)), g=clamp(((uK*S.here)-.7-.2*r)/.1,0.,1.); if(i>=per*S.m||g<=0.){ gl_Position=vec4(9.); return; }
  bool lit=mod(i,per)<.5; float a=(i+(lit?0.:(hh(id+3.)-.5)*.75))/(per*S.m), len=lit?1.05:mix(.70,1.06,hh(id+7.)), o=lit?0.:(hh(id+11.)-.62)*.42, l=.16+.78*(j+hh(id+j*5.)*.8)/26.; vec3 B=hair(S,a,l,len,o), D=normalize(hair(S,a,l+.03,len,o)-B), X=normalize(cross(D,uEye-B))*(mod(j,2.)*2.-1.);
  vec3 dir=normalize(D*1.25+X*.42)*mix(.20,.40,hh(id+j*9.))*(1.-.45*l); vec3 P=B+dir*t*g; vec4 p=uVP*vec4(P,1.); float m=ppm(p), z=smoothstep(22.,55.,m/uU); vC=vec4(depthInk(.80,.35),.40*z*S.lit); pen(P,P+dir*.1,sd,max(.016*m,.45*uU)*.5*(1.-t*.8)*step(.001,z)); }`;
// the umbrella: a breath of flat tone between the hairs
const TONE_VS = (N) => `${HEAD(N)} ${POSE} uniform vec2 uHalf; out vec3 vT; out vec4 vC;
void main(){ int k=gl_InstanceID/42; vec4 O=S_(k,15); Seed S=seedAt(int(O.x)); float i=float(gl_InstanceID%42), v=float(gl_VertexID>>1)/18., e=float(gl_VertexID&1), a=(i+e)/42.; if(uHalf.x!=O.y||(uK*S.here)<.5){ gl_Position=vec4(9.); return; } vec3 P=hair(S,a-step(1.,a),v,.98,-.05); gl_Position=uVP*vec4(P,1.); float near=mix(S.near,max(S.near,.9),smoothstep(0.,.3,S.go)); vT=vec3(a*14.,v,hh(float(S.id))); float A=S.spin+a*6.2831853; vec3 q=S.e1*cos(A)+S.e2*sin(A);
  float up=dot(vec3(q.x*uTilt.x+q.y*uTilt.y,q.y*uTilt.x-q.x*uTilt.y,q.z),normalize(vec3(-.45,.85,.2))); vC=vec4(up,near,smoothstep(.1,-.8,S.h.x),S.lit*smoothstep(.55,1.,S.here)*smoothstep(2.,8.,gl_Position.w)); }`;
const TONE_FS = (N) => `${HEAD(N)} in vec3 vT; in vec4 vC; out vec4 o;
void main(){ float sx=vT.x*3., si=floor(sx), tr=1.-abs(fract(sx)-.5)*2., fr=(.30+.62*h1(vec2(si,floor(vT.z*90.))))*(.42+.58*tr)+.10*tr, e=clamp(fwidth(vT.y-fr),1e-4,.2), in0=smoothstep(e,-e,vT.y-fr), l=max(fwidth(vC.x),1e-4), up=smoothstep(-l,l,vC.x+.05+.22*(h1(vec2(si,7.))-.5)); vec3 c=mix(vec3(.085,.135,.300),mix(vec3(.38,.50,.72),vec3(.32,.55,.84),vC.z),up*mix(.35,1.,vC.y)); float st=vn(vec2(vT.x*4.,vT.z*40.)); float a=in0*mix(.12,.24,vC.y)*(1.-.8*vT.y)*vC.w*smoothstep(-.05,.05,(uK-.62)/.38*1.1-st); if(a<.004) discard; o=vec4(c*a,a); }`;
// the fruit: a ribbed spindle at the foot of its stalk
const FRUIT_VS = (N) => `${HEAD(N)} ${POSE} uniform vec2 uHalf; out vec3 vX; out vec3 vI; flat out vec2 vH;
void main(){ vec4 O=S_(gl_InstanceID,15); Seed S=seedAt(int(O.x)); float t=float(gl_VertexID>>1)/12., sd=float(gl_VertexID&1)*2.-1., g=clamp(((uK*S.here)-.05-.2*hh(float(S.id)))/.2,0.,1.); if(uHalf.x!=O.y||g<=0.){ gl_Position=vec4(9.); return; } vec3 A=body(S,0.), T=normalize(body(S,.03)-A); vec3 P=A-T*4.1*(1.-t)*g; vec4 p=uVP*vec4(P,1.), q=uVP*vec4(P+T*.2,1.); vec2 d=(q.xy*p.w-p.xy*q.w)*uRes; d/=max(length(d),1e-6); vec2 n=vec2(-d.y,d.x);
  float m=ppm(p), w=(.60*pow(sin(3.14159*pow(clamp(t,0.,1.),.72)*.97+.05),.8)+.03)*m*.92+.25*uU; vX=vec3(sd*(w+1.),t,w); vH=vec2(dot(n,normalize(vec2(-.35,.94))),float(S.id)); vI=vec3(mix(S.near,1.,smoothstep(0.,.3,S.go)),m/uU,g*S.lit*smoothstep(1.5,5.,p.w)); gl_Position=p; gl_Position.xy+=n*vX.x/uRes*2.*p.w; }`;
const FRUIT_FS = (N) => `${HEAD(N)} in vec3 vX,vI; flat in vec2 vH; out vec4 o;
void main(){ float w=vX.z, x=vX.x/max(w,.3), t=vX.y, a=clamp(w+.5-abs(vX.x),0.,1.)*vI.z; if(a<.004) discard; float e=1./max(w,1.), th=asin(clamp(x,-1.,1.)), s=x*(vH.x<0.?-1.:1.)*abs(vH.x)*.8+.2*(vn(vec2(t*9.,vH.y))-.5); vec3 lit=vec3(.760,.640,.470), mid=vec3(.400,.300,.265), low=vec3(.115,.090,.155);
  vec3 c=mix(low,mid,smoothstep(-e,e,s+.42)); c=mix(c,lit,smoothstep(-e,e,s-.12)); float big=smoothstep(9.,22.,vI.y*.6), rib=th*2.55+.5, rg=max(fwidth(rib),1e-3); float line=smoothstep(.10+.12*vn(vec2(t*6.,floor(rib)+vH.y))+rg*.5,.02,abs(fract(rib)-.5))*smoothstep(.02,.2,t)*smoothstep(.98,.72,t)*big; c=mix(c,low*.6,line*.8);
  float col=floor(rib), tu=t*13.+mod(col,2.)*.5, td=length(vec2((fract(rib)-.5)*1.15,(fract(tu)-.5)*mix(.75,1.5,smoothstep(.5,0.,fract(tu))))), tg=max(length(vec2(dFdx(vX.y),dFdy(vX.y)))*13.,min(rg,1.)), tick=smoothstep(.30+tg*.6,.30-tg*.6,td)*smoothstep(.50,.60,t)*smoothstep(.97,.88,t)*big*smoothstep(.55,.2,tg)*step(.3,h1(vec2(floor(tu),col+vH.y))); c=mix(c,lit*1.12,tick*.6); c=mix(c,vec3(.040,.034,.085),smoothstep(max(1.,w-1.7*uU),w-.6*uU+.3,-vX.x*(vH.x<0.?-1.:1.))*step(1.5,w)); c=mix(c,vec3(.55,.72,.95),smoothstep(w-1.3*uU,w-.4*uU,vX.x*(vH.x<0.?-1.:1.))*step(3.,w)*.8);
  c=mix(mix(vec3(.040,.050,.120),c,.42),c,vI.x); o=vec4(c*a,a); }`;
// where stalk and tuft meet
const KNOT_VS = (N) => `${HEAD(N)} ${POSE} uniform vec2 uHalf; out vec3 vX; flat out vec2 vH;
void main(){ vec4 O=S_(gl_InstanceID,15); Seed S=seedAt(int(O.x)); if(uHalf.x!=O.y||(uK*S.here)<.4){ gl_Position=vec4(9.); return; } vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; vec4 p=uVP*vec4(S.go>0.?loose(S,1.):held(S,1.),1.); float r=max(.13*ppm(p),.8*uU); vX=vec3(q*(r+1.),r); vH=vec2(mix(S.near,1.,smoothstep(0.,.3,S.go)),S.lit*smoothstep(.4,.7,(uK*S.here))*smoothstep(1.5,5.,p.w)); gl_Position=p; gl_Position.xy+=vX.xy/uRes*2.*p.w; }`;
const KNOT_FS = (N) => `${HEAD(N)} in vec3 vX; flat in vec2 vH; out vec4 o; void main(){ float a=clamp(vX.z+.5-length(vX.xy),0.,1.)*vH.y; if(a<.004) discard; float s=dot(vX.xy,vec2(-.5,.86))/vX.z, e=.6/max(vX.z,1.); vec3 c=mix(vec3(.46,.48,.60),vec3(.90,.88,.84),smoothstep(-e,e,s+.2)); c*=mix(vec3(.18,.24,.42),vec3(1.),vH.x); o=vec4(c*a,a); }`;

// stem and hanging leaves: strips with their own coordinates
const STEM_VS = (N) => `${HEAD(N)} ${POSE} uniform vec4 uStem[65]; uniform float uLeaf; out vec4 vX; out vec2 vH;
vec3 leafAt(float s,float a){ float r=5.2+8.5*sin(s*1.9), y=${(-CORE - 1.4).toFixed(2)}-13.*s*s; vec3 v=vec3(cos(a)*r,y,sin(a)*r); return world(vec3(v.x*uTilt.x+v.y*uTilt.y,v.y*uTilt.x-v.x*uTilt.y,v.z))+uBase; }
void main(){ float sd=float(gl_VertexID&1)*2.-1.; vec4 p; vec2 n; float w; if(uLeaf<.5){ int i=min(gl_VertexID>>1,64); float s=float(i)/64.; vec4 A=uStem[i], B=uStem[min(i+1,64)], Z=uStem[max(i-1,0)]; p=uVP*vec4(A.xyz,1.); vec4 q=uVP*vec4(B.xyz,1.), z=uVP*vec4(Z.xyz,1.); vec2 d=normalize((q.xy/q.w-z.xy/z.w)*uRes); n=vec2(-d.y,d.x); w=(.86+.22*smoothstep(.12,0.,s)+.75*pow(smoothstep(.93,1.,s),2.))*ppm(p); vX=vec4(-sd*(w+1.),s*88.,w,uK*1.9-s); vH=vec2(0.); gl_Position=p; gl_Position.xy-=n*vX.x/uRes*2.*p.w; return; }
  float a=(float(gl_InstanceID)+.5)/${LEAVES}.*6.2831853, s=float(gl_VertexID>>1)/16.; vec3 P=leafAt(s,a), T=normalize(leafAt(s+.02,a)-P), W=normalize(vec3(-sin(a),0,cos(a))); vec3 X=air(vec3(W.x*uTilt.x,-W.x*uTilt.y,W.z)); w=1.45*pow(sin(3.14159*pow(clamp(s*.94+.06,0.,1.),.75)),.8); p=uVP*vec4(P,1.); float m=ppm(p); P+=X*sd*(w+.8/m); vec3 N=cross(X,T); float f=dot(N,uEye-P)<0.?-1.:1.; vX=vec4(sd*(w+.8/m)*m,s*17.,w*m,clamp(uK*2.4-.3-s,-1.,1.)); vH=vec2(dot(N*f,normalize(vec3(-.35,.75,.5))),dot(leafAt(.6,a)-(FOOT+air(uC.xyz)),uEye-P)); gl_Position=uVP*vec4(P,1.); }`;
const STEM_FS = (N) => `${HEAD(N)} in vec4 vX; in vec2 vH; uniform float uLeaf; out vec4 o;
void main(){ float w=max(vX.z,.05), a=clamp(w+.5-abs(vX.x),0.,1.)*smoothstep(-.01,.02,vX.w); if(uLeaf>.5&&(vH.y<0.)!=(uLeaf>1.5)) discard; if(a<.004) discard; float x=vX.x/w, e=.7/max(w,1.), y=vX.y; float n=vn(vec2(y*.55,3.+uLeaf))-.5; vec3 c;
  if(uLeaf<.5){ float id=floor(y/1.15), t=fract(y/1.15+x*.18), r=h1(vec2(id,2.)), reach=.10+.62*r*r; float h=x-(.12+n*.25); /* right side is away from the wind */ vec3 lit=vec3(.375,.385,.300), mid=vec3(.205,.232,.235), low=vec3(.052,.070,.125);
    float g=max(fwidth(y/1.15),1e-3), hatch=smoothstep(.20+g,.20-g,abs(t-.5))*step(h,0.)*smoothstep(-reach-.05,-reach+.12,h)*smoothstep(.55,.25,g); c=mix(lit,mid,smoothstep(-e,e,x+.38+n*.3)); c=mix(c,low,smoothstep(-e,e,h)); c=mix(c,low,hatch*.75); float f=x+.12-n*.5; c=mix(c,mid*.6,smoothstep(.65*uU/w+e*.5,.0,abs(f))*step(.35,vn(vec2(y*.13,9.)))*.7);
    c=mix(c,vec3(.42,.62,.88),smoothstep(-w+1.5*uU+.5,-w+1.5*uU-.5,vX.x)*(.55+.45*vn(vec2(y*.25,1.)))); float up=smoothstep(0.,60.,y); c*=mix(vec3(.42,.50,.72),vec3(1.),up); c=mix(c,vec3(.10,.07,.09),smoothstep(82.,88.,y+n*4.+3.*x)*.6); a*=smoothstep(-.6,1.6,y+n*2.); }
  else { float up=smoothstep(-e,e,vH.x-.12+x*.16); c=mix(vec3(.050,.066,.120),mix(vec3(.150,.170,.180),vec3(.330,.335,.265),step(.45,vH.x+n*.2)),up); float g=max(fwidth(x),1e-3); c=mix(c,vec3(.03,.035,.08),smoothstep(.9*uU/w+g*.5,.0,abs(x))*.75*smoothstep(17.,9.,y)); c=mix(c,vec3(.34,.48,.66),smoothstep(-w+1.*uU+.5,-w+1.*uU-.5,vX.x)*.7); if(uLeaf>1.5) c*=vec3(.55,.60,.75); }
  float st=vn(vec2(y*1.7,x*1.5+7.)); a*=max(smoothstep(-.05,.05,uK*2.2-.5-st),.8*smoothstep(1.6*uU+.5,1.6*uU-.5,w-abs(vX.x))); a*=uLit; if(a<.004) discard; o=vec4(c*a,a); }`;

// the core: a ball met by the eye's own ray; tone in three flats, hatching that runs round it
const CORE_VS = `#version 300 es
precision highp float; uniform mat4 uVP; uniform vec3 uAt,uEye; out vec3 vP; void main(){ vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; vec3 z=normalize(uEye-uAt), x=normalize(cross(vec3(0,1,0),z)), y=cross(z,x); vP=uAt+(x*q.x+y*q.y)*9.; gl_Position=uVP*vec4(vP,1.); }`;
const TURN = `vec3 inward(vec3 n){ float a=dot(n,${vec(WD)}), c=dot(n,${vec(SD)}); return vec3(a*uTilt.x-n.y*uTilt.y,n.y*uTilt.x+a*uTilt.y,c); }`;
const CORE_FS = (N) => `${HEAD(N)} in vec3 vP; uniform vec3 uAt,uEye,uTilt; out vec4 o; ${TURN}
float strokes(float q,float al,float d){ float id=floor(q), w=clamp(d+(vn(vec2(id*7.13,al))-.5)*.45*smoothstep(0.,.1,d),0.,1.), t=abs(fract(q)-.5)*2., g=max(fwidth(q)*2.,1e-4); return w<=.02?0.:mix(smoothstep(t-g*.7,t+g*.7,w*1.04),w,smoothstep(.8,1.5,g)); }
void main(){ const float R=${(CORE - .1).toFixed(2)}; vec3 d=normalize(vP-uEye), m=uEye-uAt; float b=dot(m,d), near=length(m+d*-b), px=length(dFdx(vP)); float a=clamp((R-near)/px+.5,0.,1.); if(a<=0.) discard; float h=sqrt(max(0.,R*R-near*near)); vec3 n=normalize(m+d*(-b-h)), l=inward(n);
  float lat=acos(clamp(l.y,-1.,1.)), lon=atan(l.z,l.x), key=dot(n,normalize(vec3(-.38,.74,.56)))+.16*(vn(vec2(lon*3.,lat*5.))-.5), e=px/R*1.2; float q=lat*R/.62+.5*sin(lon*3.); vec3 lit=vec3(.735,.560,.360), mid=vec3(.415,.275,.215), low=vec3(.150,.095,.145), deep=vec3(.050,.040,.095);
  vec3 c=mix(mid,lit,smoothstep(-e,e,key-.56)); c=mix(c,mid,strokes(q,lon*3.,.75*smoothstep(.86,.50,key))); c=mix(c,low,smoothstep(e,-e,key-.12)); c=mix(c,low,strokes(q+.5,lon*3.+4.,.8*smoothstep(.42,.08,key))); c=mix(c,deep,strokes(q,lon*3.+9.,.9*smoothstep(.10,-.45,key)));
  float fr=1.-dot(n,-d), wind=dot(n,normalize(vec3(-.95,.25,-.1))); c=mix(c,vec3(.50,.68,.92),smoothstep(-.03,.03,fr-.70+.08*(vn(vec2(lat*9.,2.))-.5))*smoothstep(.35,.55,wind)*.85); c=mix(c,deep,smoothstep(1.8*uU+.5,1.8*uU-.5,(R-near)/px)*smoothstep(.1,-.3,wind)*.8);
  float st=vn(vec2(q*.6,lon*2.+30.)); a*=smoothstep(-.05,.05,uK*2.6-.25-st*.9-(.5-.5*key)); a*=uLit; if(a<.004) discard; o=vec4(c*a,a); }`;
// the seat of every fruit, as a short pen mark on the ball
const PIT_VS = (N) => `${HEAD(N)} ${POSE} uniform vec3 uAt; out vec2 vQ; out vec3 vI; void main(){ float j=float(gl_InstanceID), b=1.-2.*(j+.5)/${PITS}., r=sqrt(1.-b*b), a=j*2.39996+1.; vec3 l=vec3(cos(a)*r,b,sin(a)*r), n=air(vec3(l.x*uTilt.x+l.y*uTilt.y,l.y*uTilt.x-l.x*uTilt.y,l.z)), x=normalize(cross(n,vec3(.38,.74,-.3))), y=cross(n,x); vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; vec3 P=uAt+n*${CORE.toFixed(2)}+(x*q.x+y*q.y)*.52; vQ=q*1.15; vec3 V=normalize(uEye-P); vI=vec3(smoothstep(.10,.35,dot(n,V)),dot(n,normalize(vec3(-.38,.74,.56))),hh(j)); gl_Position=uVP*vec4(P,1.); }`;
const PIT_FS = (N) => `${HEAD(N)} in vec2 vQ; in vec3 vI; out vec4 o; void main(){ float r=length(vQ*vec2(1.,1.25)), g=max(fwidth(r),1e-3); float dk=smoothstep(g,-g,r-.78)*smoothstep(-g,g,length(vQ*vec2(1.,1.25)-vec2(0.,-.42*sign(vQ.y+9.)))-.70), li=smoothstep(g,-g,r-1.)*smoothstep(-g,g,r-.80)*step(vQ.y,-.1); vec3 c=mix(vec3(.075,.045,.095),vec3(.96,.76,.48)*(.35+.65*smoothstep(0.,.5,vI.y)),li*(1.-dk)); float a=max(dk*.85,li*.55)*vI.x*smoothstep(vI.z*.5+.2,vI.z*.5+.35,uK)*uLit; if(a<.004) discard; o=vec4(c*a,a); }`;
// the way a seed has come: one long stroke
const WAY_VS = (N) => `${HEAD(N)} uniform mat4 uVP; uniform highp sampler2D uWay; uniform float uPpm; ${PEN} void main(){ int i=min(gl_VertexID>>1,${TP - 2}); vec4 A=texelFetch(uWay,ivec2(i,gl_InstanceID),0), B=texelFetch(uWay,ivec2(i+1,gl_InstanceID),0); float t=float(i)/${TP - 2}., sd=float(gl_VertexID&1)*2.-1., r=hh(float(gl_InstanceID)*3.7); vec4 p=uVP*vec4(A.xyz,1.); float w=min(max(.22*uPpm/max(p.w,.5),2.1*uU),3.4*uU)*.5*pow(sin(3.14159*pow(t,.62)),1.2)*(.75+.5*r)*(.9+.2*vn(vec2(t*5.,r*50.+uSeed*.6))); vC=vec4(mix(vec3(.66,.80,.98),vec3(.24,.42,.74),t),A.w*uK*smoothstep(4.,16.,p.w)*.80); pen(A.xyz,B.xyz,sd,w); }`;
const PUT_FS = `#version 300 es
precision highp float; in vec2 vUv; uniform sampler2D uLay,uSite,uRaw; out vec4 o; void main(){ vec4 a=texture(uLay,vUv); if(a.a<=.002) discard; vec3 c=a.rgb/a.a, li=max(texture(uSite,vUv).rgb-texture(uRaw,vUv).rgb,0.); c=min(c+c*li*.7,1.); o=vec4((1.-(1.-c)*(1.-li))*a.a,a.a); }`;

export async function create(gl, { w, h, site, noise }) {
  const n = site.n, [mod, bin, ...P] = await Promise.all([
    expose('parts/seedhead.js', [['open = 1.12 + (R() - 0.5) * 0.12, r0 = CORE + 3.4;', 'open = 1.12 + (R() - 0.5) * 0.12, r0 = CORE + 3.4; (__peek.frame ||= [])[s] = { e1, e2, spin, open, m: p.m, q: p.q };'], ['const el = 1 / Math.hypot(ea, eb, ec);', 'const el = 1 / Math.hypot(ea, eb, ec); Object.assign(__peek, { cA, cB, cC, cs, sn, sideTop });'], ["return { name: 'seedhead', count: n,", "Object.assign(__peek, { look, lean, sway, gust, sd, hub, xi, ph, late, tear, clump, hx, sw, away, stemA, stemB, own, q, len, depth, HIT }); return { name: 'seedhead', count: n,"]]),
    fetch(`/site/data/show-${n}.bin`).then((r) => r.arrayBuffer()),
    ...[[STALK_VS, INK_FS], [HAIR_VS, INK_FS], [BARB_VS, INK_FS], [TONE_VS, TONE_FS], [FRUIT_VS, FRUIT_FS], [KNOT_VS, KNOT_FS], [STEM_VS, STEM_FS], [() => CORE_VS, CORE_FS], [PIT_VS, PIT_FS], [WAY_VS, INK_FS]].map(([v, f], i) => program(gl, v(noise), f(noise), 'clock ' + i)), program(gl, FULL_VS, PUT_FS, 'clock put')]);
  const [stalks, hairs, barbs, tones, fruits, knots, stems, core, pits, ways, put] = P, fig = mod.build(n, 1), W = mod.peek, seeds = fig.info.seeds, seat = unpack(bin, n).perms.seedhead, kind = fig.kind, PP = new Float32Array(n * 3), GG = new Float32Array(n), empty = gl.createVertexArray(), lay = target(gl, w, h, { format: gl.RGBA8 });
  const data = new Float32Array(seeds * COLS * 4), way = new Float32Array(TRAILS * TP * 4), stem = new Float32Array(65 * 4), order = Array.from({ length: seeds }, (_, i) => i), far = new Float32Array(seeds), rayOf = new Int8Array(n).fill(-1), err = {};
  { const c = new Int32Array(seeds); for (let k = 0; k < n; k++) if (kind[k] === 4) { const s = W.own[k]; rayOf[k] = floor(c[s]++ / W.frame[s].q); } }
  const torn = []; for (let s = 0; s < seeds; s++) if (W.clump[s * 4]) torn.push(s);
  const set = (s, c, a, b, d, e) => { const o = (s * COLS + c) * 4; data[o] = a; data[o + 1] = b; data[o + 2] = d; data[o + 3] = e; };
  for (let s = 0; s < seeds; s++) { const f = W.frame[s]; set(s, 0, W.sd[s * 3], W.sd[s * 3 + 1], W.sd[s * 3 + 2], W.hub[s]); set(s, 1, ...f.e1, f.spin); set(s, 2, ...f.e2, f.open); set(s, 3, f.m, W.ph[s], W.tear[s], 0); set(s, 4, ...W.clump.subarray(s * 4, s * 4 + 4)); }
  const table = (cw, ch) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, cw, ch); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST); return t; }, DT = table(COLS, seeds), WT = table(TP, TRAILS);
  // which seeds leave a line behind: two from every clump that goes, the ones that go farthest
  const chosen = []; { const by = {}; for (let s = 0; s < seeds; s++) if (W.clump[s * 4]) (by[W.clump[s * 4 + 2]] ||= []).push(s); for (const g of Object.values(by)) chosen.push(...g.sort((a, b) => W.clump[b * 4] - W.clump[a * 4]).filter((_, i) => i % 3 === 0).slice(0, 2)); chosen.length = min(chosen.length, TRAILS); }
  // when the lamps of a torn seed are back in their place (seedhead.js: 21 s after they let go), or a little later if its drawing still crosses the wide view
  const homeAt = (s) => max(W.HIT + W.clump[s * 4 + 1] + 19.4, lane.has(s) ? 35.1 + .5 * rnd(s, 5) : 31 + 1.4 * rnd(s, 5));
  const model = [0, 0, 0], left = [0, 0, 0], rnd = (s, q) => { const x = sin(s * 91.7 + q * 37.3) * 4375.85; return x - floor(x); }, latch = (s, T) => ss5((T - W.HIT - W.clump[s * 4 + 1]) / 9);
  const tipN = new Float32Array(seeds), stkN = new Float32Array(seeds), rayN = new Float32Array(seeds * 7), coreOff = new Float32Array(3), stemOff = new Float32Array(BINS * 4), tmp = new Float32Array(BINS * 4), at = new Float32Array(3), q3 = [0, 0, 0];

  // where the site would have drone g without the step it takes along the bank's line of sight to keep clear of others
  const plain = (g, o) => { const e = 1 + W.depth[g]; for (let c = 0; c < 3; c++) o[c] = BANK[c] + (PP[g * 3 + c] - BANK[c]) / e; };
  function fit() {
    const now = site.now, I = site.inst; fig.pose(now.idle, clamp((now.clock - START) / 38), PP, GG, site.f.bank);
    tipN.fill(0); stkN.fill(0); rayN.fill(0); coreOff.fill(0); stemOff.fill(0); let cn = 0;
    for (let s = 0; s < seeds; s++) for (let c = 6; c < 15; c++) set(s, c, 0, 0, 0, 0);
    const add = (o, i, k) => { data[o] += (I[i * 16] - q3[0]) * k; data[o + 1] += (I[i * 16 + 1] - q3[1]) * k; data[o + 2] += (I[i * 16 + 2] - q3[2]) * k; };
    for (let i = 0; i < n; i++) { if (i === site.hero) continue; const g = seat[i], kd = kind[g], s = W.own[g]; plain(g, q3);
      if (kd === 4 || (kd === 3 && W.q[g] === 1)) { const k = kd === 4 ? 1 : 2; add((s * COLS + 6) * 4, i, k); tipN[s] += k; }
      else if (kd === 3) { add((s * COLS + 7) * 4, i, 1); stkN[s]++; }
      else if (kd === 1) { for (let c = 0; c < 3; c++) coreOff[c] += I[i * 16 + c] - q3[c]; cn++; }
      else if (kd === 0) { const x = W.q[g] * (BINS - 1), j = min(BINS - 2, floor(x)), f = x - j; for (let c = 0; c < 3; c++) { const v = I[i * 16 + c] - q3[c]; stemOff[j * 4 + c] += v * (1 - f); stemOff[j * 4 + 4 + c] += v * f; } stemOff[j * 4 + 3] += 1 - f; stemOff[j * 4 + 7] += f; } }
    for (let c = 0; c < 3; c++) coreOff[c] /= max(1, cn); for (let j = 0; j < BINS; j++) for (let c = 0; c < 3; c++) stemOff[j * 4 + c] /= max(.01, stemOff[j * 4 + 3]);
    for (let s = 0; s < seeds; s++) { const a = (s * COLS + 6) * 4, b = a + 4; for (let c = 0; c < 3; c++) { data[a + c] /= max(1, tipN[s]); data[b + c] /= max(1, stkN[s]); } }
    // what is left over, hair by hair, growing from the knot outward
    for (let i = 0; i < n; i++) { const g = seat[i], r = rayOf[g]; if (r < 0 || i === site.hero) continue; const s = W.own[g], o = (s * COLS + 8 + r) * 4, a = (s * COLS + 6) * 4, k = W.q[g]; plain(g, q3); for (let c = 0; c < 3; c++) data[o + c] += (I[i * 16 + c] - q3[c] - data[a + c]) * k; rayN[s * 7 + r] += k * k; }
    for (let s = 0; s < seeds; s++) for (let r = 0; r < W.frame[s].m; r++) { const o = (s * COLS + 8 + r) * 4, k = rayN[s * 7 + r] + .15; let l = 0; for (let c = 0; c < 3; c++) { data[o + c] /= k; l += data[o + c] ** 2; } l = sqrt(l); const lim = 2.2; if (l > lim) for (let c = 0; c < 3; c++) data[o + c] *= lim / l; }
  }
  // the knot of seed s at film second T after the start, without the small idle motion
  const LINE = (s, T, o, go) => { let A = 0, B = 0, f0 = 0; const st = 88 / 24; for (let k = 0; k <= 24; k++) { const v = k / 24, f = LEAN * W.look(W.lean, T - .9 * v) * v * (2 - v) - .05 * sin(v * 3.6); if (k) { A += sin((f + f0) / 2) * st; B += cos((f + f0) / 2) * st; } f0 = f; } A += sin(f0) * (CORE + 1.4); B += cos(f0) * (CORE + 1.4);
    const ti = LEAN * W.look(W.lean, T - 1.15) - .05 * sin(3.6), cs = cos(ti), sn = sin(ti), j = s * 3, da = W.sd[j] * cs + W.sd[j + 1] * sn, db = W.sd[j + 1] * cs - W.sd[j] * sn, dc = W.sd[j + 2], sw = W.look(W.sway, T - W.xi[s] / 20 - W.late[s]), x = da + BEND * sw, m = W.hub[s] * (1 + sw * (da < 0 ? FOLD * da : 0) + TEAR * sw * W.tear[s] * (da > -.35 ? (da + .35) / 1.35 : 0)) / hypot(x, db, dc), c = s * 4, g = go ?? gone(s, T);
    const a = x * m + A + W.clump[c] * g, b = db * m + B + W.clump[c + 2] * g, z = dc * m + W.clump[c + 3] * g; for (let i = 0; i < 3; i++) o[i] = FOOT[i] + a * WD[i] + z * SD[i]; o[1] += b; };
  const gone = (s, T) => { const at = W.HIT + W.clump[s * 4 + 1]; return ss5((T - at) / 9) - ss5((T - at - 8) / 13); };
  function trails() {
    const T = site.now.clock - START; let any = 0;
    chosen.forEach((s, r) => { const rate = (gone(s, T) - gone(s, T - .1)) / .1, on = ss(.03, .13, rate); any = max(any, on); const off = [0, 1, 2].map((c) => data[(s * COLS + 6) * 4 + c]);
const go = W.HIT + W.clump[s * 4 + 1], t0 = max(go + 1.2, T - 2.6), t1 = min(go + 8.8, T + 2.1), so = on * ss(.4, 2.2, t1 - t0), up = (r & 1 ? -1 : 1) * (6 + 2.4 * sin(r * 2.3));
      for (let k = 0; k < TP; k++) { const f = k / (TP - 1); LINE(s, t1 + (t0 - t1) * f, q3); q3[1] += up * (.55 + .45 * cos(f * 2.6 + r)); const b = (r * TP + k) * 4; for (let c = 0; c < 3; c++) way[b + c] = q3[c] + off[c]; way[b + 3] = so; } });
    return any;
  }
  const tex = (U, k, t, l) => { gl.activeTexture(gl.TEXTURE0 + k); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(l, k); };

  function draw({ k = 1, seed = 0, raw, to = null, lines = 1 }) {
    if (k <= 0 || site.now.clock - START > 39.6) return; fit(); const f = site.f, t = site.now.idle, T = site.now.clock - START, C = [W.cA, W.cB, W.cC]; let ex = f.eye[0] - FOOT[0], ey = f.eye[1] - FOOT[1] - W.cB, ez = f.eye[2] - FOOT[2], ea = ex * WD[0] + ez * WD[2] - W.cA, ec = ex * SD[0] + ez * SD[2] - W.cC; const l = 1 / hypot(ea, ey, ec); ea *= l; ey *= l; ec *= l;
    for (let s = 0; s < seeds; s++) { const j = s * 3, face = W.hx[j] * ea + W.hx[j + 1] * ey + W.hx[j + 2] * ec, go = W.clump[s * 4] && T <= homeAt(s) ? latch(s, T) : 0; far[s] = face + go * 2; set(s, 5, W.hx[j], W.hx[j + 1], W.hx[j + 2], W.sw[s]); data[(s * COLS + 3) * 4 + 3] = ss(-.95, .75, face); data[(s * COLS + 6) * 4 + 3] = go; }
    order.sort((a, b) => far[a] - far[b]); order.forEach((s, i) => { set(i, 15, s, far[s] > 0 ? 1 : 0, 0, 0); });
    const way0 = lines > 0 ? trails() : 0; fly(T, t); for (let c = 0; c < 3; c++) at[c] = FOOT[c] + C[0] * WD[c] + C[2] * SD[c] + (c === 1 ? C[1] : 0) + coreOff[c];
    for (let i = 0; i <= 64; i++) { const s = i / 64, x = s * (BINS - 1), j = min(BINS - 2, floor(x)), e = x - j, c2 = W.sideTop * s * s; for (let c = 0; c < 3; c++) stem[i * 4 + c] = FOOT[c] + W.stemA[i] * WD[c] + c2 * SD[c] + (c === 1 ? W.stemB[i] : 0) + stemOff[j * 4 + c] * (1 - e) + stemOff[j * 4 + 4 + c] * e; }
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, DT); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, COLS, seeds, gl.RGBA, gl.FLOAT, data); if (way0 > 0) { gl.bindTexture(gl.TEXTURE_2D, WT); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, TP, TRAILS, gl.RGBA, gl.FLOAT, way); }
    lay.bind(); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.bindVertexArray(empty); const ppm = f.proj[5] * h / 2;
    const use = (p, o = {}) => { const U = p.u; gl.useProgram(p.p); if (U.uS) tex(U, 0, DT, U.uS); if (U.uWay) tex(U, 0, WT, U.uWay); gl.uniformMatrix4fv(U.uVP, false, f.viewProj); if (U.uRes) gl.uniform2f(U.uRes, w, h); if (U.uU) gl.uniform1f(U.uU, h * .001); if (U.uSeed) gl.uniform1f(U.uSeed, (seed % 97) * 1.37); if (U.uK) gl.uniform1f(U.uK, k); if (U.uLit) gl.uniform1f(U.uLit, 1 - ss(.35, 1.25, T - 38)); if (U.uC) gl.uniform4f(U.uC, C[0], C[1], C[2], t); if (U.uTilt) gl.uniform3f(U.uTilt, W.cs, W.sn, 0); if (U.uEye) gl.uniform3fv(U.uEye, f.eye); if (U.uBase) gl.uniform3fv(U.uBase, coreOff); if (U.uPpm) gl.uniform1f(U.uPpm, ppm); if (U.uAt) gl.uniform3fv(U.uAt, at); if (U.uStem) gl.uniform4fv(U.uStem, stem); if (U.uHalf && o.half != null) gl.uniform2f(U.uHalf, o.half, 0); if (U.uPart) gl.uniform1f(U.uPart, o.part || 0); if (U.uLeaf) gl.uniform1f(U.uLeaf, o.leaf || 0); return U; }, strip = (v, c) => gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, v, c);
    const half = (x) => { use(stalks, { half: x }); strip(38, seeds); use(tones, { half: x }); strip(38, seeds * 42); use(fruits, { half: x }); strip(26, seeds); use(stalks, { half: x, part: 1 }); strip(38, seeds); use(hairs, { half: x }); strip((SEGS + 1) * 2, seeds * FIL); use(knots, { half: x }); strip(4, seeds); };
    half(0); if (way0 > 0) { use(ways); strip((TP - 1) * 2, chosen.length); }
    use(stems, { leaf: 2 }); strip(34, LEAVES); use(stems, { leaf: 0 }); strip(130, 1); use(core); strip(4, 1); use(pits); strip(4, PITS); use(stems, { leaf: 1 }); strip(34, LEAVES); half(1);
    // hairs on the hairs, for the seeds that come close
const V = f.viewProj, close = []; for (let s = 0; s < seeds; s++) { const p = knot(s, data[(s * COLS + 6) * 4 + 3], t), c = V[3] * p[0] + V[7] * p[1] + V[11] * p[2] + V[15], x = V[0] * p[0] + V[4] * p[1] + V[8] * p[2] + V[12], y = V[1] * p[0] + V[5] * p[1] + V[9] * p[2] + V[13]; if (c > 1 && ppm / c / (h * .001) > 21 && abs(x) < c * 1 + 24 && abs(y) < c * 1 + 24) close.push([c, s]); }
    close.sort((a, b) => a[0] - b[0]); for (const [, s] of close.slice(0, 14)) { const U = use(barbs); gl.uniform1f(U.uOne, s); strip(8, FIL * 26); } draw.near = close.length;
    gl.bindFramebuffer(gl.FRAMEBUFFER, to); gl.viewport(0, 0, w, h); gl.useProgram(put.p); tex(put.u, 0, lay.tex, put.u.uLay); tex(put.u, 1, site.tex, put.u.uSite); tex(put.u, 2, raw, put.u.uRaw); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.BLEND); gl.bindVertexArray(null); gl.activeTexture(gl.TEXTURE0);
  }
  // Where the site calls a clump back, only its lamps return. The drawn seed is let go there and sails on, some of them toward us,
  // until the wind has died; and when the site puts its lamps out, the drawing goes with them, seed by seed.
  // LANES: while the camera is back on the bank, some of them cross that wide view. x, y, z at film second 313 and metres a film second
  const LANES = [[-20, 27, -104, 4.4], [-42, 40, -140, 5.5], [70, 58, -185, 6.5], [-98, 62, -215, 7], [104, 84, -255, 7.5], [62, 30, -235, 6.5], [-74, 24, -190, 6], [140, 118, -290, 8], [8, 118, -200, 6.5]], lane = new Map([...torn].sort((a, b) => rnd(a, 2) - rnd(b, 2)).slice(0, LANES.length).map((s, i) => [s, LANES[i]]));
  draw.homes = () => torn.map((s) => +homeAt(s).toFixed(1));
  function fly(T, t) {
    const off = T - 38; for (let s = 0; s < seeds; s++) { const o = s * COLS * 4; data[o + 31] = 1; data[o + 35] = off > 0 ? 1 - ss(0, .55, off - .7 * rnd(s, 1)) : 1; }
    for (const s of torn) { const o = s * COLS * 4, T0 = W.HIT + W.clump[s * 4 + 1] + 8, u = T - T0 + 1.2; if (u <= 0) continue; const h = 1 - ss(0, 3, u), go = data[o + 27], home = homeAt(s); if (T > home) { data[o + 31] = clamp((T - home) / 1.3); continue; } // its lamps are back: drawn again in its place, from the stalk outward
      for (let c = 0; c < 3; c++) left[c] = data[o + 24 + c]; data[o + 24] = data[o + 25] = data[o + 26] = 0; const m = knot(s, go, t); for (let c = 0; c < 3; c++) model[c] = m[c];
      LINE(s, min(T, T0 - 1.2), q3, latch(s, min(T, T0 - 1.2))); const near = rnd(s, 2) ** 1.6, run = u, vx = mix(6.2, 1.2, near) * (.8 + .4 * rnd(s, 3)), vz = mix(-1.5, 11.5, near), bob = 2.6 * (sin(t * .8 + W.ph[s]) - sin((t - 0) * .8 + W.ph[s]) * h);
      q3[0] += vx * run; q3[1] += (rnd(s, 4) - .62) * 1.9 * run * mix(1, 1.5, near) + bob; q3[2] += vz * run + vx * .24 * run; const w = 1 - h; for (let c = 0; c < 3; c++) data[o + 24 + c] = left[c] * h + (q3[c] - model[c]) * w; for (let q = 8; q < 15; q++) for (let c = 0; c < 3; c++) data[o + q * 4 + c] *= h;
      const L = lane.get(s); data[o + 31] = 1; data[o + 35] *= 1 - ss(home - 3, home - .1, T); if (L) { data[o + 35] *= max(1 - ss(23.6, 25, T - .8 * rnd(s, 6)), ss(26.6, 28.4, T - rnd(s, 6))); if (T > 25.8) { q3[0] = L[0] + L[3] * (T - 32); q3[1] = L[1] + .25 * (T - 32) + bob * .5; q3[2] = L[2] + .5 * (T - 32); for (let c = 0; c < 3; c++) data[o + 24 + c] = q3[c] - model[c]; } }
      const e = site.f.eye, d = hypot(q3[0] - e[0] - 5, q3[1] - e[1], q3[2] - e[2]), wide = ss(25, 27, T); data[o + 35] *= mix(1, ss(mix(9, 36, wide), mix(17, 56, wide), d), w); } // never a bar across the lens
  }
  // the same knot as in the shader, for one seed
  const kn = [0, 0, 0]; function knot(s, go, t) { const j = s * 3, w0 = W.sw[s], da = W.hx[j], db = W.hx[j + 1], dc = W.hx[j + 2], x = da + BEND * w0, m = W.hub[s] * (1 + w0 * (da < 0 ? FOLD * da : 0) + TEAR * w0 * W.tear[s] * (da > -.35 ? (da + .35) / 1.35 : 0)) / hypot(x, db, dc), c = s * 4, a = x * m + W.clump[c] * go, b = db * m + W.clump[c + 2] * go + 2.4 * go * sin(t * .9 + W.ph[s] + a * .05), z = dc * m + W.clump[c + 3] * go; for (let i = 0; i < 3; i++) kn[i] = FOOT[i] + (a + W.cA) * WD[i] + (z + W.cC) * SD[i] + (i === 1 ? b + W.cB : 0) + data[(s * COLS + 6) * 4 + i]; return kn; }
  // how far the drones are from what is drawn: [mean metres, 95th percentile] for the stem, core, stalks and tufts
  draw.check = () => { fit(); const E = { stem: [], core: [], stalk: [], tuft: [] }, I = site.inst; for (let i = 0; i < n; i++) { if (i === site.hero) continue; const g = seat[i], kd = kind[g], s = W.own[g], f = W.q[g]; if (kd === 2) continue; plain(g, q3); const go = W.clump[s * 4] ? W.away[s] : 0, o = (s * COLS + 6) * 4; for (let c = 0; c < 3; c++) { let off; if (kd === 1) off = coreOff[c]; else if (kd === 0) { const x = f * (BINS - 1), j = min(BINS - 2, floor(x)); off = stemOff[j * 4 + c] * (1 - x + j) + stemOff[j * 4 + 4 + c] * (x - j); } else if (kd === 4) off = data[o + c] + data[(s * COLS + 8 + rayOf[g]) * 4 + c] * f; else { const b = clamp(f * 1.5); off = coreOff[c] * (1 - b) + data[o + 4 + c] * b; off += (data[o + c] - off) * (f === 1 ? 1 : go > 0 ? 0 : ss(.72, 1, f)); } q3[c] = I[i * 16 + c] - q3[c] - off; }
      // across the line of sight too: that is what the picture shows
      const e = hypot(...q3), v = [0, 1, 2].map((c) => I[i * 16 + c] - site.f.eye[c]), L = hypot(...v), al = (q3[0] * v[0] + q3[1] * v[1] + q3[2] * v[2]) / L; E[['stem', 'core', '', 'stalk', 'tuft'][kd]].push([e, sqrt(max(0, e * e - al * al))]); }
    return Object.fromEntries(Object.entries(E).map(([k, v]) => { const m = (j) => +(v.reduce((a, b) => a + b[j], 0) / v.length).toFixed(2), p = v.map((x) => x[1]).sort((a, b) => a - b); return [k, { inSpace: m(0), inPicture: m(1), p95: +p[floor(p.length * .95)].toFixed(2) }]; })); };
  return draw;
}

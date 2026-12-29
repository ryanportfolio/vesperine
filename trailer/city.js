// The far shore, drawn: the site's own city mesh, its cables and its windows, with a pen and flat night paint. Contours are the real edges of
// the real walls, so nothing is searched for in the picture and nothing crawls. Behind the show, darker and calmer than it.
// And its life, which also works without the drawing: a lit train on the bridge, windows and lamps that answer the show, gulls the splash startles.
import { buildCity } from '/site/js/parts/city.js';
import { AIR, hour } from '/site/js/parts/air.js';
import { program, target, m4, rng, FULL_VS } from '/site/js/parts/gl.js';
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

// What every pass shares: the evening's air in the picture's own tones, and how far a place has been drawn.
// uFront: x, z of the event, radius reached (under 0: everywhere at once), how wide the drawn ring is (0: it stays)
const COMMON = (NOISE) => `#version 300 es
precision highp float; precision highp int; ${NOISE} ${AIR} uniform vec3 uEye; uniform vec2 uRes; uniform float uPx,uSeed,uK; uniform vec4 uFront,uLight; uniform vec4 uBin[32]; uniform float uGlow,uDark,uMid; uniform vec3 uLightC; float u;
vec3 tm(vec3 x){ x*=.8; x=clamp(x*(2.51*x+.03)/(x*(2.43*x+.59)+.14),0.,1.); return mix(x*12.92,1.055*pow(x,vec3(1./2.4))-.055,step(.0031308,x)); }
vec3 air(vec3 c,vec3 P,float k){ vec3 e=P-uEye; float t=length(e),a=1.-exp(-t*.00036); a=min(.93,a*k+(.09+.13*(1.-uHour)*(1.-uHour))*exp(-max(P.y,0.)/9.)); return mix(c,tm(hazeColor(e/t)),a); }
float reach(vec3 P,float s){ float k=uK; if(uFront.z<0.) return clamp(k*1.3-s*.3,0.,1.); float d=min(distance(P.xz,uFront.xy),1250.)+s*70.; k*=clamp((uFront.z-d)/150.,0.,1.); if(uFront.w>0.) k*=1.-clamp((uFront.z-d-uFront.w)/190.,0.,1.); return k; }
// the light of the show as it stands over this part of the shore, seen from where we are: colour, strength
vec4 above(vec3 P){ float a=clamp(atan(P.x-uEye.x,uEye.z-P.z)/2.5+.5,0.,.9999)*32.-.5,i=floor(a); return mix(uBin[int(clamp(i,0.,31.))],uBin[int(clamp(i+1.,0.,31.))],a-i); }
// how far the lights of a district have gone out: the outer ones first, closing in on uMid, the place on the shore the last lamp stands before
float out1(vec3 P,float j){ if(uDark<=0.) return 0.; float x=uEye.x+(P.x-uEye.x)*(uEye.z+900.)/max(uEye.z-P.z,1.),q=clamp(abs(x-uMid)/1050.,0.,1.),t=(1.-q)*.64+.24*j; /* j: every window has its own moment, so the edge is never a line */ return smoothstep(t,t+.12,uDark); }
// on the water the districts have no walls between them: the dark comes in over a wide, ragged seam that follows the ripples
float outSea(vec3 P){ if(uDark<=0.) return 0.; float x=uEye.x+(P.x-uEye.x)*(uEye.z+900.)/max(uEye.z-P.z,1.), y=log(max(uEye.z-P.z,1.))*34.; x+=(vn(vec2(x*.012,y))-.5)*190.+(vn(vec2(x*.05,y*2.7))-.5)*70.; float q=clamp(abs(x-uMid)/1050.,0.,1.),t=(1.-q)*.64; return smoothstep(t-.02,t+.28,uDark); }
float shine(vec3 P){ vec2 d=(P.xz-uLight.xz)*vec2(1.,.24); return uLight.w*exp(-dot(d,d)/(330.*330.)); }
float mass(float z){ return smoothstep(-1030.,-1042.,z)+smoothstep(-1152.,-1168.,z)+smoothstep(-1385.,-1415.,z); }
float dusky(){ return pow(1.-uHour,1.3); }
float shard(vec3 P,vec2 q,float own){ return step(58.+44.*fract(own*5.3)+abs(P.x-uLight.x)*.03,P.y-q.x*1.15); }
float band(float px){ return clamp(px+.5,0.,1.); }`;

const WALL_VS = (C) => `${C}
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec2 aU; layout(location=3) in vec4 aM; layout(location=4) in vec4 aK; uniform mat4 uVP;
out vec3 vP,vN; out vec2 vU; out float vL; flat out vec4 vK; flat out vec3 vM; void main(){ vP=aP; vN=aN; vU=aU; vM=vec3(aM.x/255.,aM.y,aM.z/255.); vL=aM.w/255.; vK=aK; gl_Position=uVP*vec4(aP,1.); }`;
const WALL_FS = (C) => `${C} in vec3 vP,vN; in vec2 vU; in float vL; flat in vec4 vK; flat in vec3 vM; out vec4 o;
float hatch(vec2 p,float w,float duty){ float l=log2(max(w*5.2*u/1.9,1e-3)),i=max(floor(l),0.),f=clamp(l-i,0.,1.),r=0.; for(int j=0;j<2;j++){ float S=1.9*exp2(i+float(j)),q=p.y/S+(vn(vec2(p.x/(S*7.),floor(p.y/S)))-.5)*.55,a=abs(fract(q)-.5)*S/w, d=duty*S*.5/w*(.55+.9*vn(vec2(p.x/(S*4.),floor(q)*3.7+vM.x*50.))); r+=(j==0?1.-f:f)*band(d-a)*step(.12,d); } return r; }
void main(){ if(vP.y<.02) discard; u=uRes.y*.001; vec3 e=vP-uEye; float t=length(e),far=step(2600.,length(vP.xz)); vec3 n=normalize(vN); int st=int(vM.y+.5); bool land=st==4;
 float k=reach(vP,vM.x*.8), kt=clamp((k-.22)/.50,0.,1.); float gone=out1(vP,.5); vec4 G=uGlow>0.?above(vP)*vec4(1.,1.,1.,uGlow):vec4(0.); if(kt<=0.&&gone<=0.&&(G.a<=.01||land)){ o=vec4(0.); return; } float mpp=t/uPx; vec2 q=vec2(land?vP.x:vU.x,land?vP.y:vU.y);
 vec3 L=uLight.xyz-vP; L/=length(L); float I=shine(vP), lay=mass(vP.z), own=fract(vM.x*17.3), brush=vn(q*vec2(.16,.021)+vM.x*37.)-.5, big=smoothstep(40.,70.,vU.y), D=dusky();
 // the mass: blue-black in front, a little more air in it with every street. Buildings of one row belong together
 vec3 c=mix(vec3(.013,.016,.038),vec3(.030,.040,.092),lay/3.)*(.86+.28*own); c=mix(c,vec3(.040,.026,.052),.45*D);
 if(land&&far>.5){ float h=vP.y+(vn(vec2(atan(vP.x,-vP.z)*90.,vM.x*9.))-.5)*30.; c=mix(vec3(.022,.028,.062),vec3(.030,.040,.084),smoothstep(-6.,6.,h-62.)); }
 c*=1.-.45*gone; vec3 ground=c, scratch=c+mix(vec3(.030,.044,.095),vec3(.062,.040,.060),D*.7);
 float lit=0.;
 if(!land){
  // dry brush, dragged once down a few of the great walls
  float dry=smoothstep(.60,.68,vn(vec2(vU.x*.10+own*40.,vU.y*.006)))*smoothstep(.38,.60,vn(vec2(vU.x*1.3+own*9.,vU.y*.05)))*smoothstep(12.,30.,vP.y); c=mix(c,scratch,dry*.55*step(.35,own)*(1.-gone));
  if(st>0){ vec2 cell=vec2(1.+vK.w*7.,2.5+vK.z*2.5), g=vU/cell, px=cell/mpp; float show=smoothstep(6.,11.,min(px.y,px.x*1.4)/u); if(show>0.){ vec2 f=abs(fract(g)-.5), wob=vec2(vn(floor(g)*1.7+vM.x*9.),vn(floor(g)*2.3+5.))-.5, h=st==1?vec2(.24,.25):st==2?vec2(.44,.36):vec2(.47,.24), b=(h+wob*.08-f)*px; c=mix(c,scratch,band(b.x)*band(b.y)*show*.34*step(.35,vn(floor(g)*.9+vM.x*20.))); } }
  // hatching, scratched out of the dark on some of the large walls
  vec2 p=vec2(q.x*.80+q.y*.60,q.y*.80-q.x*.60); float hw=step(.45,own)*smoothstep(.42,.58,vn(vec2(vM.x*90.+q.x*.022,q.y*.020)))*smoothstep(8.,26.,vP.y)*(1.-lay*.22); c=mix(c,scratch*1.12,hatch(p,mpp,.30*hw*smoothstep(.70,1.,k))*.85);
  // a few planes catch the show, cut hard: those that look toward it, high up
  float to=n.x*L.x, side=step(.12,to), front=step(.60,own)*step(.6,n.z)*step(abs(L.x),.62); lit=max(side*step(.30,own),front)*shard(vP,vU,own)*smoothstep(.03,.16,I); if(n.y>.5) lit=step(55.,vP.y)*smoothstep(.12,.40,I);
  vec3 cool=mix(vec3(.105,.165,.310),vec3(.42,.46,.52)*uLightC,.42); c=mix(c,cool*(.55+.60*I)*(1.+brush*.25),lit); c=mix(c,ground,lit*hatch(p,mpp,.42*smoothstep(.50,.80,vn(vec2(q.x*.05+own*9.,q.y*.03)))*smoothstep(.70,1.,k)));
  // the last of the dusk on what looks west
  float west=step(.45,-n.x)*D; c=mix(c,mix(vec3(.215,.095,.125),vec3(.420,.205,.140),smoothstep(-.02,.02,vP.y*.006+brush*.30+own*.3-.42)),west*(1.-lit)*smoothstep(10.,24.,vP.y)*.62);
  // pools of street light, at the quay and in the first streets
  float pool=(1.-gone)*smoothstep(.40,.78,vn(vec2(vP.x*.037,lay*7.))), gl=vM.z*pool*exp(-max(vU.y,0.)/(3.2+5.5*pool))*(1.-smoothstep(1.2,2.4,lay))+brush*.10*step(vU.y,18.); c=mix(c,vec3(.150,.068,.046),smoothstep(-.015,.015,gl-.12)*.85); c=mix(c,vec3(.330,.158,.070),smoothstep(-.015,.015,gl-.27)*.85); c=mix(c,vec3(.560,.310,.130),smoothstep(-.015,.015,gl-.47)*.80); }
 float lp=(1.-gone)*vL*(land?1.:.55)+brush*.12*step(.02,vL); c=mix(c,vec3(.185,.088,.052),smoothstep(-.02,.02,lp-.18)*.8); c=mix(c,vec3(.480,.265,.115),smoothstep(-.02,.02,lp-.45)*.8);
 // air lies in the streets, so every mass stands dark against the foot of the next
 { vec3 z=normalize(vP-uEye); c=mix(c,tm(hazeColor(z))*1.10,(.17-.07*gone)*lay/3.*exp(-max(vP.y-6.,0.)/34.)*(1.-far)); }
 c=air(c,vP,far>.5?.96:mix(.80,1.05,D)*(1.-.35*gone)); float s=vn(q*vec2(.30,.045)*mix(1.,.12,far)+vM.x*71.), a=kt>0.?smoothstep(-.05,.05,kt*1.12-.06-s):0.; a=max(a,gone); o=vec4(c*a,a);
 if(G.a>.01&&!land){ // the show on the shore: slanted planes, hatched, high on the towers. It is light, so it is added and hides nothing
  bool bridge=vP.x<-560.&&vP.y>30.; float lean=fract(own*5.3), up=vP.y-vU.x*(lean>.5?1.15:-.55), low=mix(118.,50.,G.a)+34.*lean, in1=bridge?step(mix(110.,48.,G.a),vP.y):smoothstep(-.6,.6,(up-low)/mpp)*step(.30,own); in1*=step(.25,max(n.z,abs(n.x)*.8))*step(24.,vP.y);
  vec2 p=vec2(q.x*.62-q.y*.78,q.y*.62+q.x*.78); float line=hatch(p,mpp,.40+.22*G.a), lip=bridge?0.:in1*band((3.2*mpp*u-(up-low))/mpp); o.rgb+=G.rgb*G.a*in1*max(.10+.36*line,.50*lip)*mix(.80,.50,lay/3.)*(bridge?.62:1.); } }`;

// Edges, cables, masts. Two ends, two normals (which way the walls beside it look), kind: 0 fold, 1 outline, 2 round thing, 3 thin member, 4 great cable, 5 ridge of a hill
const EDGE_VS = (C) => `${C}
layout(location=0) in vec4 aA; layout(location=1) in vec4 aB; layout(location=2) in vec3 aN0; layout(location=3) in vec3 aN1; layout(location=4) in vec2 aE; uniform mat4 uVP; out float vX,vT; flat out vec4 vC; flat out vec3 vH,vG;
float h(float n){ return fract(sin(n*91.7+aE.x*431.3)*43758.5); }
void main(){ u=uRes.y*.001; gl_Position=vec4(2.,2.,2.,1.); float kind=aE.y; vec3 M=(aA.xyz+aB.xyz)*.5, e=uEye-M; float t=length(e); e/=t; float d0=dot(aN0,e), d1=dot(aN1,e); if(kind<2.5){ if(d0<=0.&&d1<=0.) return; if(kind>1.5&&d0*d1>0.) return; }
 float k=reach(M,kind>2.5?.4:fract(aE.x*7.13)*.8), kl=clamp(k/.42,0.,1.); vec4 G=uGlow>0.?above(M)*vec4(1.,1.,1.,uGlow):vec4(0.); if(kl<=0.&&G.a<=.01) return;
 vec3 D=aB.xyz-aA.xyz; float len=length(D); D/=max(len,1e-3); float over=kind<2.5?min(1.1,len*.04)*(h(1.)*1.4-.35):0.; vec3 A=aA.xyz-D*over, B=aB.xyz+D*over; float push=1.+t*.0022; vec4 a=uVP*vec4(A+e*push,1.), b=uVP*vec4(B+e*push,1.); if(a.w<1.||b.w<1.) return;
 vec2 r=.5*uRes, s=(b.xy/b.w-a.xy/a.w)*r; float sl=length(s); if(sl<1e-3) return; s/=sl; float lay=mass(M.z), tall=smoothstep(44.,64.,M.y), small=kind<2.5?smoothstep(3.5,9.,sl/u)*max(smoothstep(6.,10.,len),tall):1.; if(small<=0.) return;
 float T=float(gl_VertexID>>1)/6., S=float(gl_VertexID&1)*2.-1.; vec4 c=mix(a,b,T); float ppm=uPx/t, rad=mix(aA.w,aB.w,T), w, al=1.;
 // weight: the side away from the light is drawn heavier; far away lines get lighter, never thinner than can be shown
 vec3 L=normalize(uLight.xyz-M); vec3 N=d0>d1?aN0:aN1; float facing=dot(N,L), I=shine(M);
 if(kind<2.5){ w=clamp(.80*ppm,.40*u,2.6*u)*(kind>.5?1.15:.80)*mix(1.45,.55,lay/3.); al=clamp(1.15*ppm/u+.25,0.,1.)*mix(1.,.45,lay/3.); }
 else if(kind<3.5){ w=clamp(rad*1.5*ppm,.36*u,1.6*u); al=clamp(rad*mix(1.3,2.6,smoothstep(.08,.16,rad))*ppm/(.36*u),.0,1.); }
 else if(kind<4.5){ w=clamp(rad*ppm,.55*u,2.2*u); }
 else { w=.62*u*rad; al=.75; }
 float wob=.72+.56*vn(vec2(aE.x*90.+T*len*.09,uSeed*13.)); w*=kind>4.5?1.:wob; float m=max(w,.5)+1.; al*=min(1.,w/.5)*small;
 c.xy+=vec2(-s.y,s.x)*S*m/r*c.w; gl_Position=c; vX=S*m; vT=T; if(kind>2.5&&kl>0.) al*=kl; /* cables and the ridge are many short pieces: they come up as a whole, not each piece by itself */ vH=vec3(max(w,.5),kl>0.&&kind<2.5?kl:1.,kind<2.5?min(.12,6.*u/sl):0.);
 // ink sinks into the dark; only an edge the light touches turns into a coloured line
 float own=fract(aE.x*17.3), Du=dusky(), west=max(-aN0.x,-aN1.x), turn=max(aN0.x*L.x,aN1.x*L.x), up=max(aN0.y,aN1.y);
 float rose=Du*smoothstep(.40,.75,west)*max(tall,step(.45,own)*smoothstep(12.,20.,M.y)), cold=smoothstep(.10,.40,I)*max(step(.10,turn)*max(tall,.0),tall*step(.6,up))*step(.25,own);
 vec3 c1=vec3(.006,.008,.022), warm=mix(vec3(.80,.36,.38),vec3(.98,.60,.32),smoothstep(30.,120.,M.y)), cool=mix(vec3(.36,.50,.80),uLightC*.85,.45);
 if(kind<2.5){ c1=mix(c1,cool,cold*.80); c1=mix(c1,warm,rose*.85); al*=mix(.75,1.,max(cold,rose)); w*=mix(1.,.72,max(cold,rose)); }
 else if(kind<3.5) c1=mix(mix(vec3(.030,.040,.085),vec3(.105,.060,.075),Du),warm,.30*Du*step(60.,M.y));
 else if(kind<4.5) c1=mix(mix(vec3(.120,.165,.300),cool,.45*I),warm*.80,Du*.72);
 else c1=mix(vec3(.045,.058,.110),vec3(.300,.150,.150),Du*.6);
 vC=vec4(air(c1,M,kind>4.5?.85:mix(.45,.70,Du)),kl>0.?al:0.);
 float own2=fract(aE.x*29.7), take=kind>4.5?0.:kind>3.5?.75:kind>2.5?.55*step(62.,M.y):max(smoothstep(44.,60.,M.y)*step(.22,own2),step(.86,own2)*step(12.,M.y)*step(.5,up)); vG=G.rgb*G.a*take*small*.48*mix(1.,.55,lay/3.)*min(1.,w/(.5*u)+.3); }`;
const EDGE_FS = `#version 300 es
precision highp float; in float vX,vT; flat in vec4 vC; flat in vec3 vH,vG; out vec4 o; void main(){ float end=vH.z>0.?smoothstep(0.,vH.z,vT)*smoothstep(1.,1.-vH.z,vT)*.6+.4:1., w=vH.x*end, b=clamp(min(abs(vX)+.5,w)-max(abs(vX)-.5,-w),0.,1.)*step(vT,vH.y*1.001),a=b*vC.a; if(b<.004) discard; o=vec4(vC.rgb*a+vG*b,a); }`;

// Dabs of light. aP xyz, aS width height yaw (99: round, looks at us) blink, aC colour and what it is: 0 the city's own, 1 wakes with the show, 2 answers it, 3 the train's body, 4 the train's light
const DAB_VS = (C) => `${C}
layout(location=0) in vec3 aP; layout(location=1) in vec4 aS; layout(location=2) in vec4 aC; uniform mat4 uVP; uniform float uTime,uLife,uErase; uniform sampler2D uRaw; out vec2 vQ; flat out vec4 vC; flat out vec4 vH;
void main(){ u=uRes.y*.001; gl_Position=vec4(2.,2.,2.,1.); if(aS.x<=0.) return; vec3 P=aP; float kind=aC.w, k=aS.w, id=fract(sin(dot(P.xy,vec2(12.99,78.23)))*43758.5), bl=1.;
 if(kind<.5){ if(k>0.&&k<=1.) bl=.06+smoothstep(.0,.16,fract(uTime*.36+k))*smoothstep(.62,.40,fract(uTime*.36+k)); else if(k<-20.) bl=smoothstep(.0,.04,fract(uTime*.22+k))*smoothstep(.16,.10,fract(uTime*.22+k)); else if(k!=0.) P.x=mod(P.x+k*uTime+700.,1400.)-700.; }
 vec3 e=uEye-P; float t=length(e); e/=t; float ppm=uPx/t, show=1.; vec3 col=aC.rgb; if(aS.z<50.&&kind<1.5){ float t=fract(sin(dot(floor(P/vec3(24.,3.7,40.)),vec3(12.99,78.23,37.7)))*4375.8), l=dot(col,vec3(.3,.6,.1)); vec3 h=t<.50?vec3(1.55,.80,.26):t<.64?vec3(1.75,.58,.50):t<.75?vec3(.52,1.05,1.75):vec3(1.25,.94,.55); col=mix(col,l*h,.80); } vec2 q=vec2(gl_VertexID&1,(gl_VertexID>>1)&1)*2.-1.;
 float woken=0.; if(kind>.5&&kind<2.5){ float run=uFront.z-distance(P.xz,uFront.xy); woken=max(min(1.,shine(P)*1.75)*(kind<1.5?.62+.55*sin(P.x/150.-uTime*.55+P.y/55.):1.),uFront.z<0.?0.:smoothstep(0.,120.,run)*exp(-max(run-120.,0.)/700.)); }
 float gone=out1(P,fract(id*17.3)); bool keep1=kind<.5&&id>.975&&P.y>9.; if(uErase>.5){ if(aS.z<50.||kind>.5||gone<=0.) return; show=gone; bl=1.; }
 else if(kind<.5) show=max(uK>0.?1.:0.,keep1?gone:0.)*(keep1?max(gone,1.):1.-gone)*(keep1&&uK<=0.?1.:smoothstep(.10,.40,clamp((reach(P,.4)-.22)/.50,0.,1.)));
 else if(kind<1.5) show=uLife*smoothstep(k,k+.045,woken);
 else if(kind<2.5){ float p=fract(uTime*.21+k-length(P.xz-uLight.xz)/1500.); show=uLife*smoothstep(.10,.30,woken)*smoothstep(0.,.05,p)*exp(-p*6.5); col*=.35+.9*uLightC; }
 else show=uLife; if(kind>.5) show*=1.-gone; if(show*bl<.01) return; vec2 g; vec4 c; bool round=aS.z>50.;
 if(round){ float px=aS.x*ppm, core=max(px*1.05,.62*u); float big=uErase>.5?6.:kind>1.5&&kind<2.5?7.:4.; if(uErase>.5) core=max(core,1.2*u); g=vec2(core*big); vQ=q*g; vH=vec4(core,kind,0.,id); c=uVP*vec4(P+e*(2.+t*t*4e-6),1.); c.xy+=q*g/uRes*2.*c.w; if(uErase<.5) bl*=min(1.,px*px*2.4/(core*core)+.25); else vH.y=9.; }
 else { vec3 N=vec3(sin(aS.z),0.,cos(aS.z)),X=vec3(N.z,0.,-N.x); float f=dot(N,e); if(f<.03) return; float sx=max(length(cross(X,e)),.02), un=.74+.46*id, tl=(fract(id*7.7)-.5)*.20; vec2 h=aS.xy*.5*ppm*vec2(kind>2.5?1.:un,kind>2.5?1.:1.02+.20*fract(id*3.3)); h.x*=sx; vec2 mn=vec2(.34,.40)*u, hh=max(h,mn); if(kind<2.5) bl*=min(1.,.25+.75*h.x*h.y/(hh.x*hh.y)); vH=vec4(hh,0.,id); vH.z=kind>2.5?20.+kind:10.; g=hh+1.+(kind>2.5&&kind<3.5?0.:2.2*u); vQ=q*g; c=uVP*vec4(P+X*q.x*g.x/(ppm*sx)+vec3(0.,(q.y*g.y+(kind<2.5?tl*q.x*g.x:0.))/ppm,0.)+e*(1.2+t*t*4e-6),1.); bl*=smoothstep(.03,.2,f); }
 float keep=exp(-t*.00030); vC=vec4(kind>2.5&&kind<3.5?air(col,P,.7):tm(col*1.25*keep*(round?1.2:1.15)),show*bl); if(uErase>.5){ vec2 at=c.xy/c.w*.5+.5; at-=q*g/uRes; vec2 o1=vec2(vH.x*8./uRes.x,0.); vC.rgb=.5*(textureLod(uRaw,at-o1,0.).rgb+textureLod(uRaw,at+o1,0.).rgb); } gl_Position=c; }`;
const DAB_FS = (C) => `${C} in vec2 vQ; flat in vec4 vC; flat in vec4 vH; out vec4 o; void main(){ u=uRes.y*.001; float a;
 if(vH.y>8.&&vH.z<5.) a=smoothstep(6.,3.5,length(vQ)/vH.x);
 else if(vH.z<5.){ float r=length(vQ),R=vH.x; a=band(R-r)*.95+.20*exp(-r*r/(R*R*3.2))+.05*exp(-r/(R*1.4)); if(vH.y>1.5&&vH.y<2.5){ vec2 p=abs(vQ); float ray=max(band((1.-p.x/(R*6.5))*.55*R-p.y)*step(p.x,R*6.5),band((1.-p.y/(R*4.5))*.50*R-p.x)*step(p.y,R*4.5)); a=max(a,ray*.75); } a*=smoothstep(1.,.72,max(abs(vQ.x),abs(vQ.y))/(R*(vH.y>1.5&&vH.y<2.5?7.:4.))); }
 else { vec2 w=vH.z<15.?(vec2(vn(vec2(vQ.y*.9/u+vH.w*50.,1.)),vn(vec2(vQ.x*.9/u,vH.w*50.)))-.5)*min(vH.xy*.26,vec2(1.1*u)):vec2(0.); vec2 b=vH.xy+w-abs(vQ); a=clamp(min(b.x+.5,1.),0.,1.)*clamp(min(b.y+.5,1.),0.,1.); if(vH.z<15.||vH.z>23.5){ vec2 m=max(-b,0.)/u; a=max(a,.16*exp(-dot(m,m)*.8)); } }
 a*=vC.a; if(a<.004) discard; o=vec4(vC.rgb*a,a); }`;

// Gulls: two wing strokes each, with a body between them. Seconds since they were startled; x: start, y: way
const GULL_VS = (C) => `${C}
layout(location=0) in vec4 aG; layout(location=1) in vec4 aW; uniform mat4 uVP; uniform float uGull,uLife; out float vX,vT; flat out vec2 vA; out float vWd;
void main(){ u=uRes.y*.001; gl_Position=vec4(2.,2.,2.,1.); float t=uGull-aG.w; if(t<=0.||t>16.) return; float ph=aW.w*6.283, climb=1.-exp(-t*.55); vec3 dir=normalize(vec3(aW.x,0.,aW.y)); float bend=.30*sin(t*.42+ph); dir=normalize(dir+vec3(-dir.z,0.,dir.x)*bend);
 vec3 P=aG.xyz+vec3(aW.x,0.,aW.y)*(t*12.5-6.*(1.-exp(-t)))+vec3(-aW.y,0.,aW.x)*(9.*sin(t*.42+ph)-9.*sin(ph))+vec3(0.,aW.z*climb+1.4*sin(t*.9+ph),0.);
 float U=float(gl_VertexID>>1)/12.*2.-1., S=float(gl_VertexID&1)*2.-1., x=abs(U), glide=smoothstep(.35,.75,sin(t*.62+ph*2.))*smoothstep(3.,5.,t), f=t*6.283*mix(2.9,2.3,smoothstep(0.,4.,t))+ph, a1=mix(sin(f)*.62+.18,.20,glide), a2=mix(sin(f-.9)*.85-.10,-.12,glide), in1=min(x,.42), out1=max(x-.42,0.), H=1.15; vec3 side=vec3(-dir.z,0.,dir.x);
 vec3 Q=P+side*sign(U)*H*(in1*cos(a1)+out1*cos(a2))+vec3(0.,H*(in1*sin(a1)+out1*sin(a2)),0.)-dir*H*(.55*out1*out1*2.-.10*in1); vec3 e=uEye-P; float d=length(e), ppm=uPx/d; vec4 c=uVP*vec4(Q,1.); if(c.w<1.) return; float w=max((mix(.20,.02,pow(x,.8))+.09*smoothstep(.16,.0,x))*ppm,.50*u*(1.-x*.55)), m=w+1.; c.y+=S*m/uRes.y*2.*c.w; gl_Position=c; vX=S*m; vWd=w; vT=U; vA=vec2(uLife*smoothstep(0.,.3,t)*smoothstep(16.,12.,t)*clamp(ppm*2.3/(3.*u),0.,1.),a1); }`;
const GULL_FS = `#version 300 es
precision highp float; in float vX,vT,vWd; flat in vec2 vA; uniform vec3 uInk; out vec4 o; void main(){ float a=clamp(vWd-abs(vX)+.5,0.,1.)*vA.x; if(a<.004) discard; vec3 c=mix(uInk,uInk*.52,step(vX,-vWd*.15)); c=mix(c,vec3(.13,.15,.23),smoothstep(.80,.88,abs(vT))); o=vec4(c*a,a); }`;

// Laid under the machines: their light stays on top untouched, and where one of them stands dark before the shore the picture is left alone
const LAY_FS = `#version 300 es
precision highp float; uniform sampler2D uS,uSite,uRaw; uniform vec2 uRes; out vec4 o;
void main(){ ivec2 p=ivec2(gl_FragCoord.xy); vec4 s=texelFetch(uS,p,0); if(max(s.a,max(s.r,max(s.g,s.b)))<.003) discard; vec3 a=texelFetch(uSite,p,0).rgb,b=texelFetch(uRaw,p,0).rgb,li=max(a-b,0.); float r=uRes.y*.0011,d=0.; for(int i=0;i<5;i++){ vec2 q=(gl_FragCoord.xy+(i==0?vec2(0.):i==1?vec2(r,0.):i==2?vec2(-r,0.):i==3?vec2(0.,r):vec2(0.,-r)))/uRes; vec3 z=texture(uRaw,q).rgb-texture(uSite,q).rgb; d=max(d,max(z.r,max(z.g,z.b))); }
 float body=smoothstep(.016,.045,d); s*=1.-body; o=vec4(s.a-(s.a-s.rgb)*(1.-li),s.a); }`;

// The long lights on the water go out with the windows that make them: painted over with dark water, but only where the water is brighter than that, so its own waves stay
const SEA_FS = (C) => `${C} uniform sampler2D uSite,uRaw; uniform mat3 uRay; uniform vec4 uLamp; uniform float uTime; out vec4 o;
// The last lamp on the dark water. The site's own reflection of it is a web of thin lines, so here it is painted: flat strokes lying on the swell. q: rows down from the horizon, a: sideways
float strokes(float q,float fq,float a,float b0,float N,float sd,float wide,float low){ float y=q*N+sd*.37+.16*sin(a/b0*13.+uTime*.5+sd)+.10*sin(a/b0*31.-uTime*.4+sd*2.), i=floor(y), h=h1(vec2(i+90.,sd)), m=h1(vec2(i+50.,sd+7.)), z=(i+.5-sd*.37)/N, ez=(z-.02)/(z<.02?.62:.40), e=sqrt(max(0.,1.-ez*ez))*low; if(e<=0.||h<.16) return 0.; float hw=b0*wide*e*(.45+.75*h)*(1.+.16*sin(uTime*1.1+m*40.)), X=(a-b0*wide*.55*sin(uTime*.6+h*50.)*(.3+.7*m))/hw; float X2=X*X, th=(.17+.21*m)*(1.-X2*X2*X2)*(.70+.60*vn(vec2(X*2.3+h*30.,m*20.+uTime*.25))); return band((th-abs(y-i-.5))/max(fq*N,1e-4)); }
void main(){ u=uRes.y*.001; ivec2 p=ivec2(gl_FragCoord.xy); vec3 d=normalize(uRay*vec3(gl_FragCoord.xy/uRes*2.-1.,1.)); float lq=log(max(-d.y/length(d.xz),1e-4)), fq=fwidth(lq); if(d.y>-.0004||uDark<=0.) discard; vec3 P=uEye-d*uEye.y/d.y; if(P.z<-935.||P.z>13.) discard; if(uEye.z>14.){ vec3 F=uEye-d*(uEye.y-1.2)/d.y; if(F.z>14.) discard; }
 float x=uEye.x+d.x/max(-d.z,.01)*(uEye.z+900.), g=outSea(vec3(x+(vn(vec2(P.x*.05,P.z*.02))-.5)*26.,0.,-900.)); if(g<=0.) discard; float t=length(P-uEye), F=.03+.60*pow(1.+d.y,9.); vec3 c=tm(vec3(.0010,.0030,.0052)*.5+skyRadiance(normalize(vec3(d.x,.10-d.y,d.z)))*F*.62);
 float s=vn(vec2(P.x*.035,P.z*.16+0.))*.6+vn(vec2(P.x*.11,P.z*.5))*.4; c*=.80+.42*smoothstep(.50,.62,s)*smoothstep(1500.,200.,t); c=max(c,vec3(.010,.016,.043)); vec3 r=texelFetch(uRaw,p,0).rgb, li=max(texelFetch(uSite,p,0).rgb-r,0.), n=min(r,c);
 vec3 hv=uLamp.xyz-uEye; float hd=length(hv.xz), near=smoothstep(.085,.13,distance(d,normalize(hv))), amber=smoothstep(.50,.28,li.b/max(li.r,.02))*near; li*=1.-amber; n=1.-(1.-n)*(1.-li);
 float b0=(uLamp.y+uEye.y)/max(hd,1.), q=lq-log(b0), a1=(d.x/max(-d.z,.01)-hv.x/max(-hv.z,.01)), on=uLamp.w*near; if(on>.01&&abs(q)<1.2){ n=mix(n,vec3(.235,.082,.030),strokes(q,fq,a1,b0,21.,3.,.185,1.)*on); n=mix(n,vec3(.560,.225,.050),strokes(q,fq,a1,b0,25.,8.,.125,.97)*on); n=mix(n,vec3(.905,.470,.115),strokes(q,fq,a1,b0,23.,21.,.082,.84)*on); }
 float a=g; o=vec4(n*a,a); }`;

export async function create(gl, { w, h, site, noise }) {
  const C = COMMON(noise), city = buildCity({ bank: false }), [pw, pe, pd, pg, pl, ps] = await Promise.all([program(gl, WALL_VS(C), WALL_FS(C), 'walls'), program(gl, EDGE_VS(C), EDGE_FS, 'edges'), program(gl, DAB_VS(C), DAB_FS(C), 'dabs'), program(gl, GULL_VS(C), GULL_FS, 'gulls'), program(gl, FULL_VS, LAY_FS, 'lay the city'), program(gl, FULL_VS, SEA_FS(C), 'dark water')]);
  const R = rng(77), bytes = city.verts, F = new Float32Array(bytes.buffer, 0, city.nv * 8), I8 = new Int8Array(bytes.buffer, 0, city.nv * 32), ix = city.index, style = (v) => bytes[v * 32 + 25];
  // --- the edges of the mesh
  const ids = new Map(), id = new Int32Array(city.nv), edges = new Map(), E = []; for (let i = 0; i < city.nv; i++) { const k = `${Math.round(F[i * 8] * 50)},${Math.round(F[i * 8 + 1] * 50)},${Math.round(F[i * 8 + 2] * 50)}`; let q = ids.get(k); if (q == null) ids.set(k, (q = ids.size)); id[i] = q; }
  for (let t = 0; t < ix.length; t += 3) {
    const v = [ix[t], ix[t + 1], ix[t + 2]], P = v.map((i) => [F[i * 8], F[i * 8 + 1], F[i * 8 + 2]]), s = style(v[0]), hill = s === 4 && Math.hypot(P[0][0], P[0][2]) > 2600; if (s === 4 && !hill) continue; if (s === 0 && bytes[v[0] * 32 + 28] === 25 && bytes[v[0] * 32 + 29] === 76) continue; // ground; crowns of trees stay soft
    const a = P[1].map((x, i) => x - P[0][i]), b = P[2].map((x, i) => x - P[0][i]); let N = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; const l = Math.hypot(...N); if (l < 1e-6) continue; N = N.map((x) => x / l); const o = v[0] * 32 + 12; if (N[0] * I8[o] + N[1] * I8[o + 1] + N[2] * I8[o + 2] < 0) N = N.map((x) => -x);
    for (let i = 0; i < 3; i++) { const p = v[i], q = v[(i + 1) % 3], lo = Math.min(id[p], id[q]), hi = Math.max(id[p], id[q]); if (lo === hi) continue; const key = lo * 262144 + hi, was = edges.get(key); if (was) { was.n1 = N; was.m++; } else edges.set(key, { a: P[i], b: P[(i + 1) % 3], n0: N, n1: N, m: 1, seed: bytes[p * 32 + 24] / 255, hill }); }
  }
  const add = (a, ra, b, rb, n0, n1, seed, kind) => E.push(...a, ra, ...b, rb, ...n0, ...n1, seed, kind);
  for (const e of edges.values()) {
    if (e.hill) { if (e.m === 1 && e.a[1] > 2.5 && e.b[1] > 2.5 && e.a[2] < 0) { const r = (p) => 0.5 + 1.1 * Math.abs(Math.sin(Math.atan2(p[0], p[2]) * 37 + p[1] * 0.02)); add(e.a, r(e.a), e.b, r(e.b), e.n0, e.n0, e.seed, 5); } continue; }
    if (Math.hypot(e.a[0] - e.b[0], e.a[1] - e.b[1], e.a[2] - e.b[2]) < 1.1 || (e.a[1] < 0.2 && e.b[1] < 0.2)) continue; const dot = e.n0[0] * e.n1[0] + e.n0[1] * e.n1[1] + e.n0[2] * e.n1[2];
    if (e.m === 1) add(e.a, 0, e.b, 0, e.n0, e.n0, e.seed + R() * 0.001, 1); else if (dot < 0.75) add(e.a, 0, e.b, 0, e.n0, e.n1, e.seed + R() * 0.001, 0); else if (dot < 0.995) add(e.a, 0, e.b, 0, e.n0, e.n1, e.seed + R() * 0.001, 2);
  }
  { const L = city.lines, up = [0, 0.5, 0.86], cable = []; let run = 0; for (let i = 0; i < L.length; i += 7) { const a = [L[i], L[i + 1], L[i + 2]], b = [L[i + 3], L[i + 4], L[i + 5]], r = L[i + 6]; if (Math.abs(r - 0.42) < 1e-3) { const j = run++ % 64, wt = (q) => 0.62 + 0.55 * Math.sin((q / 64) * Math.PI * 3 + 0.4) ** 2; add(a, wt(j), b, wt(j + 1), up, up, cable.length ? 0.31 : 0.3, 4); } else add(a, r, b, r, up, up, (Math.floor(a[0] / 60) * 0.137 + 9) % 1, 3); } }
  // --- the lights: the real ones, those that wake, those that answer
  const D = [], dab = (x, y, z, ww, hh, yaw, k, c, kind) => D.push(x, y, z, ww, hh, yaw, k, c[0], c[1], c[2], kind), Q = city.lights, tops = [];
  for (let i = 0; i < Q.length; i += 10) { dab(Q[i], Q[i + 1], Q[i + 2], Q[i + 3], Q[i + 4], Q[i + 5], Q[i + 9], [Q[i + 6], Q[i + 7], Q[i + 8]], 0); if (Q[i + 7] < Q[i + 6] * 0.1 && Q[i + 1] > 60) tops.push([Q[i], Q[i + 1], Q[i + 2]]); } const own = D.length / 11;
  const K = [[1, 0.54, 0.21], [1, 0.63, 0.31], [1, 0.74, 0.46], [0.98, 0.83, 0.62]];
  for (let i = 0; i < city.nv; i++) { const s = style(i); if (s < 1 || s > 3) continue; const p = (j) => [F[(i + j) * 8], F[(i + j) * 8 + 1], F[(i + j) * 8 + 2]], [a, b, c, d] = [0, 1, 2, 3].map(p), nx = I8[i * 32 + 12] / 127, nz = I8[i * 32 + 14] / 127, fh = 2.5 + (bytes[i * 32 + 30] / 255) * 2.5, bw = 1 + (bytes[i * 32 + 31] / 255) * 7, len = Math.hypot(b[0] - a[0], b[2] - a[2]), H = Math.min(c[1], d[1]) - a[1], bays = Math.max(1, Math.floor(len / bw)), floors = Math.floor((H - 1) / fh); i += 3; if (nz < 0.3 || floors < 2 || len < 4) continue;
    const yaw = Math.atan2(nx, nz), col = K[(R() * 4) | 0], mood = R(); for (let f = 0; f < floors; f++) for (let x = 0; x < bays; x++) { const row = Math.sin(f * 12.9 + mood * 90) > 0.72; if (R() > (row ? 0.42 : 0.055)) continue; const S = (x + 0.5) / bays, y = (f + 0.52) * fh, T = y / H, m = (j) => (a[j] + (b[j] - a[j]) * S) * (1 - T) + (d[j] + (c[j] - d[j]) * S) * T; dab(m(0) + nx * 0.25, a[1] + y, m(2) + nz * 0.25, bw * (s === 1 ? 0.5 : 0.8), s === 1 ? 1.5 : 1.75, yaw, 0.10 + 0.80 * (row ? 0.35 + 0.65 * mood : R()), col.map((q) => q * (0.38 + 0.4 * R())), 1); } }
  const woken = D.length / 11 - own; tops.sort((a, b) => a[0] - b[0]); tops.filter((t, i) => i % 2 === 0 || t[1] > 150).forEach(([x, y, z], i) => dab(x, y + 1.2, z + 0.5, 0.75, 0.75, 99, (i * 0.0833) % 1 * 0.18, [8, 8, 8], 2)); const answer = D.length / 11 - own - woken;
  // --- the train, written each picture: two of them, on the two tracks
  const TRAIN = 2 * (6 * 9 + 3), train = new Float32Array(TRAIN * 11), A = [-430, -992], B = [-2350, -812], bl = Math.hypot(B[0] - A[0], B[1] - A[1]), dx = (B[0] - A[0]) / bl, dz = (B[1] - A[1]) / bl, gauss = (x, m, s) => Math.exp(-((x - m) * (x - m)) / (2 * s * s)), deck = (s) => 40 - 26 * clamp((150 - s) / 300) ** 1.4 + 4 * gauss(s, 568, 240), across = Math.atan2(dz, -dx) , SPAN = [-60, 3060];
  function trains(idle, s0) {
    let o = 0; const put = (s, side, y, ww, hh, yaw, c, kind) => { const out = s < SPAN[0] || s > SPAN[1]; train[o] = A[0] + dx * s + dz * side * -1; train[o + 1] = out ? -90 : deck(s) + 3.2 + y; train[o + 2] = A[1] + dz * s + dx * side * -1; train[o + 3] = out ? 0 : ww; train[o + 4] = out ? 0 : hh; /* off the bridge there is no train */ train[o + 5] = yaw; train[o + 6] = 0; train[o + 7] = c[0]; train[o + 8] = c[1]; train[o + 9] = c[2]; train[o + 10] = kind; o += 11; };
    for (let T = 0; T < 2; T++) { const way = T ? -1 : 1, side = T ? -3.2 : 3.2, L = 2300, at = -260 + ((((s0 + T * 1330 + idle * 24 * way) % L) + L) % L), body = [0.075, 0.095, 0.165], roof = [0.27, 0.33, 0.46];
      for (let c = 0; c < 6; c++) { const m = at - way * (c * 21.6 + 11); put(m, side, 2.0, 20.8, 3.3, across, body, 3); put(m, side + 0.1, 3.8, 20.2, 0.42, across, roof, 3); for (let i = 0; i < 7; i++) put(m + (i - 3) * 2.75, side + 0.25, 2.35, 2.05, 1.25, across, [0.95, 0.66, 0.34], 4); }
      put(at + way * 0.4, side, 1.7, 0.8, 0.8, 99, [9, 7.6, 5.2], 4); put(at + way * 3, side + 0.3, 1.2, 6, 0.5, across, [0.8, 0.62, 0.36], 4); put(at - way * 130.6, side, 1.7, 0.42, 0.42, 99, [6, 0.4, 0.15], 4); }
  }
  // --- gulls: they sat on the water beside the splash, and go up and away past us
  const G = []; for (let i = 0; i < 9; i++) { const l = i < 6, x = l ? -172 : 112, z = -300, a = (l ? -1 : 1) * (0.34 + 0.34 * R()); G.push(x + (R() - 0.5) * 46, 0.6, z + (R() - 0.5) * 40, R() * 1.6, a, 0.34 * (R() - 0.25), 28 + 34 * R(), R()); }

  // --- buffers
  const buf = (data, how = gl.STATIC_DRAW, kind = gl.ARRAY_BUFFER) => { const b = gl.createBuffer(); gl.bindBuffer(kind, b); gl.bufferData(kind, data, how); return b; }, attr = (i, n, type, norm, stride, off, div = 0) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, type, norm, stride, off); gl.vertexAttribDivisor(i, div); }, vao = (fn) => { const v = gl.createVertexArray(); gl.bindVertexArray(v); fn(); gl.bindVertexArray(null); return v; };
  const vw = vao(() => { buf(city.verts); attr(0, 3, gl.FLOAT, false, 32, 0); attr(1, 3, gl.BYTE, true, 32, 12); attr(2, 2, gl.FLOAT, false, 32, 16); attr(3, 4, gl.UNSIGNED_BYTE, false, 32, 24); attr(4, 4, gl.UNSIGNED_BYTE, true, 32, 28); buf(ix, gl.STATIC_DRAW, gl.ELEMENT_ARRAY_BUFFER); });
  const ve = vao(() => { buf(new Float32Array(E)); attr(0, 4, gl.FLOAT, false, 64, 0, 1); attr(1, 4, gl.FLOAT, false, 64, 16, 1); attr(2, 3, gl.FLOAT, false, 64, 32, 1); attr(3, 3, gl.FLOAT, false, 64, 44, 1); attr(4, 2, gl.FLOAT, false, 64, 56, 1); }), nEdge = E.length / 16;
  const dabs = (b, from = 0) => { attr(0, 3, gl.FLOAT, false, 44, from, 1); attr(1, 4, gl.FLOAT, false, 44, from + 12, 1); attr(2, 4, gl.FLOAT, false, 44, from + 28, 1); }; let bd; const vd = vao(() => { bd = buf(new Float32Array(D)); dabs(bd); }), vlife = vao(() => { gl.bindBuffer(gl.ARRAY_BUFFER, bd); dabs(bd, own * 44); }); let bt; const vt = vao(() => { bt = buf(train, gl.DYNAMIC_DRAW); dabs(bt); });
  const vg = vao(() => { buf(new Float32Array(G)); attr(0, 4, gl.FLOAT, false, 32, 0, 1); attr(1, 4, gl.FLOAT, false, 32, 16, 1); }), empty = gl.createVertexArray(), sheet = target(gl, w, h, { depth: true, samples: 4, format: gl.RGBA8, filter: gl.NEAREST });
  const tex = (k, t, l) => { gl.activeTexture(gl.TEXTURE0 + k); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(l, k); };
  // The middle of what is lit, how much of it is lit, and its colour
  function shining() { const I = site.inst; let x = 0, y = 0, z = 0, r = 0, g = 0, b = 0, s = 1e-3; for (let o = 0; o < site.n * 16; o += 64) { const k = Math.min(1.5, I[o + 3]); if (k < 0.03) continue; x += I[o] * k; y += I[o + 1] * k; z += I[o + 2] * k; r += I[o + 8] * k; g += I[o + 9] * k; b += I[o + 10] * k; s += k; } const m = Math.max(r, g, b, 1e-3); return { x: x / s, y: y / s, z: z / s, color: [r / m, g / m, b / m], power: Math.min(1, (s * 9) / site.n) }; }

  // The show as the shore sees it: 32 directions from our eye, each with the colour and strength of the lamps over it, the low ones first
  const bins = new Float32Array(128), sum = new Float32Array(128);
  function over() {
    sum.fill(0); const I = site.inst, e = site.f.eye; let all = 0; const A = [0, 0, 0];
    for (let o = 0; o < site.n * 16; o += 32) { const l = Math.min(1.5, I[o + 3]); if (l < 0.03 || o === site.hero * 16) continue; const dx = I[o] - e[0], dz = e[2] - I[o + 2]; if (dz < 4) continue; const a = Math.atan2(dx, dz), b = (a / 2.5 + 0.5) * 32 - 0.5; if (b < 0 || b >= 31) continue; const w = l * Math.exp(-3 * Math.max(0, (I[o + 1] - e[1]) / Math.hypot(dx, dz) - 0.05)), i = b | 0, t = b - i; for (const [j, q] of [[i, w * (1 - t)], [i + 1, w * t]]) { sum[j * 4] += I[o + 8] * q; sum[j * 4 + 1] += I[o + 9] * q; sum[j * 4 + 2] += I[o + 10] * q; sum[j * 4 + 3] += q; } all += w; A[0] += I[o + 8] * w; A[1] += I[o + 9] * w; A[2] += I[o + 10] * w; }
    for (let i = 0; i < 32; i++) { let r = A[0] * 0.012, g = A[1] * 0.012, b = A[2] * 0.012, n = all * 0.012; for (let d = -2; d <= 2; d++) { const j = i + d, q = [0.36, 0.24, 0.08][Math.abs(d)]; if (j < 0 || j > 31) continue; r += sum[j * 4] * q; g += sum[j * 4 + 1] * q; b += sum[j * 4 + 2] * q; n += sum[j * 4 + 3] * q; } const m = Math.max(r, g, b, 1e-4), l = Math.min(r, g, b) * 0.22; bins[i * 4] = (r - l) / (m - l); bins[i * 4 + 1] = (g - l) / (m - l); bins[i * 4 + 2] = (b - l) / (m - l); bins[i * 4 + 3] = 1 - Math.exp(-n / ((site.n / 4096) * 26)); }
  }

  // glow 0..1: the show's own light on towers, bridge and spires, also on the bare picture. dark 0..1: the lights go out, district by district, toward the amber lamp.
  // k: how far the shore is drawn; life: how far its life has woken, on its own if k is 0. front { x, z, r, w }, light { x, y, z, color, power } in world metres.
  // train: metres along the bridge to start from. gulls: seconds since they were startled; without it the front startles them as it passes.
  function draw(o) {
    const k = o.k ?? 1, life = clamp(o.life ?? 0); const glow = clamp(o.glow ?? 0), dark = clamp(o.dark ?? 0); if (k <= 0 && life <= 0 && glow <= 0 && dark <= 0) return; const f = site.f, L = o.light ? { ...o.light, power: o.light.power ?? 1 } : shining(), fr = o.front, idle = site.now.idle, col = L.color || [1, 0.85, 0.7], P = new Float32Array(f.proj), N = 12, X = 7000; P[10] = (X + N) / (N - X); P[14] = (2 * X * N) / (N - X); const VP = m4.mul(P, f.view), px = f.h * 0.5 * f.proj[5], ho = site.hero * 16, mid = f.eye[0] + ((site.inst[ho] - f.eye[0]) * (f.eye[2] + 900)) / Math.max(5, f.eye[2] - site.inst[ho + 2]); if (glow > 0) over();
    const use = (p) => { gl.useProgram(p.p); const U = p.u; gl.uniformMatrix4fv(U.uVP, false, VP); gl.uniform3fv(U.uEye, f.eye); gl.uniform2f(U.uRes, w, h); gl.uniform1f(U.uPx, px); gl.uniform1f(U.uSeed, (o.seed || 0) % 64); gl.uniform1f(U.uK, k); gl.uniform1f(U.uHour, hour.k); gl.uniform4f(U.uFront, fr?.x || 0, fr?.z || 0, fr ? fr.r : -1, fr?.w || 0); gl.uniform4f(U.uLight, L.x, L.y, L.z, L.power); gl.uniform3fv(U.uLightC, col); gl.uniform1f(U.uTime, idle); gl.uniform1f(U.uLife, life); gl.uniform1f(U.uGlow, glow); gl.uniform1f(U.uDark, dark); gl.uniform1f(U.uMid, clamp(mid, -900, 900)); if (glow > 0) gl.uniform4fv(U.uBin, bins); gl.uniform1f(U.uErase, 0); return U; };
    sheet.bind(); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.CULL_FACE); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    if (dark > 0) { const U = use(pd); gl.uniform1f(U.uErase, 1); tex(1, o.raw, U.uRaw); gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.bindVertexArray(vd); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, own); gl.disable(gl.BLEND); gl.depthMask(true); }
    use(pw); gl.bindVertexArray(vw); gl.drawElements(gl.TRIANGLES, ix.length, gl.UNSIGNED_INT, 0); gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    if (life > 0) { trains(idle, o.train ?? 700); gl.bindBuffer(gl.ARRAY_BUFFER, bt); gl.bufferSubData(gl.ARRAY_BUFFER, 0, train); use(pd); gl.bindVertexArray(vt); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, TRAIN); }
    if (k > 0 || glow > 0) { use(pe); gl.bindVertexArray(ve); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 14, nEdge); }
    if (k > 0 || dark > 0) { use(pd); gl.bindVertexArray(vd); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, own); }
    if (life > 0) { use(pd); gl.bindVertexArray(vlife); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, woken + answer); const g = o.gulls ?? (fr ? (fr.r - 170) / 45 : -1); if (g > 0 && g < 18) { const U = use(pg); gl.uniform1f(U.uGull, g); gl.uniform3fv(U.uInk, [0.80, 0.80, 0.80].map((v, i) => v * (0.55 + 0.45 * col[i]))); gl.bindVertexArray(vg); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 26, 9); } }
    gl.disable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LESS); sheet.resolve();
    gl.bindFramebuffer(gl.FRAMEBUFFER, o.to ?? null); gl.viewport(0, 0, w, h);
    if (dark > 0) { const U = use(ps), v = f.view, x = 1 / f.proj[0], y = 1 / f.proj[5]; tex(0, site.tex, U.uSite); tex(1, o.raw, U.uRaw); gl.uniform4f(U.uLamp, site.inst[ho], site.inst[ho + 1], site.inst[ho + 2], Math.min(1, site.inst[ho + 3])); gl.uniformMatrix3fv(U.uRay, false, [v[0] * x, v[4] * x, v[8] * x, v[1] * y, v[5] * y, v[9] * y, -v[2], -v[6], -v[10]]); gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    gl.useProgram(pl.p); tex(0, sheet.tex, pl.u.uS); tex(1, site.tex, pl.u.uSite); tex(2, o.raw, pl.u.uRaw); gl.uniform2f(pl.u.uRes, w, h); gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.BLEND); gl.bindVertexArray(null); gl.activeTexture(gl.TEXTURE0);
  }
  return Object.assign(draw, { stats: { edges: nEdge, lights: own, woken, answer } });
}

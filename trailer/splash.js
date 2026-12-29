// The splash, drawn. Fifteen leaves of water stand on the very surface of the site's crown (whale.js, crown()): same ellipse,
// same points, same lean, ribs where its columns of lamps are. How high a leaf has risen is read from the machines of its own
// stretch, so it climbs, sways and stands with them. Pattern lives on the water, in metres along the wall and up the flow.
import { expose } from './expose.js';
import { uAt, FRONT } from './whale.js';
import { unpack } from '/site/js/show.js';
import { program, target, FULL_VS } from '/site/js/parts/gl.js';
const PI = Math.PI, TAU = PI * 2, HX = -32, HZ = -292, A = 84, B = 38, POINTS = 15, TURN = TAU / POINTS, BINS = 96, GAP = 3.05; // crown() in whale.js, for 4096 machines
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), ss = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const HANDS = `
float gl(float c){ return max(length(vec2(dFdx(c),dFdy(c))),1e-6); }
float pen(float c,float g,float w){ float W=max(w,3.); return (1.-smoothstep(W*.5-.5,W*.5+.5,abs(c)/g))*smoothstep(.4,3.,w); } // a line too thin to show grows faint, it does not break into dots
float cut(float c){ return smoothstep(-.6,.6,c/gl(c)); }
float strokes(float q,float along,float d){ float id=floor(q), w=clamp(d+(vn(vec2(id*7.13,along))-.5)*.5*smoothstep(0.,.12,d)*smoothstep(1.,.88,d),0.,1.), t=abs(fract(q)-.5)*2., g=max(fwidth(q)*2.,1e-4); return w<=.015?0.:mix(smoothstep(t-g*.7,t+g*.7,w*1.04),w,smoothstep(.7,1.4,g)); }`;
const VS = `#version 300 es
precision highp float; layout(location=0) in vec4 aB; layout(location=1) in vec4 aH; layout(location=2) in vec4 aN; layout(location=3) in vec4 aL;
uniform sampler2D uG; uniform mat4 uVP; uniform float uT,uSpill,uFar; out vec3 vP,vN; out vec4 vH,vL; out float vG;
void main(){ float b=aL.w; int i=int(b); float g=mix(texelFetch(uG,ivec2(i%${BINS},0),0).r,texelFetch(uG,ivec2((i+1)%${BINS},0),0).r,fract(b)); if(aB.w<0.) g*=uFar; // the far wall waits until the body is out of the way
  float h=aH.x, sw=sin(uT*.9+aH.w*.25+aB.x*.05), up=h*(1.+.03*sw)*(1.-.55*uSpill)*g, go=uSpill*(6.+h*.30)+.6*sw-(1.-g)*(4.+h*.34+h*h*.0031); vec3 P=vec3(aB.x+aB.z*go,up,aB.y+aB.w*go); vP=P; vN=aN.xyz; vH=aH; vL=aL; vG=g; gl_Position=uVP*vec4(P,1.); }`;
const FS = (NOISE) => `#version 300 es
precision highp float; in vec3 vP,vN; in vec4 vH,vL; in float vG; out vec4 o; ${NOISE} ${HANDS}
uniform vec3 uEye,uKey; uniform vec2 uRes; uniform float uSeed,uT,uLeave,uK; float u;
void main(){ if(vG<.02) discard; u=uRes.y*.001; float h=vH.x,H=vH.y,off=vH.z,id=vH.w, s=vL.x, sd=off<0.?-1.:1., f=clamp(h/H,0.,1.); vec3 V=normalize(uEye-vP),N=normalize(vN); float inner=step(dot(N,V),0.); if(inner>.5) N=-N;
  float bo=(vn(vec2(s*.8,h*.35)+uSeed*7.3)-.5)*.22, tip=exp(-pow(off/.30,2.));
  // the upper edge: claws of foam, swept away from the middle of the leaf, each its own size
  float cw=6.6, x=(s-sd*(h-H)*.55)/cw+id*.37, t=fract(sd>0.?x:-x), ci=floor(x), r=h1(vec2(ci,id+3.)); float claw=smoothstep(0.,.10,t)*pow(1.-t,1.9)*(2.+13.*r*r)*(.6+.7*tip), E=H-3.+claw-h+bo*2.;
  float side=(vL.y-abs(off))*${(TURN * 60).toFixed(2)}+(vn(vec2(h*.16,id*5.+sd))-.5)*3.2*smoothstep(4.,16.,h), edge=min(E,side+3.*smoothstep(14.,2.,h));
  // holes where the sheet has worn through, long, lying in the flow
  float ho=vn(vec2(s*.42+id*9.,h*.075-uT*.10))*.75+vn(vec2(s*1.1,h*.2-uT*.2))*.25, worn=mix(.02,.36,smoothstep(.45,1.02,f))+uLeave*.35; float hole=ho-worn; edge=min(edge,hole*13.*smoothstep(.2,.45,f)+20.*(1.-smoothstep(.2,.45,f)));
  float in0=cut(edge)*smoothstep(.04,.17,abs(dot(N,V))); if(in0<=0.) discard;
  float ph=id*2.4+s*.05, sway=(1.5*sin(h*.052+ph)+.6*sin(h*.13+ph*2.3))*smoothstep(3.,40.,h), q=s/${GAP}+sway+bo*.3, qq=s/(${GAP}*2.6)+sway*.55+id*.3, mass=vn(vec2(s*.085+sway*.4+id*5.,h*.030-.02*uT)), lam=dot(N,uKey)*.55+.30-.28*inner+.75*(mass-.5)+.16*f;
  float lit=max(cut(lam-.60),strokes(q+.5,h*.05,smoothstep(.38,.62,lam)*.9)), rib=strokes(qq,h*.045+id,smoothstep(.30,.95,f+.35*(lam-.4))*.52), deep=max(cut(.18-lam),strokes(q*.8,h*.04+7.,(1.-smoothstep(.16,.46,lam))*.9));
  vec3 d0=vec3(.014,.034,.120), d1=vec3(.026,.078,.225), d2=vec3(.055,.170,.390), d3=vec3(.215,.445,.690), foam=vec3(.700,.815,.890), foam2=vec3(.330,.480,.700);
  vec3 c=mix(d1,d2,lit); c=mix(c,d0,deep); c=mix(c,mix(d2,d3,max(lit,smoothstep(.5,.9,f))),rib);
  // the lip: lobes of foam hang down from the edge, a shaded side to each, one broken line under them
  float tq=qq*1.9+.3, tt=abs(fract(tq)-.5)*2., tl=h1(vec2(floor(tq),id+7.)); float lo=1.1+(1.-tt*tt)*(1.6+13.*tl*tl*tl)+1.2*tip, L=lo-min(E,side*2.2+1.+22.*smoothstep(.75,.45,f))+bo*3.; float fo=cut(L)*step(h,H+14.); float rim2=cut(1.9-hole*13.)*smoothstep(.55,.8,f)*(1.-fo);
  float fsh=max(cut(.36-lam+.02*sin(q)),strokes(q*1.5,h*.1,.42*smoothstep(1.4,.2,min(L,E))+.25*(1.-smoothstep(.3,.7,lam)))); vec3 fc=mix(foam,foam2,fsh); c=mix(c,fc,fo); c=mix(c,mix(d3,foam,.5),rim2);
  // foam at the foot
  float big=vn(vec2(s*.050+3.+uT*.12,uT*1.1)), prof=.8+13.*big*big*big, y1=abs(fract(s/6.3+.5*vn(vec2(s*.11,2.))+.12*sin(uT*.5))-.5)*2., y2=abs(fract(s/3.7+.31+.5*vn(vec2(s*.17,5.)))-.5)*2., y3=abs(fract(s/8.9+.6*vn(vec2(s*.08,9.)))-.5)*2.;
  float top=prof*1.25+(.9+.22*prof)*sqrt(max(0.,1.-y1*y1)), t2=prof*.62+(.7+.20*prof)*sqrt(max(0.,1.-y2*y2)), t3=prof*.22+(.6+.13*prof)*sqrt(max(0.,1.-y3*y3)), ft=cut(top-vP.y); // three banks of foam, one before the other
  vec3 fm=mix(foam2,foam,cut(vP.y-top+.55+.12*prof)); float in2=cut(t2-vP.y), in3=cut(t3-vP.y); fm=mix(fm,mix(mix(foam2,d3,.45),mix(foam,foam2,.25),cut(vP.y-t2+.5+.10*prof)),in2); fm=mix(fm,mix(d2,foam2,cut(vP.y-t3+.45+.08*prof)),in3); c=mix(c,fm,ft);
  float hw=smoothstep(.35,.75,vn(vec2(s*.21,6.))), hl=max(pen(top-vP.y,gl(top-vP.y),2.1*u*hw),pen(t2-vP.y,gl(t2-vP.y),1.4*u*(1.-hw)))*step(.05,hw)*step(hw,.95)*smoothstep(1.,3.,prof); float br=smoothstep(.25,.6,vn(vec2(s*.22,id*3.+uSeed*.05))); float line=pen(L,gl(L),2.3*u*br*(1.-fo*.0))*step(.02,br)*.9; line*=1.-ft; line=max(line,hl); float s1=smoothstep(6.,20.,h)*vn(vec2(h*.11,id)); line=max(line,pen(side-.5,gl(side),3.*u*s1)*step(.02,s1)*(1.-fo)*(1.-ft)); line=max(line,pen(abs(fract(q+.5)-.5),gl(q),2.*u*smoothstep(.62,.9,vn(vec2(floor(q)*3.1,h*.05+2.))))*step(.62,vn(vec2(floor(q)*3.1,h*.05+2.)))*(1.-fo)*smoothstep(.0,.12,min(fract(q),1.-fract(q))+.12)*(1.-ft)); line*=1.-smoothstep(.42,.85,fwidth(h)*uRes.y/1080.); /* seen edge-on a line would fall apart into dots */
  c=mix(c,vec3(.006,.014,.055),line); c*=mix(vec3(1.),vec3(.20,.36,.62),inner);
  // thin water lets the night through; it goes as it came, in strokes along the flow, from the tips down
  float al=mix(.97,mix(.62,.90,max(rib,lit*.6)),smoothstep(.30,.95,f)); al=max(al,max(fo,ft)*.96); al=mix(al,1.,line);
  float gone=clamp(uLeave*1.9-(1.-f)*.75-.15*vn(vec2(s*.06,id)),0.,1.); if(gone>0.) al*=strokes(s/1.75+.1*sin(h*.2),h*.05+3.,1.03-gone*1.08);
  float in1=clamp(uK*1.6-.6*f,0.,1.); if(in1<1.) al*=strokes(s/2.1,h*.05,in1);
  float wd=smoothstep(.0,4.6,vP.y-2.4*vn(vec2(s*.12,uT*.3))); if(wd<1.) al*=strokes(vP.y/1.15+.8*sin(s*.09+uT*.6),s*.05,wd*1.05);
  al*=in0; if(al<.004) discard; o=vec4(c*al,al); }`;
// drops: the machines that fly loose above the edge each carry one
const DROP_VS = `#version 300 es
precision highp float; layout(location=0) in vec4 aP; layout(location=1) in vec4 aV; uniform mat4 uVP; uniform vec2 uRes; uniform float uPx; out vec2 q; flat out vec2 vR;
void main(){ q=vec2(gl_VertexID&1,(gl_VertexID>>1)&1)*2.-1.; vec4 a=uVP*vec4(aP.xyz,1.),b=uVP*vec4(aP.xyz-aV.xyz*.2,1.); vec2 d=(a.xy/a.w-b.xy/b.w)*uRes*.5; float l=length(d); vec2 x=l>.01?d/l:vec2(0,1); float r=aP.w*uPx/a.w, e=1.+min(.9,length(aV.xyz)*.055); vR=vec2(r,e); q*=1.15; vec2 s=x*q.x*r*e+vec2(-x.y,x.x)*q.y*r/sqrt(e); gl_Position=r<=.2?vec4(2,2,2,1):a+vec4(s/uRes*2.*a.w,0.,0.); }`;
const DROP_FS = `#version 300 es
precision highp float; in vec2 q; flat in vec2 vR; uniform float uK; out vec4 o; void main(){ vec2 p=q; p.y*=1.+.55*smoothstep(.2,-1.,p.x); float d=length(p), g=fwidth(d); float a=1.-smoothstep(1.-g,1.,d); if(a<=0.) discard; float in2=1.-smoothstep(.78-g,.78,d), hi=1.-smoothstep(.55-g,.55,length(p-vec2(.12,.22))); vec3 c=mix(vec3(.030,.080,.200),vec3(.170,.360,.620),in2); c=mix(c,vec3(.62,.79,.91),hi); a*=uK; o=vec4(c*a,a); }`;
// the ring of foam that runs out over the water, on the site's own ring of light
const RING_VS = `#version 300 es
precision highp float; uniform mat4 uVP; uniform float uR; out vec2 vC; out vec2 vW; void main(){ float a=float(gl_VertexID>>1)/360.*6.2831853, r=max(0.,uR+(float(gl_VertexID&1)*40.-34.)); vC=vec2(a,r); vec2 p=vec2(${HX}.+cos(a)*r,${HZ}.+sin(a)*r); vW=p; gl_Position=uVP*vec4(p.x,.35,p.y,1.); }`;
const RING_FS = (NOISE) => `#version 300 es
precision highp float; in vec2 vC,vW; uniform float uR,uK,uT; uniform vec2 uRes; uniform vec3 uEye; out vec4 o; ${NOISE} ${HANDS}
void main(){ float u=uRes.y*.001; vec2 w=vW*.05; float wob=(vn(w+uT*.05)-.5)*9.+(vn(vW*.17-uT*.1)-.5)*3., d=vC.y-uR+wob, a=0.; vec3 c=vec3(.62,.78,.92);
  for(float i=0.;i<4.;i++){ float at=-i*(5.2+i*1.3), n=vn(vec2(vC.x*(21.-i*3.)+i*17.,i*5.+uR*.012)), k=smoothstep(.36+.07*i,.66+.05*i,n); float x=d-at-(vn(vW*.09+i*9.)-.5)*5.; a=max(a,pen(x,gl(x),(3.6-.65*i)*u*k)*step(.03,k)*(1.-.17*i)); }
  float lace=vn(vW*vec2(.30,.16)+3.)-.60, band=smoothstep(-12.,-3.,d)*smoothstep(2.,0.,d); a=max(a,.55*cut(lace+.10*band-.10)*band*step(fwidth(vW.y),6.)*smoothstep(150.,230.,vC.y<1e9?distance(vW,uEye.xz):0.)); a*=uK*smoothstep(30.,130.,distance(vW,uEye.xz)); if(a<.004) discard; o=vec4(c*a,a); }`;
// The bow wave: a few low, round swells, one before the other, that well up where the body touches, at the tail first, then toward the
// head. They lie before the ellipse of the splash's crown (splash.js), whose leaves rise through them; before film 250 they have sunk.
const SWELL = [[34, 26, 9, 244.0, 2], [6, 34, 14, 244.5, 0], [-30, 40, 17, 245.0, 5], [-70, 36, 15, 245.6, 1], [-104, 30, 12, 246.2, 6], [18, 24, 7, 245.2, 13], [-48, 30, 8, 245.8, 14], [-88, 24, 7, 246.5, 15]]; // x, half width, height, when, metres nearer to us
const BOW_VS = `#version 300 es
precision highp float; uniform mat4 uVP; uniform float uT; uniform vec4 uS; uniform float uNear; out vec2 vC; out vec3 vS; out vec3 vP;
void main(){ int c=gl_VertexID/6, k=gl_VertexID%6; vec2 g=vec2(c%40+(k==1||k==3||k==4?1:0),c/40+(k==2||k==4||k==5?1:0))/vec2(40.,14.); float t=uT-uS.w, up=smoothstep(0.,1.9,t), sink=1.-smoothstep(246.9,248.9,uT), W=uS.y*(.45+.55*up)*(1.+.10*max(0.,t)), H=uS.z*up*sink*(1.+.05*sin(uT*1.7+uS.x));
  float l=g.x*3.-1.85, h=g.y*1.2, x=uS.x-3.*max(0.,t)*step(uS.x,0.)+l*W, e=clamp((uS.x+32.)/90.,-1.,1.); vC=vec2(l,h); vS=vec3(W,H,uS.x); vP=vec3(x,h*H,-292.+38.*sqrt(1.-e*e)+uNear+2.5*max(0.,t)); gl_Position=uVP*vec4(vP,1.); }`;
const BOW_FS = (NOISE) => `#version 300 es
precision highp float; in vec2 vC; in vec3 vS,vP; out vec4 o; uniform vec2 uRes; uniform float uT,uK,uSeed; ${NOISE}
float gl(float c){ return max(length(vec2(dFdx(c),dFdy(c))),1e-6); } float pen(float c,float g,float w){ return 1.-smoothstep(w*.5-.5,w*.5+.5,abs(c)/g); } float cut(float c){ return smoothstep(-.6,.6,c/gl(c)); }
float strokes(float q,float along,float d){ float id=floor(q), w=clamp(d+(vn(vec2(id*7.13,along))-.5)*.5*smoothstep(0.,.12,d)*smoothstep(1.,.88,d),0.,1.), t=abs(fract(q)-.5)*2., g=max(fwidth(q)*2.,1e-4); return w<=.015?0.:mix(smoothstep(t-g*.7,t+g*.7,w*1.04),w,smoothstep(.7,1.4,g)); }
float hill(float l){ float c=cos(clamp(l,-1.,1.)*1.5708); return c*c*(1.6-.6*c); }
void main(){ float u=uRes.y*.001, W=vS.x, H=vS.y, id=vS.z; if(H<.25) discard; float h=vC.y, l=vC.x+.60*h*h-.12*h, m=l*W, y=h*H, bo=(vn(vec2(m*.6,y*.4)+uSeed*7.3)-.5)*.16; // the crest leans over toward the head
  float P=hill(l+.05*sin(m*.12+id+uT*.5))*(1.+.07*sin(m*.21+id*3.+uT*.8)), E=(P-h)*H+bo, in0=cut(E); if(in0<=0.) discard;
  float side=smoothstep(.45,-.55,l), crest=smoothstep(.25,.75,h), lam=.30+.55*(1.-side)*.6+.42*h+.35*(vn(vec2(m*.05+id,h*1.5))-.5);
  vec3 d0=vec3(.014,.034,.120), d1=vec3(.026,.078,.225), d2=vec3(.055,.170,.390), d3=vec3(.215,.445,.690), foam=vec3(.700,.815,.890), foam2=vec3(.330,.480,.700), c=mix(d1,d2,cut(lam-.52)); c=mix(c,d0,cut(.34-lam));
  float fl=E/(1.3+.07*W)+.35*sin(m*.05+id), rib=strokes(fl,m*.05+id,.52*smoothstep(.10,.6,h)*smoothstep(-1.1,-.1,l)*smoothstep(1.,.5,l)), hol=cut((.30-length(vec2((l+.30)*1.5,(h-P*.62)*1.25)))*H*.5); c=mix(c,d0,hol*.85); c=mix(c,mix(d2,d3,.75),rib); // tones run with the swell, one inside the other
  float lq=m*.21+id+1.1*vn(vec2(m*.10,id))+E*.10, lt=abs(fract(lq)-.5)*2., lr=h1(vec2(floor(lq),id)), lob=(1.-lt*lt)*lr*lr, front=smoothstep(.55,-.25,l), lw=(.35+(.75+3.*lob)*crest*(.45+.55*front))*min(1.,H*.12)*smoothstep(-1.,-.5,l)*smoothstep(1.,.2,l), Lp=lw-E, fo=cut(Lp); c=mix(c,mix(foam,foam2,cut(.42*lw-(lw-E)-.10)*step(.7,lw)),fo); // the lip, with its shaded underside
  float in2=lw*.0+2.2+2.4*lob-E, l2=pen(in2,gl(in2),1.7*u*crest*smoothstep(.35,.8,vn(vec2(m*.13,id+2.)))); c=mix(c,d3,l2*(1.-fo));
  float y1=abs(fract(m/6.3+.5*vn(vec2(m*.11,id)))-.5)*2., y2=abs(fract(m/4.1+.31)-.5)*2., pr=min(1.,H*.1)*(.5+3.8*pow(vn(vec2(m*.06+id,uT*.12)),2.))*smoothstep(1.,.6,abs(l)), top=pr*1.1+(.3+.35*pr)*sqrt(max(0.,1.-y1*y1)), t2=pr*.4+.5*sqrt(max(0.,1.-y2*y2))*min(1.,pr), ft=cut(top-y); c=mix(c,mix(mix(foam2,foam,cut(y-top+.4+.15*pr)),mix(foam2,d3,.4),cut(t2-y)),ft);
  float br=smoothstep(.30,.65,vn(vec2(m*.10,id*3.))), line=max(pen(Lp,gl(Lp),2.4*u*br)*step(.02,br)*step(.4,lw)*.9,pen(E-.12,gl(E),1.8*u*smoothstep(.1,.6,l))*step(.12,l)); c=mix(c,vec3(.006,.014,.055),line);
  float al=mix(.97,.86,crest); al=max(al,max(fo,ft)*.98); float wd=smoothstep(0.,1.8,y-.9*vn(vec2(m*.14,uT*.3))); if(wd<1.) al*=strokes(y/.8+.6*sin(m*.10+uT*.6),m*.05,wd*1.05);
  al*=in0*uK*(1.-smoothstep(249.2,249.8,uT)); if(al<.004) discard; o=vec4(c*al,al); }`;
// The wave is the crown before it is one: the same leaves, low and opaque, their middles thrown outward as curling lips. uM: 0 wave, 1 crown.
// Two more layers of them lie behind, shifted; they close up with the first as the lips stretch into the spikes.
const WAVE = `uniform vec4 uL[${POINTS}]; uniform vec3 uLay; uniform float uM,uClock;
vec3 wave(vec4 B,float h,float H,float off,int q){ vec4 l=uL[q]; float cx=abs(B.x-B.z*h*.34+32.)/90., up=smoothstep(0.,3.3,uClock-245.4-(30.-B.x)*.006), t=h/H, lip=exp(-pow(off/.40,2.)), c=l.z*(.25+.75*lip)*smoothstep(245.6,247.6,uClock);
  float E=up*(33.*(1.-.62*smoothstep(.62,1.08,cx))+l.x*lip*smoothstep(246.6,249.6,uClock)+1.6*sin(uClock*1.1+l.w))*uLay.y; return vec3(B.x-B.z*h*.30+uLay.x+l.y*E*(.13*t*t+.40*c*pow(t,5.)),E*(t-.30*c*pow(t,6.)),B.y-B.w*h*.20); }`;
const WVS = VS.replace('void main(){', WAVE + ' void main(){').replace('vP=P;', 'if(aB.w>=0.) P=mix(wave(aB,h,aH.y,aH.z,int(aH.w+.5)),P,uM); else P.y*=smoothstep(0.,.6,uM); vP=P;');
const WFS = (NOISE) => { let f = FS(NOISE); const r = (a, b) => { if (f.split(a).length !== 2) throw new Error('splash wave: ' + a); f = f.replace(a, () => b); };
  r('uniform vec3 uEye,uKey;', 'uniform vec3 uEye,uKey,uLay; uniform float uM,uClock;'); r('if(vG<.02) discard;', 'if(vG<.02&&uM>.6) discard; if(vP.y<.02) discard;');
  r('(.6+.7*tip), E=', '(.6+.7*tip)*mix(mix(.06,.42,smoothstep(247.8,249.4,uClock)),1.,uM), E='); r('float hole=ho-worn;', 'float hole=ho-worn*uM+(1.-uM)*.6;');
  r(', edge=min(E,side', '; side+=uLay.z*(1.-uM)*30.; float edge=min(E,side'); r('float side=(vL.y', 'float side; side=(vL.y');
  r('smoothstep(.04,.17,abs(dot(N,V)))', 'mix(1.-smoothstep(1.2,3.5,fwidth(h)),smoothstep(.04,.17,abs(dot(N,V))),uM)'); r('c*=mix(vec3(1.),vec3(.20,.36,.62),inner);', 'c*=mix(vec3(1.),vec3(.20,.36,.62),inner); c*=mix(vec3(1.),vec3(.48,.63,.82),uLay.z*(1.-uM));');
  r('float gone=clamp(', 'al=mix(1.,al,uM)*(1.-uLay.z*smoothstep(.70,1.,uM)); float gone=clamp('); return f; };
// What the wave shows in the water: blue dabs lying in rows, where the lamps alone would be grey.
const MIR_VS = `#version 300 es
precision highp float; uniform mat4 uVP; out vec3 vW; void main(){ vec2 g=vec2(gl_VertexID&1,gl_VertexID>>1); vW=vec3(mix(-190.,130.,g.x),.05,mix(-240.,-109.,g.y)); gl_Position=uVP*vec4(vW,1.); }`;
const MIR_FS = (NOISE) => `#version 300 es
precision highp float; in vec3 vW; out vec4 o; uniform sampler2D uSite,uRaw,uE; uniform vec2 uRes; uniform vec3 uEye; uniform float uT,uK; ${NOISE}
float dab(float X,float r,float len,float s,float few){ float id=floor(r), cx=X/len+h1(vec2(id,s))*9.+.25*sin(uT*.9+id*2.3), ci=floor(cx), h=h1(vec2(ci+s*7.,id)), L=.18+.30*h1(vec2(ci,id+31.)), e=1.-pow((fract(cx)-.5)/L,2.), y=fract(r)-.5+.16*sin(cx*5.+id); return step(few,h)*smoothstep(0.,.14,sqrt(max(e,0.))*(.16+.26*h)-abs(y)); }
void main(){ vec2 uv=gl_FragCoord.xy/uRes; float Dw=uEye.z-vW.z, Dp=uEye.z+244., X=uEye.x+(vW.x-uEye.x)*Dp/Dw, Y=uEye.y*(Dp-Dw)/Dw;
  float yy=max((1.-uv.y)*1000.-688.,0.), row=24.*log(1.+yy/55.), wob=10.*(vn(vec2(row*.9,uT*.5))-.5)+14.*(vn(vec2(row*.23,uT*.2+5.))-.5), Xs=X+wob, i=clamp(Xs+170.,0.,268.9); int k=int(i); float H=mix(texelFetch(uE,ivec2(k,0),0).r,texelFetch(uE,ivec2(k+1,0),0).r,fract(i));
  float in0=smoothstep(16.,-14.,Y-H)*smoothstep(1.,16.,H); vec3 li=max(texture(uSite,uv).rgb-texture(uRaw,uv).rgb,0.); float l=dot(li,vec3(.33)), warm=smoothstep(.03,.14,li.r-li.b);
  float a1=dab(X,row,15.+row*.25,1.,.42)*in0, a2=dab(X+4.,row*1.0+.5,9.+row*.15,5.,.68)*in0;
  float t=clamp(.55*in0+smoothstep(.01,.10,l),0.,1.)*(1.-warm); vec3 c=vec3(.016,.045,.130)+vec3(.55,1.05,1.75)*l*.85; float a=t*.72; // the lamps' grey glitter, in the wave's blue
  a1*=.7; a2*=.55; c=mix(c,vec3(.050,.150,.345)+vec3(.3,.6,1.)*l*.5,a1); a=max(a,a1*.85); c=mix(c,vec3(.190,.385,.610),a2); a=max(a,a2*.85); a*=uK*(1.-.8*warm); if(a<.004) discard; o=vec4(c*a,a); }`;
// The wave stands before the city: the long lights of the windows behind it are gone from the water at its foot.
const DIM = `#version 300 es
precision highp float; in vec3 vW; out vec4 o; uniform sampler2D uSite,uRaw; uniform vec2 uRes; uniform vec3 uEye; uniform float uK;
void main(){ vec2 uv=gl_FragCoord.xy/uRes; float X=uEye.x+(vW.x-uEye.x)*(uEye.z+244.)/max(uEye.z-vW.z,1.); vec3 r=texture(uRaw,uv).rgb, li=max(texture(uSite,uv).rgb-r,0.); float a=smoothstep(-136.,-108.,X)*smoothstep(72.,44.,X)*uK*.9; if(a<.004) discard; vec3 c=vec3(min(r.r,r.b*.50+.004),min(r.g,r.b*.80+.004),r.b); /* only what is warm goes: ripples and blue stay as they are */ o=vec4((1.-(1.-c)*(1.-li))*a,a); }`;
const ADD = `#version 300 es
precision highp float; in vec2 vUv; uniform sampler2D uLay; out vec4 o; void main(){ o=texture(uLay,vUv)*.25; }`;
const PUT = `#version 300 es
precision highp float; in vec2 vUv; uniform sampler2D uLay,uSite,uRaw; out vec4 o; void main(){ vec4 a=texture(uLay,vUv); if(a.a<=0.) discard; vec3 c=a.rgb/a.a, li=max(texture(uSite,vUv).rgb-texture(uRaw,vUv).rgb,0.); o=vec4((1.-(1.-c)*(1.-li))*a.a,a.a); }`;

export async function create(gl, { w, h, site, noise, samples = 4 }) {
  const { build, peek } = await expose('parts/whale.js', [['const arc = [0]; for', '__peek.jet = jet; __peek.cr = cr; const arc = [0]; for']]); build(site.n); const { jet, cr } = peek; // its crown: each machine's place in it, and when it goes there
  const seat = unpack(await (await fetch(`/site/data/show-${site.n}.bin`)).arrayBuffer(), site.n).perms.whale;
  const arc = [0], N = 1440; for (let i = 1; i <= N; i++) { const a = (i / N) * TAU - PI, b = a - TAU / N; arc.push(arc[i - 1] + Math.hypot(A * (Math.cos(a) - Math.cos(b)), B * (Math.sin(a) - Math.sin(b)))); } const along = (a) => { const k = clamp(((a + PI) / TAU) * N, 0, N - 1e-3), i = k | 0; return arc[i] + (arc[i + 1] - arc[i]) * (k - i) + Math.floor((a + PI) / TAU) * arc[N]; };
  const high = (a, q, off) => 34 + 10 * (.5 - .5 * Math.sin(a)) + 5 * Math.sin(a * 7 + 1) + (20 + 42 * jet[q][1]) * Math.exp(-((off / (.24 + .14 * jet[q][2])) ** 2)), bin = (a) => ((((a + PI) / TAU) % 1) + 1) % 1 * BINS;
  // ---- leaves: a grid each, from valley to valley, a little wider than its share so they overlap
  const b0 = [], b1 = [], b2 = [], b3 = [], idx = [], leaves = [], grids = [], U = 44, R = 30, mid = (q) => (q + jet[((q % POINTS) + POINTS) % POINTS][0]) * TURN;
  for (let q = 0; q < POINTS; q++) {
    const a0 = (mid(q - 1) - (q === 0 ? 0 : 0) + mid(q)) / 2, m = mid(q), left = (q === 0 ? (mid(POINTS - 1) - TAU + m) / 2 : a0), right = q === POINTS - 1 ? (mid(0) + TAU + m) / 2 : (m + mid(q + 1)) / 2, ov = .09 * TURN, base = b0.length / 4, start = idx.length, P = [];
    for (let i = 0; i <= U; i++) for (let j = 0; j <= R; j++) { const a = left - ov + ((right - left + 2 * ov) * i) / U, off = (a - m) / TURN, half = (off < 0 ? m - left + ov : right + ov - m) / TURN, H = high(a, q, off), hh = (j / R) ** .9 * (H + 13), l = hh / 80, aa = a - clamp(off, -.6, .6) * TURN * .62 * Math.min(1, l * l * 1.7) * Math.exp(-((off / .42) ** 4)), out = 5 + hh * .34 + 20 * l * l - 1.7, ex = Math.cos(aa), ez = Math.sin(aa); P.push([HX + ex * (A + out), 3.2 * Math.min(1, hh / 6) + hh, HZ + ez * (B + out), ex, ez, hh, H, off, q, along(a), half, bin(a)]); }
    const at = (i, j) => P[clamp(i, 0, U) * (R + 1) + clamp(j, 0, R)];
    for (let i = 0; i <= U; i++) for (let j = 0; j <= R; j++) { const p = at(i, j), x = at(i + 1, j), y = at(i - 1, j), z = at(i, j + 1), v = at(i, j - 1), e = [x[0] - y[0], x[1] - y[1], x[2] - y[2]], g = [z[0] - v[0], z[1] - v[1], z[2] - v[2]]; let n = [e[1] * g[2] - e[2] * g[1], e[2] * g[0] - e[0] * g[2], e[0] * g[1] - e[1] * g[0]]; const l = Math.hypot(...n) * (n[0] * p[3] + n[2] * p[4] < 0 ? -1 : 1); n = n.map((c) => c / l); b0.push(p[0], p[2], p[3], p[4]); b1.push(p[1], p[6], p[7], p[8]); b2.push(...n, 0); b3.push(p[9], p[10], 0, p[11]); if (i < U && j < R) { const k = base + i * (R + 1) + j; idx.push(k, k + 1, k + R + 1, k + R + 1, k + 1, k + R + 2); } }
    const back0 = idx.length; for (let i = U - 1; i >= 0; i--) for (let j = 0; j < R; j++) { const k = base + i * (R + 1) + j; idx.push(k, k + 1, k + R + 1, k + R + 1, k + 1, k + R + 2); }
    grids.push({ q, m, at, front: Math.sin(m) > .02, X: HX + Math.cos(m) * A, im: Math.round(U * (m - left + ov) / (right - left + 2 * ov)) });
    leaves.push({ q, front: Math.sin(m) > .02, back: back0 * 4, start: start * 4, count: back0 - start, x: HX + Math.cos(m) * A, z: HZ + Math.sin(m) * B, d: 0 });
  }
  // ---- the machines: which stretch of wall each belongs to, how much it says about the height there, whether it flies loose
  const own = new Float32Array(site.n * 4), loose = []; for (let i = 0; i < site.n; i++) { const o = seat[i] * 9, aa = Math.atan2(cr[o + 3], cr[o + 2]); let q = 0, off = 9; for (let k = 0; k < POINTS; k++) { const m = mid(k); let d = (aa - m) / TURN; d = ((((d + POINTS / 2) % POINTS) + POINTS) % POINTS) - POINTS / 2; if (Math.abs(d) < Math.abs(off)) { off = d; q = k; } } const f = (cr[o + 4] - 3.2) / high(aa, q, off); own[i * 4] = bin(aa); own[i * 4 + 1] = ss(.40, .85, f); if (f > .97 && i !== site.hero) loose.push(i); }
  const [mir, bow, sheet, leaf, drop, ring, put, dim, add] = await Promise.all([program(gl, MIR_VS, MIR_FS(noise), 'splash mirror'), program(gl, BOW_VS, BOW_FS(noise), 'splash swells'), program(gl, WVS, WFS(noise), 'splash wave'), program(gl, VS, FS(noise), 'splash leaves'), program(gl, DROP_VS, DROP_FS, 'splash drops'), program(gl, RING_VS, RING_FS(noise), 'splash ring'), program(gl, FULL_VS, PUT, 'splash on picture'), program(gl, MIR_VS.replace('mix(-240.,', 'mix(-878.,').replace('mix(-190.,130.,', 'mix(-700.,600.,'), DIM, 'water before the splash'), program(gl, FULL_VS, ADD, 'splash samples')]);
  const buf = (data, loc, div = 0, use = gl.STATIC_DRAW) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, use); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 4, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(loc, div); return b; };
  const vao = gl.createVertexArray(), dv = gl.createVertexArray(), empty = gl.createVertexArray(); gl.bindVertexArray(vao); [b0, b1, b2, b3].forEach((b, i) => buf(new Float32Array(b), i)); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(idx), gl.STATIC_DRAW);
  const TORN = 170, hs = (i, k) => { const x = Math.sin(i * 91.7 + k * 47.3) * 43758.5453; return x - Math.floor(x); }, dp = new Float32Array((loose.length + TORN) * 4), dd = new Float32Array((loose.length + TORN) * 4); gl.bindVertexArray(dv); const bp = buf(dp, 0, 1, gl.DYNAMIC_DRAW), bd = buf(dd, 1, 1, gl.DYNAMIC_DRAW); gl.bindVertexArray(null);
  const SS = 2, lay = target(gl, w * SS, h * SS, { format: gl.RGBA8 }) /* drawn at twice the size and averaged: claws, holes and pen lines are cut in the shader, where multisampling does not reach */, sum = target(gl, w, h, { format: gl.RGBA16F }), JIT = [[-1, -3], [3, -1], [-3, 1], [1, 3]].map((v) => v.map((x) => x / 16)), GT = gl.createTexture(), G = new Float32Array(BINS), W = new Float32Array(BINS), T = new Float32Array(BINS); gl.bindTexture(gl.TEXTURE_2D, GT); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.R32F, BINS, 1); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  const tex = (k, t, l) => { gl.activeTexture(gl.TEXTURE0 + k); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(l, k); }, KEY = [-.62, .50, .60].map((v) => v / Math.hypot(.62, .5, .6));

  // the lips: the leaves nearest these places, how high, how far they curl; the others stay low. Left of the flipper they fall to the left, right of it to the right.
  const LIP = new Float32Array(POINTS * 4); for (const g of grids) LIP.set([2 + 5 * ((g.q * .618) % 1), g.X < -44 ? -1 : 1, .25, g.q * 2.1], g.q * 4);
  for (const [x, amp, curl] of [[-84, 25, .95], [-26, 46, .85], [18, 17, 1]]) { const g = grids.filter((g) => g.front && !g.lip).sort((a, b) => Math.abs(a.X - x) - Math.abs(b.X - x))[0]; g.lip = amp; LIP[g.q * 4] = amp; LIP[g.q * 4 + 2] = curl; }
  const LAYERS = [[-13, 1.06, 1], [12, .90, 1], [0, 1, 0]], turnTo = (c) => ss(249.3, 251.8, c), EDGE = new Float32Array(270), E2 = new Float32Array(270), pt = [0, 0, 0], ET = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, ET); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.R32F, 270, 1); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  const spill = (c) => ss(58, 67, uAt(c) * 56);
  function climb(clock) {
    const s = uAt(clock) * 56, I = site.inst;
    G.fill(0); W.fill(1e-3); for (let i = 0; i < site.n; i++) { const w0 = own[i * 4 + 1]; if (!w0) continue; const o = seat[i] * 9, x = (s - cr[o + 5]) / cr[o + 6], e = x <= 0 ? 0 : x >= 1 ? 1 : x * x * x * (x * (6 * x - 15) + 10), y = clamp(I[i * 16 + 1] / cr[o + 4], 0, 1.04), g = ss(.03, .34, x) * (y + (1 - y) * e * .3), b = own[i * 4], n = b | 0, r = b - n; G[n % BINS] += g * w0 * (1 - r); W[n % BINS] += w0 * (1 - r); G[(n + 1) % BINS] += g * w0 * r; W[(n + 1) % BINS] += w0 * r; }
    for (let p = 0; p < 3; p++) for (const a of [G, W]) { T.set(a); for (let i = 0; i < BINS; i++) a[i] = T[i] * .5 + (T[(i + 1) % BINS] + T[(i + BINS - 1) % BINS]) * .25; } for (let i = 0; i < BINS; i++) T[i] = G[i] / W[i];
  }
  // where a point of a leaf is now: the same sums as the two vertex shaders
  function place(p, L, clock, M) {
    const [x, h, z, ex, ez, , H, off, q] = p, b = p[11], n = b | 0, g = T[n % BINS] + (T[(n + 1) % BINS] - T[n % BINS]) * (b - n), sw = Math.sin(site.now.idle * .9 + q * .25 + x * .05), go = spill(clock) * (6 + h * .3) + .6 * sw - (1 - g) * (4 + h * .34 + h * h * .0031), l = q * 4;
    const cx = Math.abs(x - ex * h * .34 + 32) / 90, up = ss(0, 3.3, clock - 245.4 - (30 - x) * .006), t = h / H, lip = Math.exp(-((off / .4) ** 2)), c = LIP[l + 2] * (.25 + .75 * lip) * ss(245.6, 247.6, clock), E = up * (33 * (1 - .62 * ss(.62, 1.08, cx)) + LIP[l] * lip * ss(246.6, 249.6, clock) + 1.6 * Math.sin(clock * 1.1 + LIP[l + 3])) * L[1];
    const X = x - ex * h * .3 + L[0] * (1 - M) + LIP[l + 1] * E * (.13 * t * t + .4 * c * t ** 5), Y = E * (t - .3 * c * t ** 6), Z = z - ez * h * .2; pt[0] = X + (x + ex * go - X) * M; pt[1] = Y + (h * (1 + .03 * sw) * (1 - .55 * spill(clock)) * g - Y) * M; pt[2] = Z + (z + ez * go - Z) * M; return pt;
  }
  // how high the water stands, seen from the camera, metre by metre: whale.js puts out the lamps behind it, and the mirror below needs it
  let told = -1; const measure = () => { const clock = site.now.clock; if (told === clock) return; told = clock; climb(clock); EDGE.fill(0); if (clock < FRONT.from || clock >= FRONT.to) return; const M = turnTo(clock), e = site.f.eye;
    for (const L of LAYERS) for (const g of grids) if (g.front) for (let j = 12; j <= 27; j += 3) { let x0 = null, y0 = 0; for (let i = 0; i <= U; i += 4) { const p = g.at(i, j); if (p[1] > p[6] - 1) { x0 = null; continue; } const [X, Y, Z] = place(p, L, clock, M), [x, y] = FRONT.at(e, X, Y, Z); if (x0 !== null) { const a = Math.min(x0, x), b = Math.max(x0, x); for (let c = Math.max(0, Math.ceil(a + 170)); c <= Math.min(269, b + 170); c++) { const v = b - a < 1e-3 ? y : y0 + ((y - y0) * (c - 170 - x0)) / (x - x0); if (v > EDGE[c]) EDGE[c] = v; } } x0 = x; y0 = y; } }
    for (let p = 0; p < 16; p++) { E2.set(EDGE); for (let i = 1; i < 269; i++) EDGE[i] = E2[i] * .5 + (E2[i - 1] + E2[i + 1]) * .25; } };
  FRONT.edge = (x) => { measure(); const k = clamp(x + 170, 0, 268.999), i = k | 0; return EDGE[i] + (EDGE[i + 1] - EDGE[i]) * (k - i); };

  // k: how far it is drawn. It comes and goes by itself with the evening's clock. leave: 0 to 1, how far it has fallen apart
  const draw = ({ k = 1, seed = 0, raw, to = null, leave = null }) => {
    const now = site.now, f = site.f, clock = now.clock, s = uAt(clock) * 56, off = leave ?? clamp((clock - 258) / 4.4), I = site.inst; if (k <= 0 || off >= 1 || clock < 243.6 || clock > 264) return;
    // how far the wall has risen, stretch by stretch: the way its upper machines have made, checked against where they are
    measure();
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, GT); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, BINS, 1, gl.RED, gl.FLOAT, T);
    sum.bind(); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    for (const [jx, jy] of JIT) { const VP = Float32Array.from(f.viewProj); for (let c = 0; c < 16; c += 4) { VP[c] += ((2 * jx) / w) * VP[c + 3]; VP[c + 1] += ((2 * jy) / h) * VP[c + 3]; }
    lay.bind(); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); const sd = (seed % 97) * 1.37;
    const R0 = (clock - 244.08) * 23, rk = k * ss(0, 1.2, clock - 244.4) * (1 - ss(7.5, 13, clock - 244.08)); if (rk > 0) { gl.useProgram(ring.p); const U = ring.u; gl.bindVertexArray(empty); gl.uniformMatrix4fv(U.uVP, false, VP); gl.uniform1f(U.uR, R0); gl.uniform1f(U.uK, rk); gl.uniform1f(U.uT, clock); gl.uniform3fv(U.uEye, f.eye); gl.uniform2f(U.uRes, w * SS, h * SS); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 722); }
    for (const l of leaves) l.d = Math.hypot(l.x - f.eye[0], l.z - f.eye[2]); leaves.sort((a, b) => b.d - a.d);
    const wave = clock < FRONT.to, M = turnTo(clock), lp = wave ? sheet : leaf, U2 = lp.u; gl.useProgram(lp.p); gl.bindVertexArray(vao); tex(0, GT, U2.uG); gl.uniformMatrix4fv(U2.uVP, false, VP); gl.uniform1f(U2.uT, now.idle); gl.uniform1f(U2.uSpill, ss(58, 67, s)); gl.uniform1f(U2.uFar, ss(248.6, 251.5, clock)); gl.uniform3fv(U2.uEye, f.eye); gl.uniform3fv(U2.uKey, KEY); gl.uniform2f(U2.uRes, w * SS, h * SS); gl.uniform1f(U2.uSeed, sd); gl.uniform1f(U2.uLeave, off); gl.uniform1f(U2.uK, k);
    if (!wave) for (const l of leaves) gl.drawElements(gl.TRIANGLES, l.count, gl.UNSIGNED_INT, l.start);
    else { gl.uniform1f(U2.uM, M); gl.uniform1f(U2.uClock, clock); gl.uniform4fv(U2.uL, LIP); if (M > 0) { gl.uniform3f(U2.uLay, 0, 1, 0); for (const l of leaves) if (!l.front) gl.drawElements(gl.TRIANGLES, l.count, gl.UNSIGNED_INT, l.start); } if (clock > 245.4) for (const L of LAYERS) { gl.uniform3f(U2.uLay, L[0] * (1 - M), L[1], L[2]); for (const l of leaves) if (l.front) gl.drawElements(gl.TRIANGLES, l.count, gl.UNSIGNED_INT, LIP[l.q * 4 + 1] < 0 ? l.back : l.start); } }
    if (clock < FRONT.to) {
      gl.bindVertexArray(empty); const on = (p) => { const U = p.u; gl.useProgram(p.p); gl.uniformMatrix4fv(U.uVP, false, VP); gl.uniform2f(U.uRes, w * SS, h * SS); gl.uniform1f(U.uT, clock); gl.uniform1f(U.uK, k); if (U.uSeed) gl.uniform1f(U.uSeed, sd); return U; };
      if (clock < 249.85) { const U = on(bow); for (const t of SWELL) if (clock > t[3]) { gl.uniform4f(U.uS, t[0], t[1], t[2], t[3]); gl.uniform1f(U.uNear, t[4]); gl.drawArrays(gl.TRIANGLES, 0, 40 * 14 * 6); } }
    }
    loose.forEach((i, j) => { const o = i * 16, c = seat[i] * 9, x = (s - cr[c + 5]) / cr[c + 6], r = (.35 + .95 * ((i * .618) % 1) ** 2) * ss(.2, .45, x) * (1 - ss(.35, .8, off)); dp[j * 4] = I[o]; dp[j * 4 + 1] = I[o + 1]; dp[j * 4 + 2] = I[o + 2]; dp[j * 4 + 3] = r; for (let a = 0; a < 3; a++) dd[j * 4 + a] = I[o + 12 + a]; });
    // before the crown stands: the lips tear, the ends go over into spray
    let torn = 0; if (wave && clock > 246.4) { torn = TORN; const lips = grids.filter((g) => g.lip), ends = grids.filter((g) => g.front && Math.abs(g.X + 32) > 58), on = k * ss(246.4, 248.4, clock) * (1 - ss(250.6, 251.8, clock)); for (let i = 0; i < TORN; i++) { const end = i % 5 > 2, set = end ? ends : lips, g = set[i % set.length], per = 1.3 + 1.6 * hs(i, 1), c = clock / per + hs(i, 2), t = (c - Math.floor(c)) * per, id = i + Math.floor(c) * 17, dir = LIP[g.q * 4 + 1], a = place(g.at(clamp(Math.round(g.im + (hs(id, 3) - .5) * (end ? 34 : 14)), 0, U), Math.round((end ? 8 + 16 * hs(id, 4) : 23 + 3 * hs(id, 4)))), LAYERS[2], clock, M), v = dir * (3 + (end ? 13 : 10) * hs(id, 5)), u = 1 + 9 * hs(id, 6), j = (loose.length + i) * 4; dp[j] = a[0] + v * t; dp[j + 1] = a[1] + u * t - 4.9 * t * t; dp[j + 2] = a[2] + 2; dp[j + 3] = on * (.22 + 1.15 * hs(id, 7) ** 3) * ss(0, .2, t) * (1 - ss(per - .4, per, t)) * ss(.3, 2, dp[j + 1]); dd[j] = v; dd[j + 1] = u - 9.8 * t; dd[j + 2] = 0; } }
    gl.bindBuffer(gl.ARRAY_BUFFER, bp); gl.bufferSubData(gl.ARRAY_BUFFER, 0, dp); gl.bindBuffer(gl.ARRAY_BUFFER, bd); gl.bufferSubData(gl.ARRAY_BUFFER, 0, dd); gl.useProgram(drop.p); gl.bindVertexArray(dv); gl.uniformMatrix4fv(drop.u.uVP, false, VP); gl.uniform2f(drop.u.uRes, w * SS, h * SS); gl.uniform1f(drop.u.uPx, f.proj[5] * h * SS * .5); gl.uniform1f(drop.u.uK, k); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, loose.length + torn);
      sum.bind(); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.useProgram(add.p); gl.bindVertexArray(empty); tex(0, lay.tex, add.u.uLay); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    }
    lay.resolve(); gl.bindFramebuffer(gl.FRAMEBUFFER, to); gl.viewport(0, 0, w, h); const mk = k * ss(246.2, 249, clock) * (1 - ss(249.2, 251.85, clock)); if (mk > 0) { const U = mir.u; gl.useProgram(mir.p); gl.bindVertexArray(empty); tex(3, ET, U.uE); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 270, 1, gl.RED, gl.FLOAT, EDGE); tex(1, site.tex, U.uSite); tex(2, raw, U.uRaw); gl.uniformMatrix4fv(U.uVP, false, f.viewProj); gl.uniform2f(U.uRes, w, h); gl.uniform3fv(U.uEye, f.eye); gl.uniform1f(U.uT, clock); gl.uniform1f(U.uK, mk); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
    { const dk = k * ss(246.2, 248.6, clock) * (1 - ss(257, 262, clock)); if (dk > 0) { const U = dim.u; gl.useProgram(dim.p); gl.bindVertexArray(empty); tex(1, site.tex, U.uSite); tex(2, raw, U.uRaw); gl.uniformMatrix4fv(U.uVP, false, f.viewProj); gl.uniform2f(U.uRes, w, h); gl.uniform3fv(U.uEye, f.eye); gl.uniform1f(U.uK, dk); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); } }
    gl.useProgram(put.p); tex(0, sum.tex, put.u.uLay); tex(1, site.tex, put.u.uSite); tex(2, raw, put.u.uRaw); gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.BLEND); gl.bindVertexArray(null); gl.activeTexture(gl.TEXTURE0);
  };
  draw.rise = T; return draw;
}

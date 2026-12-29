// The whale, drawn. A mesh on the very surface the site hangs its lamps on, skinned with the site's own frames, so it
// moves exactly as the machines do. Everything on it (pleats, jaw, lids, hatching, tone edges) is drawn in the body's own
// coordinates, in metres, and antialiased there; contours are a hull pushed out in screen space. No picture-space pattern.
import { expose } from './expose.js';
import { unpack } from '/site/js/show.js';
import { program, target, FULL_VS } from '/site/js/parts/gl.js';
const L = 182, PI = Math.PI, RAD = PI / 180, KB = 41, KC = 17, NODES = KB + 4 * KC, PAIRS = 7;
const START = 207, LONG = 54, SPAN = [0.07, 1.035], RISE = { wait: 2.7, end: 20 }; // FILM.whale and what show.js does with it
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), ss = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
// film seconds of its own time the whale has made z seconds after its part began: it waits, makes up for it, then runs as before
const made = (z) => { if (z >= RISE.end) return z; const h = RISE.end - RISE.wait, R = (RISE.end - 1) / (h - 1.5), x = clamp((z - RISE.wait) / h) * h; return x < 1 ? (R * x * x) / 2 : x < h - 2 ? R * (x - 0.5) : RISE.end - (h - x) - ((R - 1) * (h - x) ** 2) / 4; };
export const uAt = (clock) => SPAN[0] + ((SPAN[1] - SPAN[0]) * made(clock - START)) / LONG;

// The wave that closes over the whale is drawn by splash.js, which also says here how high it stands: edge(x), metres, seen on the plane z = FRONT.z.
export const FRONT = { z: -244, from: 245.3, to: 251.9, edge: () => 0, at(e, x, y, z) { const k = (FRONT.z - e[2]) / (z - e[2]); return [e[0] + (x - e[0]) * k, e[1] + (y - e[1]) * k]; } };

const SKIN = `
uniform sampler2D uF; uniform mat4 uVP; uniform vec2 uRes; uniform vec3 uEye;
void skin(int n,float f,vec2 ab,vec3 nn,out vec3 P,out vec3 N,out vec3 A){
  vec4 p=mix(texelFetch(uF,ivec2(0,n),0),texelFetch(uF,ivec2(0,n+1),0),f); vec3 c=mix(texelFetch(uF,ivec2(1,n),0),texelFetch(uF,ivec2(1,n+1),0),f).xyz, b=mix(texelFetch(uF,ivec2(2,n),0),texelFetch(uF,ivec2(2,n+1),0),f).xyz; A=mix(texelFetch(uF,ivec2(3,n),0),texelFetch(uF,ivec2(3,n+1),0),f).xyz;
  P=p.xyz+(c*ab.x+b*ab.y)*p.w; N=normalize(c*nn.x+b*nn.y+A*nn.z); }`;
const VS = (NOISE) => `#version 300 es
precision highp float; precision highp int; uniform sampler2D uB;
layout(location=0) in vec4 aS; layout(location=1) in vec4 aN; layout(location=2) in vec4 aC; layout(location=3) in vec4 aD; ${SKIN} ${NOISE}
uniform float uHull,uSeed; uniform vec3 uKey; out vec3 vN,vP,vA; out vec4 vC,vD; flat out int vM;
void main(){ vec3 P,N,A; skin(int(aS.x),aS.y,aS.zw,aN.xyz,P,N,A); if(aN.w<1.5) P+=textureLod(uB,vec2(aC.x,atan(aS.w,aS.z)/6.2831853),0.).xyz; vN=N; vP=P; vA=A; vC=aC; vD=aD; vM=int(aN.w); gl_Position=uVP*vec4(P,1.);
  if(uHull>0.){ vec4 q=uVP*vec4(P+N*.5,1.); vec2 d=(q.xy/q.w-gl_Position.xy/gl_Position.w)*uRes; float l=length(d); float at=vM==0?aC.x*9.:aC.x*5.+20.; // heavier away from the light, thin where it is lit, never one weight for long
    float w=mix(2.1,.8,smoothstep(-.35,.5,dot(N,uKey)))*(.62+.76*vn(vec2(at*2.3,aC.y*.12)+uSeed*.7)); gl_Position.xy+=d/max(l,1e-4)*min(1.,l*3.)*w*uHull*uRes.y*.001*2./uRes*gl_Position.w; } }`;

const FS = (NOISE) => `#version 300 es
precision highp float; precision highp int; in vec3 vN,vP,vA; in vec4 vC,vD; flat in int vM; out vec4 o; ${NOISE}
uniform vec3 uEye,uKey,uRim; uniform vec2 uRes; uniform float uSeed,uK,uHull,uT,uAmber; uniform vec2 uLook; uniform float uTurn,uHang,uLate,uFold,uCol; uniform vec4 uFins; float u;
float gl(float c){ return max(length(vec2(dFdx(c),dFdy(c))),1e-6); }
float pen(float c,float g,float w){ return 1.-smoothstep(w*.5-.5,w*.5+.5,abs(c)/g); }              // a line where c crosses 0, w pixels wide
float cut(float c){ float g=gl(c); return smoothstep(-.6,.6,c/g); }                                 // a clean edge at c = 0
// strokes laid round the form. d: how much of the space they fill, 0 to 1; each has its own reach, so their ends are ragged and taper
float strokes(float q,float along,float d){ float id=floor(q), w=clamp(d+(vn(vec2(id*7.13,along))-.5)*.34*smoothstep(0.,.12,d)*smoothstep(1.,.88,d),0.,1.), t=abs(fract(q)-.5)*2., g=max(fwidth(q)*2.,1e-4); return w<=.015?0.:mix(smoothstep(t-g*.7,t+g*.7,w*1.04),w,smoothstep(.7,1.4,g)); }
float bx(vec2 p,float a,float b){ p/=vec2(a,b); return dot(p,p); }
void main(){
  if(uHull>0.&&uK>=1.&&vM<2){ if(vM==1||vP.y<15.) discard; o=vec4(.007,.016,.048,1.); return; }
  u=uRes.y*.001; vec3 N=normalize(vN), V=normalize(uEye-vP), A=normalize(vA); float s=vC.x, ndv=dot(N,V), boil=(vn(vec2(s*60.,vC.y*.3)+uSeed*9.7)-.5)*.16;
  float lip=0., pale=0., line=0., soft=0., occ=0., hq, ha, far, warm=0.; vec3 Ns=N; vec3 lamp=vec3(0); float joint=0., under2=0., zone=0.;
  if(vM==0){
    float e=vC.y+boil, g=vC.z+boil*.35, J=vC.w+boil, m=s*${L}., sd=sign(vD.z), ae=abs(e);
    // belly and back: one long edge that breaks into licks swept toward the tail
    float on=smoothstep(74.,96.,m)*smoothstep(158.,128.,m), x=(m+vD.x*2.3)/19.+.35, t=fract(x), id=floor(x), rise=smoothstep(0.,.07,t), lick=rise*pow(1.-t,2.2)*(5.+4.5*h1(vec2(id,sd+3.)))*on; float B=vD.x+lick-1.4*on+(vn(vec2(m*.16,sd*9.))-.5)*1.2; pale=cut(B);
    
    // pleats: a lamp sits on the crest of each; the ink runs in the valleys between, thins out and stops, the outer ones first
    float n=floor(g), q=g-n-.5, j=abs(n+.5), stop=(.585-.15*(j/7.)*(j/7.)+.03*(h1(vec2(n,5.))-.5)), field=step(j,7.6), in0=smoothstep(.012+.004*h1(vec2(n,2.)),.05,s), run=in0*(1.-smoothstep(stop-.17,stop,s)); // valley at q=+-.5
    float qv=g-floor(g+.5); /* 0 on the crest */ float v=fract(g)-.5; float gg=gl(g);
    occ-=.17*sin(m*.052+e*.045+uTurn*2.4)*uHang; vec3 E=normalize(cross(A,N)); float open=in0*(1.-smoothstep(stop-.10,stop+.01,s))*field;
    float dv=v; float nv=floor(g)+.5, jv=abs(nv), stv=.590-.15*(jv/7.)*(jv/7.)+.035*(h1(vec2(nv,5.))-.5), rv=smoothstep(.010,.045,s)*(1.-smoothstep(stv-.22,stv,s))*step(jv,7.6);
    float wv=min((1.1+1.5*sin(clamp((s-.02)/(stv-.02),0.,1.)*3.1416))*u*(.75+.5*vn(vec2(s*26.,nv*3.)+uSeed)),.30/gg); line=max(line,pen(dv,gg,wv*rv)*step(.02,rv)*smoothstep(.0,.35,rv));
    Ns=normalize(N+E*(-qv)*mix(1.35,1.9,uHang)*open*(1.-smoothstep(.25,.6,gg)));
    // the mouth: one strong line from the tip of the snout, down past the eye, and the lip under it
    float jr=smoothstep(.0,.02,s)*(1.-smoothstep(.196,.2155,s)); line=max(line,pen(J,gl(J),(1.6+2.6*smoothstep(.02,.15,s))*jr*u)*step(.01,jr)); occ=max(occ,.55*jr*smoothstep(3.4,0.,J)*step(0.,J));
    lip=pen(J-1.15,gl(J),2.2*jr*u*smoothstep(.02,.08,s))*step(.02,jr)*step(.02,s); float J2=J-3.3-1.1*sin(s*21.); float r2=smoothstep(.05,.09,s)*(1.-smoothstep(.13,.185,s)); line=max(line,.85*pen(J2,gl(J2),1.3*r2*u)*step(.02,r2));
    // the eye. x toward the tail, y toward the back
    vec2 p=vec2(m-41.31,(ae-vD.y+2.1*uLate)*mix(1.,.62,uLate))-uLook*step(0.,-sd)*vec2(1.,1.-uLate); float d=length(p); { float c=cos(.42),z=sin(.42); p=mat2(c,-z,z,c)*p; }
    p-=vec2(.42,-.55); float r0=length(p*vec2(.90,1.)), top=1.22-.12*p.x*p.x, ball=cut(1.85-r0)*cut(top-p.y); // a round dark ball, the lid lying heavy on it; the amber lamp is the light in it
    float C, w0; line=max(line,pen(r0-1.85,gl(r0),2.2*u)*cut(top-p.y+.2)); w0=smoothstep(2.9,.6,abs(p.x)); C=p.y-top; line=max(line,pen(C,gl(C),4.2*u*w0)*step(.02,w0));
    w0=smoothstep(3.9,.8,abs(p.x+.3)); C=p.y-2.40+.100*(p.x+.3)*(p.x+.3); line=max(line,pen(C,gl(C),2.0*u*w0)*step(.02,w0)); lip=max(lip,.55*cut(-C)*cut(p.y-top)*w0*step(abs(p.x),3.2)); w0=smoothstep(4.6,1.2,abs(p.x+.7)); C=p.y-3.45+.080*(p.x+.7)*(p.x+.7); line=max(line,.85*pen(C,gl(C),1.4*u*w0)*step(.02,w0));
    w0=smoothstep(3.0,.6,abs(p.x-.2)); C=p.y+2.42-.130*(p.x-.2)*(p.x-.2); line=max(line,.95*pen(C,gl(C),1.7*u*w0)*step(.02,w0)); lip=max(lip,.40*cut(C)*cut(r0-1.85)*step(p.y,0.)*w0); w0=smoothstep(3.8,1.,abs(p.x-.6)); C=p.y+3.35-.100*(p.x-.6)*(p.x-.6); line=max(line,.8*pen(C,gl(C),1.2*u*w0)*step(.02,w0));
    soft=ball; warm=uAmber*step(0.,-sd)*ball*cut(1.62-r0)*cut(length(p-vec2(-.22,.42))-1.52);
    // shoulder: the skin folds where the flipper comes out of the body
    vec2 f=vec2(m-55.6,ae-vD.y+3.3); float fh=sd<0.?uFins.x:uFins.y; { float rS=sqrt(bx(f,9.6,7.2))-1., rs2=sqrt(bx(f-vec2(6.5,-1.5),13.5,8.6))-1.; joint=.45*fh*smoothstep(.15,-.55,rS)*(1.-pale); under2=fh*.7*cut(-rs2*9.)*(1.-pale)*smoothstep(.0,.35,rS)*(1.-uFold)*uHang; float a=atan(f.y/7.2,-f.x/9.6), wj=smoothstep(1.25,.25,abs(a-.1))*(1.-uFold)*uHang; line=max(line,(1.-pale)*fh*pen(rS*8.,gl(rS*8.),3.*u*wj)*step(.03,wj)); } 
    // old scars on the dark back
    float ab=vD.w; vec2 c=vec2(m/11.,ab/6.+sd*20.), ci=floor(c), cf=c-ci-.5; float h=h1(ci+3.); cf-=(vec2(h1(ci+9.),h1(ci+17.))-.5)*.5; float an=(h-.5)*1.7; vec2 cq=vec2(cos(an)*cf.x*11.+sin(an)*cf.y*6.,cos(an)*cf.y*6.-sin(an)*cf.x*11.); cq.y+=cq.x*cq.x*.06; float sl=1.8+2.*h1(ci+31.), st=smoothstep(1.,.1,abs(cq.x)/sl); if(h>.58&&s>.25&&s<.9) lamp+=vec3(.10,.17,.30)*pen(cq.y,gl(cq.y),1.3*u*st)*step(.03,st)*(1.-pale);
    { float g1=smoothstep(.45,.72,vn(vec2(m*.10,e*.05+4.))); zone=g1*max(max(smoothstep(6.,14.,m)*smoothstep(40.,28.,m)*step(0.,J),smoothstep(1.9,1.1,bx(f-vec2(9.,-4.),14.,12.))),smoothstep(112.,128.,m)); }
    for(float i=0.;i<3.;i++){ float y0=ab-(13.+7.5*i)-(2.2-.3*i)*sin(m*.030+i*1.3)-.05*(m-90.)*(.4-.3*i), a0=60.+11.*i, a1=148.-13.*i, wc=smoothstep(a0,a0+34.,m)*smoothstep(a1,a1-26.,m); lip=max(lip,(.80-.1*i)*pen(y0,gl(y0),(3.4-.5*i)*u*wc)*step(.03,wc)); } // long strokes down the empty back
    hq=(m+.24*e+1.2*sin(e*.10))/2.05; ha=e*.16; far=clamp(abs(s-.227)*1.25+.12*step(0.,sd),0.,1.);
  } else if(vM==1){ hq=s*${L}./1.7+vC.y*.4; ha=vC.y; far=.5; }
  else { // fins: s is the way out along the fin, vC.y runs from the trailing edge (-1) to the leading edge (1), vC.z metres along the chord
    float y=vC.y+boil*.2, under=vD.x, ink=vM==2?1.:.0; float b=.80-.10*sin(s*21.)-.10*vn(vec2(s*13.,3.))-.55*smoothstep(.86,1.,s); float P=min(b-y,y+.80+.12*vn(vec2(s*15.,8.))); P=min(P,(s-(vM==2?.135-.05*(1.-y*y):.25)-.05*vn(vec2(y*3.,1.)))*3.); pale=cut(under)*cut(P*2.);
    float x=(s-.07)/.885*8., t=fract(x)-.5; if(vM==2&&s>.07&&s<.955){ float k=y-.70+.9*t*t*1.1, w=smoothstep(.5,.12,abs(t)); line=max(line,.9*pen(k,gl(k),1.7*u*w)*step(.03,w)); } // a crease behind each knob
    for(float i=0.;i<2.;i++){ float k=y-(.25-.50*i)-.14*sin(s*4.+i*2.), w=smoothstep(.10+.08*i,.28,s)*smoothstep(.86-.16*i,.5,s); line=max(line,.8*pen(k,gl(k),(1.5-.3*i)*u*w)*step(.03,w)); }
    float fo=vM==2&&vD.z<.5?uFold:0.; if(fo>0.){ float rt=s-.10+.045*(1.-y*y)*1.6; if(rt<-.02*(1.-fo)-.2*(1.-fo)) discard; float ra=cut(rt+.2*(1.-fo)), nw=mix(1.2,mix(.34,1.2,smoothstep(.04,.34,s)),fo)-abs(y+.12*fo*(1.-smoothstep(.04,.34,s))); if(ra<=.5||nw<0.) discard; line=max(line,fo*pen(nw,gl(nw),3.*u)*step(s,.34)); occ=max(occ,fo*(.62*smoothstep(.15,-.45,y+.15*sin(s*7.))+.2*smoothstep(.26,.08,s))); line=max(line,fo*pen(rt,gl(rt),3.*u*(1.-.6*y*y))); pale=max(pale,cut(under)*cut(b-y)*cut(y+.86)*step(.5,fo)); }
    occ=max(occ,vM==2?.16*(1.-fo)*smoothstep(.22,.10,s):.4*smoothstep(.2,.02,s)); hq=(s*vD.y+vC.z*.42)/1.75; ha=y*1.3; zone=smoothstep(.52,.74,vn(vec2(s*7.+vD.z*3.,1.)))*.9; far=.22+.55*s+.2*step(.5,vD.z); }
  // light: the lamps' own side is the upper left; three flat tones, the edge between two of them carried over by strokes
  if(vM>1) occ+=.34*smoothstep(.45,-.9,vC.y+.16*sin(vC.x*6.+vD.z)); if(vM==0) occ-=.55*smoothstep(.09,.02,s)*step(.5,1.-pale); float l0=dot(N,uKey)*.62, lam=l0+.38-occ*.55+(vn(vec2(hq*.10,ha*.35))-.5)*.12, shade=1.-smoothstep(-.02,mix(.21,.13,uLate),lam-.42), sh=max(max(cut(.42-lam),cut(.36-lam-dot(Ns-N,uKey)*.62)),strokes(hq,ha,shade*zone*(.55+.75*vn(vec2(floor(hq)*3.7,2.))))), lm2=lam, dq=smoothstep(.05,.16,vC.x)*step(float(vM),.5)+step(.5,float(vM))+pale, dk=clamp(max(1.-uLate,dq),0.,1.)*max(cut(.10-lm2),strokes(hq*1.+.5,ha+4.,(1.-smoothstep(.0,.22,lm2-.10))*zone*.8)), hi=cut(lam+dot(Ns-N,uKey)*.4-.84)*(1.-smoothstep(.0,.0001,occ-.5));
  vec3 bone0=vec3(.085,.098,.215), bone1=mix(vec3(.225,.240,.385),vec3(.185,.205,.390),uHang), bone2=vec3(.590,.535,.465), bone3=vec3(.720,.665,.580), sea0=vec3(.014,.024,.070), sea1=vec3(.030,.058,.150), sea2=vec3(.060,.120,.275), sea3=vec3(.095,.185,.385);
  vec3 a=mix(mix(mix(bone2,bone3,hi),bone1,sh),bone0,dk), b=mix(mix(mix(sea2,sea3,hi),sea1,sh),sea0,dk), c=mix(b,a,pale);
  c=mix(c,c*vec3(.58,.60,.72),under2); { vec3 sk=mix(sea1,sea2,.75); c=mix(c,sk,joint*(1.-pale)); if(vM==2) c=mix(c,sk,(1.-pale)*smoothstep(.26,.16,s)*step(-.8,vC.y)); }
  c+=lamp; if(vM==0){ vec2 g=vec2(vC.x*182.-41.3,abs(vC.y)-vD.y+2.1); c=mix(c,sea3*1.15,uLate*(1.-pale)*step(vD.z,0.)*cut(1.-bx(g,7.5,6.))*.8); } c=mix(c,vec3(.016,.013,.030),soft); c=mix(c,vec3(.340,.140,.040),warm);
  c=mix(c,vec3(.20,.36,.66),lip*.85*(1.-pale));
  // the cold light from behind, on the edge that faces away from the lamps
  float rw=.50+.24*(vn(vec2(hq*.075,2.))-.5)*2., rd=dot(N,uRim), rk=smoothstep(.16,.5,rd); float R=cut(rw*rk-ndv-.03)*step(.02,rk); float R2=cut(rw*rk*1.0+.16-ndv)*step(.02,rk)*.55;
  c=mix(c,mix(vec3(.16,.34,.72),vec3(.42,.50,.74),pale),R2); c=mix(c,mix(vec3(.40,.70,1.),vec3(.78,.90,1.),.35*pale),R); if(vM==1){ c=vec3(.095,.20,.44); c=mix(c,vec3(.36,.66,1.),cut(.55-ndv)*.95); line=0.; } // the low back fin stands against the night: body blue, with the same light along its edge
  float low=smoothstep(-5.,75.,vP.y); c*=mix(vec3(.50,.58,.78),vec3(1.),low);
  vec3 ink=mix(vec3(.010,.014,.045),vec3(.055,.045,.105),pale); c=mix(c,ink,line*(1.-.75*R));
  // the way in and out: from the eye outward, first the pen, then tone, stroke by stroke
  float k=clamp(uK*(vM>1?uFins[int(vD.z+.5)]:1.)*1.75-far*.75,0.,1.), k1=clamp(k/.42,0.,1.), k2=clamp((k-.30)/.70,0.,1.), T=k2>=1.?1.:strokes(hq,ha+2.,k2*1.05);
  float cont=pen(ndv,gl(ndv),2.6*u*(.6+.8*vn(vec2(hq*.2,5.)))); float chalk=max(line*step(.02,1.-soft),cont)*step(vn(vec2(hq*.23,ha*.7+40.))*.98,k1*1.02);
  vec3 cc=mix(vec3(.38,.60,.95),vec3(.86,.82,.74),pale); if(uHull>0.){ c=vec3(.007,.016,.048); chalk=0.; if(vP.y<15.||vM==1) discard; }
  vec3 col=c*T+cc*chalk*(1.-T); float al=T+(1.-T)*chalk;
  // the water takes it: over the last metres the drawing opens into level strokes and is gone
  float wy=vP.y+(vn(vec2(vP.x*.10+uT*.25,vP.z*.10))-.5)*1.6, wd=smoothstep(.2,mix(13.,2.5,uCol),wy); float lv=strokes(vP.y/1.7+.35*sin(vP.x*.11+uT*.6),vP.x*.09+uT*.1,wd*1.05); al*=wd>=1.?1.:lv; col*=wd>=1.?1.:lv; if(wy<.2||al<=.003) discard; o=vec4(col,al); }`;

// Water running off, and a few strokes on the surface. Both are single tapering pen strokes.
const RUN_VS = `#version 300 es
precision highp float; precision highp int; layout(location=0) in vec4 aS; layout(location=1) in vec4 aR; ${SKIN} uniform float uT,uWet,uK; out vec2 q; out float vK; flat out float vW;
float h(float n){ return fract(sin(n*12.9898)*43758.5453); }
void main(){ vec3 P,N,A; skin(int(aS.x),aS.y,aS.zw,vec3(1,0,0),P,N,A); float per=mix(2.6,4.4,aR.y), c=uT/per+aR.x, id=floor(c), v=float(gl_VertexID>>1)/14., sd=float(gl_VertexID&1)*2.-1., len=mix(.25,.85,h(id*3.1+aR.x*71.)), ta=fract(c)*per, on=step(h(id+aR.x*113.),uWet*aR.z)*step(6.,P.y);
  float tt=max(0.,ta-v*len); vec3 W=P+vec3(-1.5*tt*(aR.w-.5),-4.9*tt*tt,0.); vec3 W2=W+vec3(0,-.4,0); vec4 a=uVP*vec4(W,1.),b=uVP*vec4(W2,1.); vec2 d=normalize((b.xy/b.w-a.xy/a.w)*uRes+1e-5); float y0=max(P.y,1.), end=sqrt(y0/4.9);
  float w=(.22+.42*aR.w)*pow(1.-v,.55)*smoothstep(0.,.12,v+.02)*uRes.y*.001; vW=1.; vK=on*uK*smoothstep(.0,.25,ta)*(1.-smoothstep(end*.75,end,tt))*.75; q=vec2(v,sd); gl_Position=on*uK<=0.?vec4(2,2,2,1):a+vec4(vec2(-d.y,d.x)*sd*(w+.5)/uRes*2.*a.w,-.0002*a.w,0.); vW=w; q.y=sd*(w+.5); }`;
const RIP_VS = `#version 300 es
precision highp float; layout(location=0) in vec4 aS; uniform mat4 uVP; uniform vec2 uRes; uniform vec3 uEye; uniform vec4 uAt; uniform float uT,uK; out vec2 q; out float vK; flat out float vW;
void main(){ float v=float(gl_VertexID>>1)/20., sd=float(gl_VertexID&1)*2.-1., D=distance(uEye.xz,uAt.xz); vec2 to=normalize(uEye.xz-uAt.xz), sx=vec2(to.y,-to.x); // deeper strokes lie nearer to us: even steps in the picture
  float d=D-D/(1.+aS.x*9.), life=.5+.5*sin(uT*(.5+.6*aS.z)+aS.w*40.), wide=uAt.w*(.5+.5*(1.-aS.x)), len=mix(.35,1.,aS.z)*min(uAt.w,38.)*mix(.55,.13,aS.x)*(.55+.45*life); vec2 p=uAt.xz+to*d+sx*((aS.y-.5)*2.*wide*mix(1.35,.75,aS.x)+(v-.5)*len); vec4 a=uVP*vec4(p.x,.3+.05*sin(v*5.+uT*1.1+aS.w*9.)*(1.-aS.x*.6),p.y,1.);
  float w=mix(.8,2.0,aS.x)*(.6+.7*aS.w)*pow(sin(3.1416*pow(v,.75)),1.6)*uRes.y*.001, bend=(sin(v*5.2+aS.w*30.+uT*.9)*1.5+sin(v*3.1416)*2.*(aS.z-.3))*mix(.5,1.9,aS.x)*uRes.y*.001; vK=uK*smoothstep(.12,.45,life)*mix(.85,.45,aS.x); q=vec2(v,sd*(w+.5)); vW=w; gl_Position=a+vec4(0.,(sd*(w+.5)+bend)/uRes.y*2.*a.w,-.0002*a.w,0.); }`;
const PEN_FS = `#version 300 es
precision highp float; in vec2 q; in float vK; flat in float vW; uniform vec3 uCol; out vec4 o;
void main(){ float a=clamp(vW*.5+.5-abs(q.y)*.5*1.,0.,1.)*vK; o=vec4(uCol*a,a); }`;
// The collar: broken water where the body comes through the surface. A few lips lean on the near side and turn over slowly, each in its
// own time; a torn band of foam lies before the cut; rings and lace drift out over the water toward us; what runs off lands in small cups.
const PENS = `
float gl(float c){ return max(length(vec2(dFdx(c),dFdy(c))),1e-6); } float pen(float c,float g,float w){ return 1.-smoothstep(w*.5-.5,w*.5+.5,abs(c)/g); } float cut(float c){ return smoothstep(-.6,.6,c/gl(c)); }
float strokes(float q,float along,float d){ float id=floor(q), w=clamp(d+(vn(vec2(id*7.13,along))-.5)*.5*smoothstep(0.,.12,d)*smoothstep(1.,.88,d),0.,1.), t=abs(fract(q)-.5)*2., g=max(fwidth(q)*2.,1e-4); return w<=.015?0.:mix(smoothstep(t-g*.7,t+g*.7,w*1.04),w,smoothstep(.7,1.4,g)); }
const vec3 d0=vec3(.014,.034,.120), d1=vec3(.026,.078,.225), d2=vec3(.055,.170,.390), d3=vec3(.215,.445,.690), foam=vec3(.700,.815,.890), foam2=vec3(.330,.480,.700);`;
const COL_VS = `#version 300 es
precision highp float; uniform mat4 uVP; uniform vec4 uS; uniform vec4 uC; out vec2 vC; void main(){ int c=gl_VertexID/6, k=gl_VertexID%6; vec2 g=vec2(c%32+(k==1||k==3||k==4?1:0),c/32+(k==2||k==4||k==5?1:0))/vec2(32.,10.); vC=vec2(g.x*3.4-1.7,g.y*1.25); gl_Position=uVP*vec4(uS.x+vC.x*uS.y,vC.y*uS.z-.3,uC.x,1.); }`; // uS: middle, half width, height, side; uC: z, curl, seed
const COL_FS = (NOISE) => `#version 300 es
precision highp float; in vec2 vC; out vec4 o; uniform vec4 uS,uC; uniform vec2 uRes; uniform float uT,uK,uSeed; ${NOISE} ${PENS}
float hill(float l){ float c=cos(clamp(l,-1.,1.)*1.5708); return c*c*(1.6-.6*c); }
void main(){ float u=uRes.y*.001, W=uS.y, H=uS.z, id=uC.z; if(H<.3) discard; float h=vC.y, l=vC.x*uS.w-uC.y*h*h+.12*h, m=l*W, y=h*H, bo=(vn(vec2(m*.9,y*.6)+uSeed*7.3)-.5)*.10; // l grows toward the side it falls to
  float P=hill(l+.06*sin(m*.35+id+uT*.4))*(1.+.09*sin(m*.55+id*3.)), t=fract(m*.30+h*.5+id), claw=smoothstep(0.,.2,1.-t)*pow(t,1.6)*.085*smoothstep(.45,.9,h)*smoothstep(-.6,.3,l), E=(P+claw-h)*H+bo, in0=cut(E); if(in0<=0.) discard;
  float lam=.62-.34*l+.30*h-.30+.40*(vn(vec2(m*.12+id,h*1.7))-.5); vec3 c=mix(d1,d2,cut(lam-.42)); c=mix(c,d0,cut(.22-lam)); float fl=(P-h)*3.2+.3*sin(m*.2+id), rib=strokes(fl,m*.12+id,.46*smoothstep(.10,.55,h)); c=mix(c,mix(d2,d3,.8),rib);
  float tq=m*.42+id+E*.12, tt=abs(fract(tq)-.5)*2., r=h1(vec2(floor(tq),id)), lw=min(H*.34,(.45+(.7+1.7*(1.-tt*tt)*r)*smoothstep(.2,.75,h))*(.6+.6*smoothstep(-.5,.5,l))), L=lw-E, fo=cut(L); c=mix(c,mix(foam,foam2,cut(E-lw*.62)*step(.8,lw)),fo);
  float br=smoothstep(.25,.6,vn(vec2(m*.25,id*3.))), line=pen(L,gl(L),1.8*u*br)*step(.02,br); c=mix(c,vec3(.006,.014,.055),line*.9); float al=uK*in0*smoothstep(0.,1.4,y-.5*vn(vec2(m*.4,uT*.3))); if(al<.004) discard; o=vec4(c*al,al); }`;
const BAND_VS = `#version 300 es
precision highp float; uniform mat4 uVP; uniform vec4 uS; out vec2 vW; void main(){ vec2 g=vec2(gl_VertexID&1,gl_VertexID>>1); vW=vec2(mix(uS.x-14.,uS.y+14.,g.x),g.y*7.-.2); gl_Position=uVP*vec4(vW,uS.z,1.); }`; // uS: left, right, z, how much
const BAND_FS = (NOISE) => `#version 300 es
precision highp float; in vec2 vW; out vec4 o; uniform vec4 uS; uniform vec2 uRes; uniform float uT,uK,uSeed; ${NOISE} ${PENS}
float bank(float x,float k,float s){ float q=x/k+.6*vn(vec2(x*.23,s))+.10*sin(uT*.35+s), a=abs(fract(q)-.5)*2., r=h1(vec2(floor(q),s)); return (.35+.9*r)*sqrt(max(0.,1.-a*a)); }
void main(){ float u=uRes.y*.001, mid=(uS.x+uS.y)*.5, x=vW.x-mid, y=vW.y, hw=(uS.y-uS.x)*.5, e=1.-smoothstep(hw*.55,hw+13.,abs(x)+4.*(vn(vec2(x*.3,uT*.2))-.5)); if(e<=.02) discard; float n=vn(vec2(x*.13+3.,uT*.16)), pr=uS.w*e*(.7+2.2*n*n), bo=(vn(vec2(x*1.3,y)+uSeed*7.3)-.5)*.10;
  float T1=pr+uS.w*e*1.5*bank(x,4.6,2.), T2=pr*.55+uS.w*e*1.1*bank(x+1.7,3.1,5.), T3=pr*.18+uS.w*e*.8*bank(x+.8,4.0,9.), E=T1-y+bo, in0=cut(E); if(in0<=0.) discard; float in2=cut(T2-y), in3=cut(T3-y);
  vec3 c=mix(foam2,foam,cut(y-T1+.45+.12*pr)); c=mix(c,mix(mix(foam2,d3,.5),mix(foam,foam2,.2),cut(y-T2+.40+.1*pr)),in2); c=mix(c,mix(d2,foam2,cut(y-T3+.34)),in3);
  float br=smoothstep(.4,.7,vn(vec2(x*.4,6.))), line=max(pen(E-bo,gl(E),1.5*u*br)*step(.05,br),pen(T2-y,gl(T2-y),1.2*u*(1.-br))*step(br,.9)); c=mix(c,vec3(.006,.014,.055),line*.75); float al=in0*uK; al*=mix(strokes(x/1.7,y*.3,e*1.6),1.,smoothstep(.25,.6,e)); float wd=smoothstep(-.1,.5,y-.3*vn(vec2(x*.4,uT*.3))); al*=wd; if(al<.004) discard; o=vec4(c*al,al); }`;
const LACE_VS = `#version 300 es
precision highp float; uniform mat4 uVP; uniform vec3 uEye; uniform vec4 uS; out vec2 vW,vL; void main(){ vec2 g=vec2(gl_VertexID&1,gl_VertexID>>1), C=vec2((uS.x+uS.y)*.5,uS.z-8.), to=uEye.xz-C; float D=length(to); to/=D; vL=vec2((g.x-.5)*240.,mix(-50.,D-9.,g.y)); vW=C+vec2(to.y,-to.x)*vL.x+to*vL.y; gl_Position=uVP*vec4(vW.x,.12,vW.y,1.); }`;
const LACE_FS = (NOISE) => `#version 300 es
precision highp float; in vec2 vW,vL; out vec4 o; uniform vec4 uS; uniform vec3 uEye; uniform vec2 uRes; uniform float uT,uK; ${NOISE} ${PENS}
void main(){ float u=uRes.y*.001, hw=(uS.y-uS.x)*.5; vec2 p=vL; float r=length(p*vec2(1.,.95))+5.*(vn(vW*.07+uT*.04)-.5)+2.*(vn(vW*.21-uT*.06)-.5), an=atan(p.x,p.y+1e-3), a=0.; 
  float D=distance(uEye.xz,vec2((uS.x+uS.y)*.5,uS.z-8.))*.86, sx=p.x/max(D/.86-p.y,18.); for(float i=0.;i<7.;i++){ float c=uT/26.+i/7., f=fract(c), id=floor(c)*7.+i, R=hw+3.+(D-hw)*pow(f,1.25), k=smoothstep(.46,.72,vn(vec2(sx*(27.-9.*f)+id*7.,id*3.1+f*1.2)))*smoothstep(0.,.10,f)*smoothstep(1.,.72,f)*smoothstep(.42,.16,abs(sx)+.14*(vn(vec2(id*3.+sx*4.,2.))-.5)); a=max(a,pen(r-R+(1.+7.*f)*(vn(vec2(sx*11.+id,uT*.12+id))-.5),gl(r),(1.1+2.2*h1(vec2(id,4.))+1.6*f)*u*(.35+k))*step(.03,k)*min(1.,k*1.4)*(1.-.35*f)); } // rings, broken, each with its own weight
  vec2 q=vL-vec2(0.,uT*.45); float far=r/D, cl=smoothstep(.40,.66,vn(q*vec2(.050,.022)+2.))*smoothstep(1.15,.55,far)*smoothstep(hw+48.,hw+6.,abs(p.x)*(1.+1.2*far)+14.*vn(q*.05+7.))*smoothstep(hw*.6,hw+4.,r), n=vn(q*vec2(.50,.13))*.62+vn(q*vec2(1.25,.33)+9.)*.38, fk=cut(n-.78+.27*sqrt(cl))*step(.03,cl)*smoothstep(.75,.35,fwidth(q.y)*.13); a=max(a,fk*(.35+.5*cl));
  a*=uK*smoothstep(12.,30.,distance(vW,uEye.xz)); if(a<.004) discard; o=vec4(mix(vec3(.30,.47,.72),vec3(.70,.815,.89),smoothstep(.45,.9,a))*a,a); }`;
// where a falling stroke of RUN_VS lands: the same sums, a cup of water that opens and is gone
const CUP_VS = `#version 300 es
precision highp float; precision highp int; layout(location=0) in vec4 aS; layout(location=1) in vec4 aR; ${SKIN} uniform float uT,uWet,uK; out vec2 q; flat out vec2 vA;
float h(float n){ return fract(sin(n*12.9898)*43758.5453); }
void main(){ vec3 P,N,A; skin(int(aS.x),aS.y,aS.zw,vec3(1,0,0),P,N,A); float per=mix(2.6,4.4,aR.y), end=sqrt(max(P.y,1.)/4.9), c=(uT-end)/per+aR.x, id=floor(c), ta=fract(c)*per/(.75+.5*aR.w), on=step(h(id+aR.x*113.),uWet*aR.z)*step(h(id*7.+aR.x*31.),.6)*step(9.,P.y)*step(ta,1.); vec2 g=vec2(float(gl_VertexID&1)*2.-1.,float(gl_VertexID>>1)); float s=mix(1.3,3.0,aR.w*aR.w); q=vec2(g.x*1.15,g.y*1.2-.12); vA=vec2(ta,aR.x); vec4 a=uVP*vec4(P.x-1.5*end*(aR.w-.5)+q.x*s*1.35,q.y*s,P.z,1.); gl_Position=on*uK<=0.?vec4(2,2,2,1):a; }`;
const CUP_FS = `#version 300 es
precision highp float; in vec2 q; flat in vec2 vA; uniform float uK; out vec4 o; float ball(vec2 p,vec2 c,float r){ return r-length(p-c); }
void main(){ float t=vA.x, y=q.y, side=sin(vA.y*90.); vec2 p=vec2(q.x-.18*side*max(y,0.),y); float hh=.92*sin(3.1416*min(1.,t*1.25)), wd=.10+.16*(1.-t), jet=wd*pow(clamp(1.-p.y/max(hh,.02),0.,1.),.7)+.30*exp(-max(p.y,0.)*9.)*(1.-t)-abs(p.x); if(y<0.||hh<=0.) jet=-1.; // one plump jet with a foot, and three drops thrown off
  float E=jet; for(float i=0.;i<3.;i++){ float v=(i-1.)*.75+.2*side, u=1.5+.5*sin(vA.y*50.+i*2.); E=max(E,ball(q,vec2(v*t,.1+u*t-2.1*t*t),(.075-.018*i)*(1.-t*.5))); } float g=max(length(vec2(dFdx(q.x),dFdy(q.y))),1e-5), a=smoothstep(-.7,.7,E/g), hi=smoothstep(-.7,.7,(E-.045)/g);
  vec3 c=mix(vec3(.70,.815,.89),vec3(.215,.445,.690),hi*step(y,.55*hh)); float r=length(q*vec2(1.,10.))-(.25+.85*t), gr=max(length(vec2(dFdx(r),dFdy(r))),1e-5), ring=(1.-smoothstep(.4,1.4,abs(r)/gr))*(1.-t)*.7; c=mix(vec3(.45,.62,.82),c,a); a=max(a*smoothstep(1.,.75,t),ring)*uK*.9; if(a<.004) discard; o=vec4(c*a,a); }`;
const PUT_FS = `#version 300 es
precision highp float; in vec2 vUv; uniform sampler2D uLay,uSite,uRaw; uniform vec3 uBall; out vec4 o;
void main(){ vec4 a=texture(uLay,vUv); if(a.a<=0.) discard; vec3 c=a.rgb/a.a, li=max(texture(uSite,vUv).rgb-texture(uRaw,vUv).rgb,0.); li*=mix(smoothstep(.30,.95,max(li.r,li.g)),1.,smoothstep(.75,1.15,length(gl_FragCoord.xy-uBall.xy)/uBall.z)); o=vec4((1.-(1.-c)*(1.-li))*a.a,a.a); }`;

// ---- the mesh, in the coordinates of whale.js: chain node and fraction, two offsets in that frame, normal, and what the pen needs to know
function mesh(W) {
  const { back, belly, wide, jaw, throat, flipLE, flipTE, flukeLE, flukeTE0, FLIP, FLUKE, arcOf, arcT, table } = W, S = [], N = [], C = [], D = [], I = [];
  const bow = table([[0, 0], [.010, 16], [.022, 50], [.045, 72], [.08, 84], [.14, 82], [.20, 66], [.26, 63], [.34, 65], [.44, 60], [.52, 58], [.60, 48], [.70, 33], [.80, 15], [.87, 0], [1, 0]], 1); // half angle of the pale side, from the belly line
  const bumps = [[.05, 0], [.095, 0]]; for (const q of [-1, 1]) for (let i = 0; i < 6; i++) { bumps.push([.026 + i * .026, q * (30 + i * 1.5)]); if (i < 5) { const s = .03 + i * .028; bumps.push([s, q * (jaw(s) + 13)]); } }
  // rows x cols grid; at(i, j) gives rest position [forward, a, b], put(i, j) what is stored; normals are taken from the grid
  const grid = (rows, cols, at, info, part, loop, node) => {
    const base = S.length / 4, P = []; for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) P.push(at(i, j)); const p = (i, j) => P[clamp(i, 0, rows) * (cols + 1) + (loop ? (j + cols) % cols : clamp(j, 0, cols))];
    let turn = 0; const nor = []; for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) { const a = p(i + 1, j), b = p(i - 1, j), c = p(i, j + 1), d = p(i, j - 1), x = [a[0] - b[0], a[1] - b[1], a[2] - b[2]], y = [c[0] - d[0], c[1] - d[1], c[2] - d[2]], n = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]], l = Math.hypot(...n); nor.push(l > 1e-9 ? n.map((v) => v / l) : [1, 0, 0]); const m = P[i * (cols + 1) + j].mid; if (l > 1e-9) turn += Math.sign(n[0] * m[0] + n[1] * m[1] + n[2] * m[2]); }
    const f = turn < 0 ? -1 : 1; for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) { const k = i * (cols + 1) + j, q = P[k], n = nor[k], [nd, fr] = node(q, i, j), t = info(i, j, q), w = n[0] === 1 && n[1] === 0 ? 1 : f; S.push(nd, fr, q[1], q[2]); N.push(n[1] * w, n[2] * w, n[0] * w, part); C.push(...t[0]); D.push(...t[1]); if (i < rows && j < cols) { const a = base + k, b = a + 1, c = a + cols + 1, d = c + 1; f > 0 ? I.push(a, c, b, b, c, d) : I.push(a, b, c, b, d, c); } }
  };
  const HEAD = 7, NS = 430, NP = 224, sAt = (i) => (i <= HEAD ? 0 : ((i - HEAD) / (NS - HEAD)) ** 1.3), T = (s) => arcT(s)[90], col = [];
  for (let i = 0; i <= NS; i++) { const s = sAt(i), t = arcT(s), one = (deg) => arcOf(s, deg * RAD); col.push({ s, T: t[90], jaw: one(jaw(s)), half: Math.max(.5, t[90] - one(180 - throat(s))), pale: t[90] - one(180 - bow(s)), eye: t[90] - one(97), b: back(s) * L, v: belly(s) * L, w: wide(s) * L, bumps: bumps.filter((b) => Math.abs(b[0] - s) * L < 4) }); }
  const phi = (j) => { const p = (j / NP) * 2 * PI; return p <= PI ? p : p - 2 * PI; };
  grid(NS, NP, (i, j) => {
    const c = col[i], s = c.s, p = phi(j), k = i < HEAD ? Math.sin((i / HEAD) * PI / 2) : 1, cs = Math.cos(p), sn = Math.sin(p); let a = (cs > 0 ? c.b : c.v) * cs, b = c.w * sn; const arc = arcOf(s, Math.abs(p)); let up = 0;
    const J = arc - c.jaw, jr = ss(.004, .03, s) * (1 - ss(.19, .216, s)); up += jr * (.55 * Math.exp(-(((J - 1.6) / 1.5) ** 2)) - .55 * Math.exp(-((J / .7) ** 2)));
    for (const h of c.bumps) { const d2 = ((h[0] - s) * L) ** 2 + ((arc - arcOf(s, Math.abs(h[1]) * RAD)) * (h[1] * p < 0 ? 9 : 1)) ** 2; up += .55 * Math.exp(-d2 / 1.5); }
    if (s > .684) up += 1.1 * Math.abs(Math.sin((s - .684) * 95)) * Math.exp(-((arc / 2.4) ** 2)) * (1 - ss(.93, .96, s)); const l = Math.hypot(a / (cs > 0 ? c.b : c.v) ** 2, b / c.w ** 2) || 1; a += up * (a / (cs > 0 ? c.b : c.v) ** 2) / l; b += up * (b / c.w ** 2) / l;
    const q = [-s * L + (i < HEAD ? 1.9 * Math.cos((i / HEAD) * PI / 2) * .5 : 0), a * k, b * k]; q.mid = i < HEAD ? [1, 0, 0] : [0, q[1], q[2]]; q.arc = arc; return q;
  }, (i, j, q) => { const c = col[i], p = phi(j), sg = p >= 0 ? 1 : -1, e = (c.T - q.arc) * sg; return [[c.s - (i < HEAD ? (1 - i / HEAD) * .012 : 0), e, (e / c.half) * PAIRS, q.arc - c.jaw], [c.pale - Math.abs(e), c.eye, j <= NP / 2 ? 1 : -1, q.arc]]; }, 0, true,
  (q) => { const k = clamp(-q[0] / L, -.02, 1) * (KB - 1), i = clamp(Math.floor(k), 0, KB - 2); return [i, k - i]; });
  // the low fin on its hump
  const fin = table([[.585, -.6], [.600, .7], [.610, 1.8], [.626, 3.8], [.642, 5.6], [.654, 6.75], [.662, 6.95], [.668, 6.4], [.672, 4.4], [.677, 2.0], [.684, .5], [.692, -.6]], 1);
  grid(60, 28, (i, j) => { const s = .585 + .107 * i / 60, t = (j / 28 - .5) * PI, h = fin(s), b0 = back(s) * L - 1.4, q = [-s * L, b0 + Math.max(.1, h + 1.4) * Math.cos(t) ** .8, (.35 + .85 * Math.sqrt(Math.max(0, h + .6) / 7.6)) * 1.5 * Math.sin(t)]; q.mid = [0, Math.cos(t), Math.sin(t)]; return q; }, (i, j) => [[.585 + .107 * i / 60, (j - 14) / 4, 0, 0], [0, 0, 0, 0]], 1, false, (q) => { const k = (-q[0] / L) * (KB - 1), n = Math.floor(k); return [n, k - n]; });
  // flippers and flukes: lens sections, a knobbed front edge on the flippers
  for (let c = 0; c < 4; c++) {
    const flip = c < 2, span = flip ? FLIP : FLUKE, side = c & 1 ? 1 : -1, R = 150, Q = 36, r0 = flip ? -.12 : -.02; const le = (r) => { if (!flip) return flukeLE(Math.max(0, r)); const x = (r - .07) / .885 * 8, on = ss(.03, .08, r) * (1 - ss(.955, .985, r)); return flipLE(Math.max(0, r)) + on * (-.75 + 1.9 * Math.abs(Math.sin(PI * x)) ** .75); }, te = (r) => (flip ? flipTE(Math.max(0, r)) : flukeTE0(Math.max(0, r)) + .5 * Math.sin(r * 61) * ss(.04, .15, r) * (1 - ss(.9, 1, r)));
    grid(R, Q, (i, j) => { const w = i / R, r = r0 + (1 - r0) * (1 - (1 - w) ** 1.25), t = (j / Q) * 2 * PI, A = le(r), B = te(r), end = Math.sqrt(clamp((1 - r) / .035)), m = (A + B) / 2, h = (A - B) / 2 * (.25 + .75 * end), cs = Math.cos(t), sn = Math.sin(t), th = (flip ? .085 : .06) * (A - B) * end * (1 + .5 * cs) * (1 + .7 * (1 - ss(-.1, .2, r))); const q = [r * span, m + h * cs, th * sn]; q.mid = [0, cs, sn]; q.r = r; q.y = cs; return q; },
      (i, j, q) => [[q.r, q.y, q[1], q.r * span], [q[2] * -side * (flip ? 1 : 1), span, c, 0]], flip ? 2 : 3, true, (q) => { const k = q.r * (KC - 1), n = clamp(Math.floor(k), 0, KC - 2); return [KB + c * KC + n, k - n]; });
  }
  return { S: new Float32Array(S), N: new Float32Array(N), C: new Float32Array(C), D: new Float32Array(D), I: new Uint32Array(I) };
}

export async function create(gl, { w, h, site, noise, samples = 4 }) {
  // whale.js keeps its frames to itself; stop its build just after it has laid out the lamps and take what we need
  const { build, peek: W } = await expose('parts/whale.js', [['const W = 12, way = new', 'Object.assign(__peek, { F, K, frames, raw, q, recs, girth, back, belly, wide, jaw, throat, table, flipLE, flipTE, flukeLE, flukeTE0, FLIP, FLUKE, arcT, arcOf }); return; const W = 12, way = new']]);
  const { build: whole, peek: K2 } = await expose('parts/whale.js', [['const arc = [0]; for', '__peek.cr = cr; const arc = [0]; for']]); whole(site.n); const cr = K2.cr; // when each machine leaves for the crown
  build(site.n); const seat = unpack(await (await fetch(`/site/data/show-${site.n}.bin`)).arrayBuffer(), site.n).perms.whale, M = mesh(W), max = Math.min(samples, gl.getParameter(gl.MAX_SAMPLES));
  const [col, band, lace, cup, body, run, rip, put] = await Promise.all([program(gl, COL_VS, COL_FS(noise), 'whale collar'), program(gl, BAND_VS, BAND_FS(noise), 'whale foam'), program(gl, LACE_VS, LACE_FS(noise), 'whale rings'), program(gl, CUP_VS, CUP_FS, 'whale drops land'), program(gl, VS(noise), FS(noise), 'whale'), program(gl, RUN_VS, PEN_FS, 'whale water'), program(gl, RIP_VS, PEN_FS, 'whale ripples'), program(gl, FULL_VS, PUT_FS, 'whale on picture')]);
  const buf = (data, loc, div = 0) => { gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 4, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(loc, div); };
  const vao = gl.createVertexArray(), drops = gl.createVertexArray(), waves = gl.createVertexArray(), empty = gl.createVertexArray();
  gl.bindVertexArray(vao); buf(M.S, 0); buf(M.N, 1); buf(M.C, 2); buf(M.D, 3); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, M.I, gl.STATIC_DRAW);
  let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, ds = [], dr = [], ws = [], DROPS = 130, WAVES = 13;
  for (let i = 0; i < DROPS; i++) { const f = i % 5; if (f < 3) { const c = f === 2 ? 1 : 0, r = .12 + .85 * rnd(), k = r * (KC - 1), n = Math.min(KC - 2, k | 0); ds.push(KB + c * KC + n, k - n, W.flipTE(r), 0); } else { const s = .06 + .5 * rnd(), p = PI + (rnd() - .5) * 1.5, k = s * (KB - 1), n = k | 0; ds.push(n, k - n, W.belly(s) * L * Math.cos(p), W.wide(s) * L * Math.sin(p)); } dr.push(rnd(), rnd(), f < 3 ? 1 : .7, rnd()); }
  for (let i = 0; i < WAVES; i++) ws.push(((i + .5) / WAVES) ** 1.25, rnd(), rnd(), rnd());
  gl.bindVertexArray(drops); buf(new Float32Array(ds), 0, 1); buf(new Float32Array(dr), 1, 1); gl.bindVertexArray(waves); buf(new Float32Array(ws), 0, 1); gl.bindVertexArray(null);
  const lay = target(gl, w, h, { depth: true, samples: max, format: gl.RGBA8 }), FT = gl.createTexture(), data = new Float32Array(NODES * 16), F = W.F, at = new Float32Array(4), unit = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); }, KEY = new Float32Array(3), RIM = unit([.88, .22, -.30]);
  gl.bindTexture(gl.TEXTURE_2D, FT); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, 4, NODES); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  const tex = (k, t, l) => { gl.activeTexture(gl.TEXTURE0 + k); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(l, k); };
  const common = (U, f) => { tex(0, FT, U.uF); gl.uniformMatrix4fv(U.uVP, false, f.viewProj); gl.uniform2f(U.uRes, w, h); gl.uniform3fv(U.uEye, f.eye); };

  // While a flipper leaves or meets the water its machines cannot be where the figure wants them (whale.js bends their way round the surface).
  // So each fin is moved, node by node, to where its lit machines really are; and the lids go with the amber one, which is the eye.
  const off = new Float64Array(KC * 4), tmp = new Float64Array(KC * 4), look = new Float32Array(2), spot = [], here = new Float32Array(4), GS = 40, GP = 24, skin = new Float32Array(GS * GP * 4), skin2 = new Float32Array(GS * GP * 4), BT = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, BT); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, GS, GP); for (const [p, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.REPEAT]]) gl.texParameteri(gl.TEXTURE_2D, p, v);
  const lay3 = new Float64Array(KC * 12);
  let way = 0; // found once, from the pose in which it opens
  function fold(w) {
    const g = (o, i, f) => F[i * 12 + o] * (1 - f) + F[i * 12 + 12 + o] * f, o0 = KB * 12;
    for (let j = 0; j < KC; j++) {
      const r = j / (KC - 1), s = .30 + r * W.FLIP / L * .97, p = -(104 + 10 * r - 26 * r * r) * RAD, k = s * (KB - 1), i = Math.floor(k), f = k - i, cs = Math.cos(p), sn = Math.sin(p), a = (cs > 0 ? W.back(s) : W.belly(s)) * L * cs, b = W.wide(s) * L * sn, up = 2.2 + 1.5 * Math.sin(r * PI), l = Math.hypot(a, b), ua = a / l, ub = b / l;
      for (let c = 0; c < 3; c++) { const u = g(3 + c, i, f), v = g(6 + c, i, f), t = u * ub - v * ua; lay3[j * 12 + c] = g(c, i, f) + u * (a + ua * up) + v * (b + ub * up); lay3[j * 12 + 3 + c] = t; lay3[j * 12 + 6 + c] = u * ua + v * ub; }
    }
    // which way round: as it will be when it opens, leading edge to leading edge
    let d = 0; for (let j = 0; j < KC; j++) for (let c = 0; c < 3; c++) d += lay3[j * 12 + 3 + c] * F[o0 + j * 12 + 3 + c]; if (!way) way = d < 0 ? -1 : 1; const sg = way;
    for (let j = 0; j < KC; j++) { const o = o0 + j * 12, m = j * 12, a = Math.max(0, j - 1) * 12, b = Math.min(KC - 1, j + 1) * 12, e = [0, 1, 2].map((c) => lay3[b + c] - lay3[a + c]), l = Math.hypot(...e); for (let c = 0; c < 3; c++) { lay3[m + 9 + c] = e[c] / l; lay3[m + 3 + c] *= sg; } const E = (c) => lay3[m + 9 + c], C = (c) => lay3[m + 3 + c]; lay3[m + 6] = E(1) * C(2) - E(2) * C(1); lay3[m + 7] = E(2) * C(0) - E(0) * C(2); lay3[m + 8] = E(0) * C(1) - E(1) * C(0);
      for (let c = 0; c < 12; c++) F[o + c] += (lay3[m + c] - F[o + c]) * w; for (const v of [3, 6, 9]) { const n = Math.hypot(F[o + v], F[o + v + 1], F[o + v + 2]) || 1; for (let c = 0; c < 3; c++) F[o + v + c] /= n; } }
  }
  function follow(up) {
    const I = site.inst, q = W.q, R = W.recs;
    for (let c = 0; c < 4; c++) {
      off.fill(0); const from = KB + c * KC; let near = 0, all = 0, on = 0;
      for (let i = 0; i < site.n; i++) { const r = R[seat[i]]; if (!r || r.part !== (c < 2 ? 4 : 5) || r.node < from || r.node >= from + KC) continue; const o = i * 16, lit = ss(.04, .3, I[o + 3]); W.raw(seat[i]); const x = I[o] - q[0], y = I[o + 1] - q[1], z = I[o + 2] - q[2], close = 1 - ss(14, 26, Math.hypot(x, y, z)), g = lit * close; all++; near += close; on += g; if (!g) continue; for (const [n, w] of [[r.node - from, (1 - r.f) * g], [r.node - from + 1, r.f * g]]) { off[n * 4] += x * w; off[n * 4 + 1] += y * w; off[n * 4 + 2] += z * w; off[n * 4 + 3] += w; } }
      here[c] = c < 2 ? Math.max(ss(.5, .92, near / all), c ? 0 : up * ss(9, 21, F[from * 12 + 1])) : ss(.12, .45, on / all); // a fluke is drawn only while its lamps burn
      off[3] += 6; for (let k = 0; k < 6; k++) { tmp.set(off); for (let j = 0; j < KC; j++) for (let a = 0; a < 4; a++) off[j * 4 + a] = tmp[j * 4 + a] * .5 + (tmp[Math.max(0, j - 1) * 4 + a] + tmp[Math.min(KC - 1, j + 1) * 4 + a]) * .25; }
      for (let j = 0; j < KC; j++) { const o = (from + j) * 12, w = off[j * 4 + 3] + .02; for (let a = 0; a < 3; a++) F[o + a] += off[j * 4 + a] / w * (c ? 1 : 1 - .45 * up); }
    }
    // The skin does the same, softly, where a few machines fly off it: over the snout as it falls, at the waterline.
    skin.fill(0); for (let i = 0; i < site.n; i++) { const r = R[seat[i]]; if (!r || r.part > 3) continue; const o = i * 16, lit = ss(.04, .3, I[o + 3]); if (!lit) continue; W.raw(seat[i]); const x = I[o] - q[0], y = I[o + 1] - q[1], z = I[o + 2] - q[2], ex = site.f.eye[0] - q[0], ey = site.f.eye[1] - q[1], ez = site.f.eye[2] - q[2], see = ss(-.25, .1, (q[3] * ex + q[4] * ey + q[5] * ez) / Math.hypot(ex, ey, ez)), g = lit * see * (1 - ss(9, 15, Math.hypot(x, y, z))); if (!g) continue; const a = clamp(r.s * GS - .5, 0, GS - 1.001), b = (Math.atan2(r.b, r.a) / (2 * PI) + 1) * GP - .5, m = a | 0, n = Math.floor(b), fa = a - m, fb = b - n; for (const [u, v, w] of [[m, n, (1 - fa) * (1 - fb)], [m + 1, n, fa * (1 - fb)], [m, n + 1, (1 - fa) * fb], [m + 1, n + 1, fa * fb]]) { const k = (u + (v % GP) * GS) * 4, c = w * g; skin[k] += x * c; skin[k + 1] += y * c; skin[k + 2] += z * c; skin[k + 3] += c; } }
    for (let p = 0; p < 2; p++) { skin2.set(skin); for (let v = 0; v < GP; v++) for (let u = 0; u < GS; u++) for (let c = 0; c < 4; c++) { const at = (a, b) => skin2[(clamp(a, 0, GS - 1) + ((b + GP) % GP) * GS) * 4 + c]; skin[(u + v * GS) * 4 + c] = at(u, v) * .4 + (at(u + 1, v) + at(u - 1, v) + at(u, v + 1) + at(u, v - 1)) * .15; } }
    for (let k = 0; k < skin.length; k += 4) { const w = skin[k + 3] + .08; const l = Math.hypot(skin[k], skin[k + 1], skin[k + 2]) / w, s = 1 / (w * (1 + Math.max(0, l - 3.5) / 4.2)); skin[k] *= s; skin[k + 1] *= s; skin[k + 2] *= s; }
    const h = site.hero * 16, r = R[seat[site.hero]], o = r.node * 12; W.raw(seat[site.hero]); const d = [I[h] - q[0], I[h + 1] - q[1], I[h + 2] - q[2]], sk = (Math.min(GS - 1, Math.round(r.s * GS - .5)) + (Math.round((Math.atan2(r.b, r.a) / (2 * PI) + 1) * GP - .5) % GP) * GS) * 4, un = d.forEach((_, c) => { d[c] -= skin[sk + c]; }), dot = (k) => d[0] * F[o + k] + d[1] * F[o + k + 1] + d[2] * F[o + k + 2], x = -dot(9), y = dot(3), s = Math.min(1, 7 / (Math.hypot(x, y) || 1)); look[0] = x * s; look[1] = y * s;
  }

  const turn = (c) => { const x = clamp((c - 222) / 16); return .10 - .36 * Math.sin(x * PI); }; // where the lamps' light comes from while it hangs: it goes behind the shoulder and returns
  // impact: 0 to 1, how far the blow has come; at 1 the water has closed over the whale and it is no longer drawn. By itself from the evening's clock.
  // Called before the site's picture is made: the whale's own machines that have come away from it are eased onto the point of the skin they
  // belong to; a fin's lamp whose place is under water goes dark. A machine is let go, slowly, as its flight into the crown begins; the crown's own lamps, the spray and the eye are never touched.
  W.frames(0, uAt(219.5)); fold(0);
  let eased = null;
  // Behind the front sheet a lamp that still belongs to the body goes dark; one that is already on its way to the crown shows through a little, and is bright again when it comes out above the foam.
  const hide = (k) => { const t = site.now.clock, I = site.inst, s = uAt(t) * 56, D = k * (1 - ss(250.2, FRONT.to - .05, t)); for (let i = 0; i < site.n; i++) { if (i === site.hero) continue; const o = i * 16, [x, y] = FRONT.at(site.f.eye, I[o], I[o + 1], I[o + 2]), h = FRONT.edge(x, t); if (h < .5) continue; const c = seat[i] * 9, way = ss(.1, .5, (s - cr[c + 5]) / cr[c + 6]); I[o + 3] *= 1 - D * (1 - .22 * way) * ss(-6, 5, h - y) * ss(.5, 4, h); } };
  const sink = (c) => { const d = 34 * ss(247.7, 250.1, c); if (d > 0) for (let i = 0; i < NODES; i++) F[i * 12 + 1] -= d; };
  const before = ({ k = 1 } = {}) => {
    const now = site.now, I = site.inst; if (!now || !I || k <= 0 || now.clock <= 213 || now.clock >= FRONT.to || I === eased) return; eased = I;
    const clock = now.clock + 1 / 30, gate = k * ss(213.2, 215, now.clock) * (1 - ss(248.6, 249.9, now.clock)), s = uAt(now.clock) * 56, up = 1 - ss(216.4, 222.4, clock); const last = k * ss(213.2, 215, now.clock) * (1 - ss(249.8, FRONT.to - .1, now.clock)); if (last <= 0) return void (now.clock > FRONT.from && hide(k)); W.frames(now.idle + 1 / 30, uAt(clock)); sink(clock); if (up > 0) fold(up);
    for (let i = 0; i < site.n; i++) {
      const r = W.recs[seat[i]]; if (!r || i === site.hero) continue; const c = seat[i] * 9, hold = r.part === 4 ? last /* a flipper keeps its lamps until the foam has closed over it */ : gate * (1 - ss(-.34, .10, (s - cr[c + 5]) / cr[c + 6])); if (hold <= 0) continue;
      W.raw(seat[i]); const o = i * 16, q = W.q, dx = q[0] - I[o], dy = q[1] - I[o + 1], dz = q[2] - I[o + 2], fin = r.part > 3, near = 1 - ss(16, 64, Math.hypot(dx, dy, dz)), dry = fin ? ss(1, 9, q[1]) : ss(3, 26, q[1]), w = hold * near * (fin ? 1 : dry);
      I[o] += dx * w; I[o + 1] += dy * w; I[o + 2] += dz * w; const place = fin ? near * near * dry : 1 - (1 - near) * dry; I[o + 3] *= 1 - hold * (1 - place);
    }
    if (now.clock > FRONT.from) hide(k);
  };

  // where the skin goes through the water: left, right and nearest point, taken along sixteen lines from snout to tail, so it moves without steps
  const LINES = Array.from({ length: 16 }, (_, j) => { const p = (j / 16) * 2 * PI, c = Math.cos(p), v = Math.sin(p); return Array.from({ length: KB }, (_, i) => { const s = i / (KB - 1); return [(c > 0 ? W.back(s) : W.belly(s)) * L * c, W.wide(s) * L * v]; }); }), ring = new Float32Array(3);
  const waterline = () => { const Y = 3; let a = 1e9, b = -1e9, z = -1e9; for (const line of LINES) { let x0 = 0, y0 = 0, z0 = 0; for (let i = 0; i < KB; i++) { const o = i * 12, [u, v] = line[i], x = F[o] + F[o + 3] * u + F[o + 6] * v, y = F[o + 1] + F[o + 4] * u + F[o + 7] * v, q = F[o + 2] + F[o + 5] * u + F[o + 8] * v; if (i && (y0 - Y) * (y - Y) <= 0 && y !== y0) { const k = (Y - y0) / (y - y0), X = x0 + (x - x0) * k, Z = z0 + (q - z0) * k; a = Math.min(a, X); b = Math.max(b, X); z = Math.max(z, Z); } x0 = x; y0 = y; z0 = q; } } if (b < a) return false; ring[0] = a; ring[1] = b; ring[2] = z; return true; };
  // the lips: where along the cut (-1 left, 1 right), half width, height, side they fall to, seconds of one turn, phase
  const LIPS = [[-.95, 13, 8.2, -1, 15, .30], [.95, 12, 9.6, 1, 19, .62], [.10, 14, 6.4, -1, 17, .05], [-.35, 9, 5.2, 1, 12, .80], [.55, 9, 5.6, 1, 14, .42]];

  // k: how far it is drawn. water: 0 to 1, how much runs off (by itself: a lot as it comes up, little at the top). lead: seconds the pose runs ahead of the machines
  const draw = ({ k = 1, seed = 0, raw, to = null, water = null, lead = 1 / 30, impact = null }) => {
    const blow = impact ?? clamp((site.now.clock - 246.3) / 3.65); if (k <= 0 || blow >= 1) return; const now = site.now, f = site.f, clock = now.clock + lead, z = clock - START; W.frames(now.idle + lead, uAt(clock)); sink(clock); const up = 1 - ss(216.4, 222.4, clock); if (up > 0) fold(up); follow(ss(0, .02, up));
    for (let i = 0, d = 0; i < NODES; i++) { const o = i * 12; for (let c = 0; c < 4; c++) { data[d++] = F[o + c * 3]; data[d++] = F[o + c * 3 + 1]; data[d++] = F[o + c * 3 + 2]; data[d++] = c ? 0 : i < KB ? W.girth[i] : 1; } }
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, FT); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 4, NODES, gl.RGBA, gl.FLOAT, data);
    // where the body goes through the water, and how wide it is there
    let x0 = 1e9, x1 = -1e9, zc = 0, n = 0; for (let i = 0; i < KB; i++) { const o = i * 12, r = W.wide(i / (KB - 1)) * L; if (Math.abs(F[o + 1]) < r + 3) { x0 = Math.min(x0, F[o] - r * .8); x1 = Math.max(x1, F[o] + r * .8); zc += F[o + 2]; n++; } } at[0] = n ? (x0 + x1) / 2 : 0; at[2] = n ? zc / n : 0; at[3] = n ? (x1 - x0) / 2 + 4 : 0;
    lay.bind(); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.CULL_FACE); gl.useProgram(body.p); const U = body.u; common(U, f); tex(1, BT, U.uB); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, GS, GP, gl.RGBA, gl.FLOAT, skin);
    const hang = ss(219, 225, clock) * (1 - ss(237, 242, clock)), az = .30 + (turn(clock) - .30) * hang, kl = Math.hypot(.86, .40, az); KEY[0] = -.86 / kl; KEY[1] = .40 / kl; KEY[2] = az / kl; const land = ss(240, 244, clock); { const x = KEY[0] + (-.42 - KEY[0]) * land, y = KEY[1] + (.88 - KEY[1]) * land, v = KEY[2] + (.22 - KEY[2]) * land, l = Math.hypot(x, y, v); KEY[0] = x / l; KEY[1] = y / l; KEY[2] = v / l; } gl.uniform1f(U.uLate, land); gl.uniform1f(U.uFold, ss(0, 1, up)); gl.uniform1f(U.uTurn, (clock - 224) / 13); gl.uniform1f(U.uHang, hang); gl.uniform3fv(U.uKey, KEY); gl.uniform3fv(U.uRim, RIM); gl.uniform1f(U.uSeed, (seed % 97) * 1.37); gl.uniform1f(U.uK, k); gl.uniform2fv(U.uLook, look); gl.uniform4fv(U.uFins, here); gl.uniform1f(U.uT, clock); const foamy = k * ss(213.4, 216.5, clock) * (1 - ss(244.2, 245.8, clock)); gl.uniform1f(U.uCol, ss(213.4, 216.5, clock) * (1 - ss(243, 245.8, clock))); gl.uniform1f(U.uAmber, Math.min(1, site.inst[site.hero * 16 + 3])); gl.bindVertexArray(vao);
    gl.cullFace(gl.BACK); gl.uniform1f(U.uHull, 0); gl.drawElements(gl.TRIANGLES, M.I.length, gl.UNSIGNED_INT, 0);
    gl.cullFace(gl.FRONT); gl.uniform1f(U.uHull, 1); gl.drawElements(gl.TRIANGLES, M.I.length, gl.UNSIGNED_INT, 0); gl.cullFace(gl.BACK); gl.disable(gl.CULL_FACE);
    gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); const late = clamp(k * 2 - 1) * (1 - ss(0, .5, blow));
    const wet = water ?? ss(4, 8, z) * (1 - .8 * ss(15, 27, z)); if (wet > 0 && late > 0) { gl.useProgram(run.p); common(run.u, f); gl.uniform1f(run.u.uT, clock); gl.uniform1f(run.u.uWet, wet); gl.uniform1f(run.u.uK, late); gl.uniform3f(run.u.uCol, .62, .78, .98); gl.bindVertexArray(drops); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 30, DROPS); }
    if (n && late > 0) { gl.useProgram(rip.p); common(rip.u, f); gl.uniform4fv(rip.u.uAt, at); gl.uniform1f(rip.u.uT, clock); gl.uniform1f(rip.u.uK, late); gl.uniform3f(rip.u.uCol, .42, .60, .92); gl.bindVertexArray(waves); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 42, WAVES); }
    gl.disable(gl.DEPTH_TEST); 
    if (foamy > 0 && waterline()) {
      const t = now.idle, still = 1 - ss(242.6, 244.6, clock), Z = ring[2] + 3, mid = (ring[0] + ring[1]) / 2, hw = (ring[1] - ring[0]) / 2, sd = (seed % 97) * 1.37, on = (p) => { gl.useProgram(p.p); const U = p.u; gl.uniformMatrix4fv(U.uVP, false, f.viewProj); if (U.uRes) gl.uniform2f(U.uRes, w, h); if (U.uEye) gl.uniform3fv(U.uEye, f.eye); if (U.uT) gl.uniform1f(U.uT, t); if (U.uSeed) gl.uniform1f(U.uSeed, sd); if (U.uK) gl.uniform1f(U.uK, 1); if (U.uS) gl.uniform4f(U.uS, ring[0], ring[1], Z + 1, foamy); return U; };
      gl.bindVertexArray(empty); if (still > 0) { const U = on(lace); gl.uniform1f(U.uK, foamy * still * .85); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
      { const U = on(col); for (const [x, W0, H, side, turn, ph] of LIPS) { const c = t / turn + ph, q = c - Math.floor(c), id = Math.floor(c) * 3.7 + ph * 40, up = ss(0, .42, q) * (1 - ss(.62, 1, q)); if (up * foamy < .04) continue; gl.uniform4f(U.uS, mid + x * hw + side * 3 * q, W0 * (.55 + .45 * up) * (.7 + hw / 45), H * up * foamy, side); gl.uniform4f(U.uC, Z, .10 + .85 * ss(.12, .85, q), id, 0); gl.drawArrays(gl.TRIANGLES, 0, 32 * 10 * 6); } }
      on(band); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      if (wet > 0 && still > 0) { gl.useProgram(cup.p); common(cup.u, f); gl.uniform1f(cup.u.uT, clock); gl.uniform1f(cup.u.uWet, wet); gl.uniform1f(cup.u.uK, foamy * still); gl.bindVertexArray(drops); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, DROPS); }
    }
    gl.depthMask(true); lay.resolve(); gl.bindFramebuffer(gl.FRAMEBUFFER, to); gl.viewport(0, 0, w, h); gl.useProgram(put.p); tex(0, lay.tex, put.u.uLay); tex(1, site.tex, put.u.uSite); tex(2, raw, put.u.uRaw); const e = site.project(site.hero, spot), px = f.proj[5] * h * .5 / Math.max(1, e[2]); gl.uniform3f(put.u.uBall, e[0], h - e[1], 2.5 * px); gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.BLEND); gl.bindVertexArray(null); gl.activeTexture(gl.TEXTURE0);
  };
  draw.before = before; draw.whale = W; draw.fins = here; return draw;
}

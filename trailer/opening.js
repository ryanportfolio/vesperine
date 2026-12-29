// The first ten seconds, drawn: the flower, the moon and the name, each on the very surface the site hangs its lamps on.
// All of it is flat strips with their own coordinates in metres, inked from those: no picture is searched for edges, so a line is as smooth in 4K as in HD.
// Ink arrives while a figure stands and leaves in strokes while the machines change places. Age is in seconds since first light.
import { expose } from './expose.js';
import { program, target, FULL_VS } from '/site/js/parts/gl.js';
import { unpack, wordCount } from '/site/js/show.js';
const clamp = (x) => (x < 0 ? 0 : x > 1 ? 1 : x), smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); }, rise = (s, a, b) => smooth((s - a) / (b - a)), even = (s, a, b) => clamp((s - a) / (b - a)), TAU = Math.PI * 2, RAD = Math.PI / 180;
const EYE = [0, 3.7, 4.5], BURST = [0, 71, -212], OPEN = 2.5;
// When ink comes and goes, in seconds of age.
const LEAVE = [3.95, 4.8], MOON = [5.85, 6.75, 7.25, 8.05], WRITE = [9.75, 10.95];

const COMMON = (NOISE) => `#version 300 es
precision highp float; precision highp int; ${NOISE} uniform sampler2D uSite,uRaw; uniform vec2 uRes; uniform float uSeed,uK; float u;
vec3 lamps(vec3 c,float k){ vec2 q=gl_FragCoord.xy/uRes; vec3 li=max(texture(uSite,q).rgb-texture(uRaw,q).rgb,0.); return 1.-(1.-c)*(1.-li*k); }
float band(float px){ return clamp(px+.5,0.,1.); }
float h2(float a,float b){ return h1(vec2(a*7.+3.,b*13.+11.)); }`;

// --- petals
const PETAL_VS = `#version 300 es
precision highp float; layout(location=0) in vec2 aV; layout(location=1) in vec4 aD; layout(location=2) in vec4 aS; layout(location=3) in vec4 aC;
uniform mat4 uVP; uniform vec4 uBloom; uniform vec3 uAt; out float vA,vW,vF; flat out vec4 vS; flat out vec4 vC; flat out float vR;
void main(){ float foot=aC.y, f=mix(foot,1.04,aV.x), front=uBloom.x-aS.z*smoothstep(0.,1.,f*1.5); if(aS.w>3.5) front=uBloom.x*1.6;
 float wide=4.6*aD.w*aC.z*pow(max(sin(3.14159*pow(min(f,1.),mix(1.25,1.6,step(3.5,aS.w)))),0.),.8), grow=clamp((front-f)/.30,0.,1.); float W=min(wide*pow(grow,.55)+.5,wide*2.+.5)-max(f-1.,0.)*30.-step(grow,0.)*2.;
 float a=aV.y*(max(W,0.)+1.8), l=47.*aD.w*f; vec3 p=uAt+aD.xyz*l*uBloom.y; p.xy+=aS.xy*a; p.z+=aC.x; float drop=aS.w>3.5?f*.15:f; p.y-=9.*drop*drop*uBloom.z+2.2*uBloom.w*drop; vA=a; vW=W; vF=f; vS=aS; vC=aC; vR=atan(aD.y,aD.x); gl_Position=uVP*vec4(p,1.); }`;
const PETAL_FS = (C) => `${C} in float vA,vW,vF; flat in vec4 vS,vC; flat in float vR; uniform float uLeave; layout(location=0) out vec4 o; layout(location=1) out vec4 oIn;
void main(){ u=uRes.y*.001; float tier=vS.w, id=vC.w, heart=step(3.5,tier), sg=vA<0.?-1.:1., boil=(vn(vec2(vF*11.,id*5.+uSeed*17.))-.5)*.16+(vn(vec2(vF*5.,id*9.+sg*3.))-.5)*.45*smoothstep(.2,.5,vF);
 float W=vW+boil, d=W-abs(vA); vec2 gA=vec2(dFdx(vA),dFdy(vA)), gW=vec2(dFdx(vW),dFdy(vW)); float gd=max(length(gW-sg*gA),1e-5), ga=max(length(gA),1e-5), px=d/gd;
 float x=vA/max(W,.05), sl=dot(vS.xy*sg,vec2(-.62,.785)), turn=dot(vS.xy,vec2(-.62,.785))*x; // which edge faces the light, and how far this point of the petal does
 // strokes along the petal: each has its own beginning and end
 float grain=vn(vec2(x*8.+id*31.,vF*1.7+id))-.5, fine=vn(vec2(x*17.+id*13.,vF*5.))-.5;
 vec3 lit,mid,dark; float f=mix(vF,.04+vF*.36,heart); if(tier==3.) f*=.84; float at=f+grain*.20, t1=smoothstep(-.012,.012,at-.40), t2=smoothstep(-.012,.012,at-.60), t3=smoothstep(-.012,.012,at-.76); // gold, rose, mauve, violet: four paints
 lit=mix(mix(mix(vec3(.930,.690,.330),vec3(.880,.400,.420),t1),vec3(.780,.420,.640),t2),vec3(.600,.490,.880),t3); mid=mix(mix(mix(vec3(.700,.370,.150),vec3(.590,.150,.270),t1),vec3(.480,.170,.440),t2),vec3(.330,.230,.620),t3); dark=mix(mix(mix(vec3(.330,.115,.090),vec3(.255,.050,.165),t1),vec3(.205,.060,.250),t2),vec3(.140,.095,.340),t3);
 float shade=.43+turn*.52+(vF-.55)*.36+grain*.30+(tier==2.?-.34:tier==0.?-.06:tier==1.?.04:.12)+.15*dot(vec2(cos(vR),sin(vR)),vec2(-.62,.785))-.34*smoothstep(.66,.25,vF)*(1.-heart)+heart*(.22-.75*smoothstep(.62,.05,vF));
 float ev=.022; vec3 c=mix(dark,mid,smoothstep(-ev,ev,shade-.30)); c=mix(c,lit,smoothstep(-ev,ev,shade-.66)); c=mix(c,mix(lit,vec3(1.,.95,.90),.45),smoothstep(-ev,ev,shade-1.02+fine*.2));
 // pen: hatching that starts at the foot, and fine strokes that come in from the tip
 float N=heart>.5?4.:7., cell=x*N, i=floor(cell), r=h2(i+20.,id), e0=mix(.42,.80,r)-(sg*sl>0.?.0:-.06), mpp=ga*N/max(W,.05), core=abs(fract(cell)-.5+(vn(vec2(vF*6.,i+id*7.))-.5)*.35)/mpp;
 float pen=smoothstep(vC.y,vC.y+.05,vF)*smoothstep(e0,e0-.30,vF), wl=u*1.05*pen; float ink=band(wl-core)*step(.02,pen)*smoothstep(2.5,5.,1./mpp);
 float b0=mix(.62,.86,h2(i+3.,id+40.)), penB=smoothstep(b0,b0+.16,vF)*smoothstep(1.,.93,vF); float cB=abs(fract(cell+.5)-.5)/mpp, inkB=band(u*.8*penB-cB)*step(.02,penB)*(1.-heart)*step(0.,turn+.15);
 // the vein
 float vein=band(u*mix(1.7,.25,smoothstep(vC.y,.92,vF))-abs(vA-.25*sin(vF*5.+id))/ga)*smoothstep(.94,.86,vF)*(1.-.6*heart);
 vec3 line=mix(dark*.55,vec3(.045,.030,.105),.45); c=mix(c,line,ink*.80); c=mix(c,mix(lit,vec3(1.,.93,.95),.5),inkB*.75); c=mix(c,line,vein*.9);
 // the contour: a light one where the petal faces the light, a dark and heavier one where it turns away; outside, the shadow it throws on those behind
 float body=smoothstep(vC.y,vC.y+.12,vF), side=smoothstep(-.35,.35,sl), lw=u*mix(2.6,1.35,side)*mix(.55,1.,body)*(.75+.5*vn(vec2(vF*7.,id*3.+sg))); float cont=band(lw-px);
 c=mix(c,mix(line,mix(lit,vec3(1.,.90,.88),.55),side*smoothstep(.40,.62,vF)),cont);
 float in0=band(px), thr=((1.-side)*1.15+.22)*mix(1.,.45,heart)*smoothstep(1.,.55,vF), out0=(1.-in0)*band((thr+d)/gd)*.62*step(-.2,vW)*smoothstep(1.03,.96,vF);
 // leaving: where the moon will be open it goes first, from the tips, stroke by stroke; the pen lines are last
 float away=abs(mod(vR-${(40 * RAD).toFixed(4)}+3.14159,6.28318)-3.14159)/3.14159, st=vn(vec2(x*9.+id*17.,vF*1.6+id*3.)), late=max(max(ink,vein),cont)*.20, q=uLeave*1.62-away*.40-(1.-vF)*.35-st*.55-late, stay=1.-smoothstep(-.03,.03,q);
 stay*=smoothstep(-.03,.03,uK*1.7-.05-st*.8-(1.-max(max(ink,vein),cont))*.7);
 float a=max(in0,out0)*stay; if(a<.003) discard; in0*=stay; c=lamps(c,.85); o=vec4(c*in0,a); oIn=vec4(in0); }`;

// the flower is painted on its own sheet first, so that a petal throws its shadow on other petals and never on the sky
const LAY_FS = `#version 300 es
precision highp float; uniform sampler2D uA,uB; out vec4 o; void main(){ ivec2 p=ivec2(gl_FragCoord.xy); o=vec4(texelFetch(uA,p,0).rgb,texelFetch(uB,p,0).r); }`;

// --- the moon
const MOON_VS = `#version 300 es
precision highp float; layout(location=0) in vec3 aP; layout(location=1) in vec4 aM; uniform mat4 uVP; out float vA,vW,vH; out float vU; void main(){ vA=aM.x; vW=aM.y; vH=aM.z; vU=aM.w; gl_Position=uVP*vec4(aP,1.); }`;
const MOON_FS = (C) => `${C} in float vA,vW,vH,vU; uniform vec4 uIn; uniform vec3 uCr[5]; out vec4 o;
void main(){ u=uRes.y*.001; float sg=vA<0.?-1.:1., W=vW+(vn(vec2(vH*.12,sg*4.+uSeed*17.))-.5)*.14, d=W-abs(vA); vec2 gA=vec2(dFdx(vA),dFdy(vA)),gW=vec2(dFdx(vW),dFdy(vW)),gH=vec2(dFdx(vH),dFdy(vH)); float gd=max(length(gW-sg*gA),1e-5), ga=max(length(gA),1e-5), gh=max(length(gH),1e-5), px=d/gd, x=clamp(vA/max(W,.02),-1.,1.), z=sqrt(max(0.,1.-x*x)), th=asin(x);
 float in0=band(px); vec3 c=vec3(0.); float a=0.;
 { // body. x: 1 at the hollow side, -1 at the limb
  float far=vU*2.-1., m=fbm(vec2(vH*.075,th*1.5+3.)), g=vn(vec2(vH*.5,th*9.)); // m: the seas
  float val=.62-x*.72-.10*far*far+(m-.5)*.62+(g-.5)*.10, ev=.018; vec3 ivory=vec3(.800,.780,.690), grey=vec3(.530,.545,.610), deep=vec3(.225,.260,.395), night=vec3(.085,.110,.235);
  c=mix(night,deep,smoothstep(-ev,ev,val-.10)); c=mix(c,grey,smoothstep(-ev,ev,val-.36)); c=mix(c,ivory,smoothstep(-ev,ev,val-.63)); c=mix(c,vec3(.925,.905,.825),smoothstep(-ev,ev,val-1.10+(g-.5)*.2));
  // the engraver's lines: round the body, thick in the shadow, run out toward the light
  float lines=0.; for(int j=0;j<2;j++){ float S=1.75, co=(vH+3.6*z+float(j)*.5*S+(vn(vec2(vH*.2,x*2.))-.5)*.5)/S, i=floor(co), r=h2(i,float(j)), end=j==0?mix(-.62,.05,r):mix(.05,.55,r), p=smoothstep(end,1.05,x); float w=.40*p*S/gh; lines=max(lines,band(min(w,S/gh*.36)-abs(fract(co)-.5)*S/gh)*step(.03,p)); }
  float li2=0.; { float S=.9, co=(vH+3.6*z)/S, i=floor(co), r=h2(i,7.), p=smoothstep(-.70-.12*r,-.95,x)*step(.35,r); li2=band(.16*p*S/gh-abs(fract(co)-.5)*S/gh)*step(.03,p); }
  c=mix(c,vec3(.085,.105,.225),lines*.84); c=mix(c,grey,li2*.7);
  // craters
  // they are hollows: the wall on the side of the light lies in its own shade, the one across from it catches some; no line goes round
  for(int i=0;i<5;i++){ vec3 k=uCr[i]; vec2 q=vec2(vH-k.x,(th-k.y)*max(W,2.)*1.35); q+=(vec2(vn(q*.7+k.xy*9.),vn(q*.7+k.yx*7.))-.5)*.5; float R=length(q), r2=length(q-vec2(-.10,.34)*k.z), r3=length(q+vec2(-.08,.20)*k.z), gq=max(length(vec2(dFdx(R),dFdy(R))),1e-4); if(R<k.z*1.4){ float in1=band((k.z-R)/gq); c=mix(c,mix(c,grey,.45),in1*.6); c=mix(c,mix(c,vec3(.93,.91,.83),.55),in1*band((r3-k.z*.98)/gq)*smoothstep(.75,.2,x)); c=mix(c,mix(deep,grey,.22),in1*band((r2-k.z*.93)/gq)*.88); } }
  // a fine double contour: limb, then a thin second line inside it; the hollow side has one heavier dark line
  float tip=smoothstep(0.,3.,vW), rim=band(u*1.5*tip+.35-px), two=band(u*.55-abs(px-u*5.2))*smoothstep(2.5,5.,vW), hol=band(u*mix(.6,2.1,tip)-px); c=sg<0.?mix(mix(c,vec3(.25,.28,.42),two*.85),vec3(1.,.99,.94),rim):mix(c,mix(vec3(.42,.46,.60),vec3(.07,.08,.19),tip),hol);
  // it is engraved line by line, and taken away the same way
  float line=max(max(lines,two),max(rim*step(sg,0.),hol*step(0.,sg))), st=vn(vec2((vH+3.6*z)*1.15,x*.9+5.)); float come=smoothstep(-.04,.04,uIn.x*1.52-.05-st*.55-vU*.28-(1.-line)*.45-(x*.5+.5)*.15), go=smoothstep(-.04,.04,uIn.y*1.50-st*.55-(1.-vU)*.35-line*.45-.03); a=in0*come*(1.-go); }
 a*=smoothstep(0.,1.,uK); if(a<.003) discard; c=lamps(c,.8); o=vec4(c*a,a); }`;
// the night side of it, just seen: what makes a crescent a moon
const DISC_VS = `#version 300 es
precision highp float; uniform mat4 uVP; uniform vec3 uAt; uniform vec2 uTurn; out vec2 vP; void main(){ vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; vP=q*55.; gl_Position=uVP*vec4(uAt+vec3(vP.x*uTurn.x,vP.y,-vP.x*uTurn.y),1.); }`;
const DISC_FS = (C) => `${C} in vec2 vP; uniform vec4 uIn; out vec4 o; void main(){ u=uRes.y*.001; float R=length(vP), g=max(fwidth(R),1e-5), r=R/53., th=atan(vP.y,vP.x), z=sqrt(max(0.,1.-r*r)); vec2 e=vec2(cos(.70),sin(.70)); float al=dot(vP,e)/53., ac=dot(vP,vec2(-e.y,e.x))/53.;
 float edge=band(.60*u-abs(R-52.6)/g), k=smoothstep(.35,.95,uIn.x)*(1.-smoothstep(0.,.8,uIn.y)); vec3 c=vec3(.30,.37,.56); float a=edge*.34*smoothstep(-.42,-.05,al)*k*uK; if(a<.003) discard; o=vec4(lamps(c,1.)*a,a); }`;

// --- the name
const X0 = -112, X1 = 111, Y0 = 28, Y1 = 128, TEXEL = 15, FONT = 520 / 7.7935, PEN = [-111.560, 63.924], INSET = 0.39; // where the site's own lettering has its pen: fitted to its lamps
const SWAY = `vec3 sway(vec2 p){ float a1=uT*.5235988,a2=uT*.3926991,s=sin(p.x*.026-a1+p.y*.01),c=sin(p.x*.017+a2+1.3); return vec3(p.x+.4*c,p.y+1.1*c+.4*s,-300.+3.*s); }
float gone(float x){ float d=(uWipe.y-x)/(.20*uWipe.z)+2.5*smoothstep(.86,1.,uWipe.x); return d<=0.?0.:1.-(1.-min(d,1.))*(1.-smoothstep(.62,1.,uWipe.x)); }`;
const NAME_VS = `#version 300 es
precision highp float; layout(location=0) in vec2 aP; uniform mat4 uVP; uniform float uT; uniform vec3 uWipe; out vec2 vP; ${SWAY} void main(){ vP=aP; gl_Position=uVP*vec4(sway(aP),1.); }`;
const NAME_FS = (C) => `${C} in vec2 vP; uniform sampler2D uSd,uOrder; uniform float uT,uFront; uniform vec3 uWipe; out vec4 o; ${SWAY}
float sd(vec2 p){ return texture(uSd,(p-vec2(${X0}.,${Y0}.))/vec2(${X1 - X0}.,${Y1 - Y0}.)).r; }
void main(){ u=uRes.y*.001; float mpp=max(length(dFdx(vP)),1e-5); vec2 p=vP+(vec2(vn(vP*.35+uSeed*17.),vn(vP*.35+40.+uSeed*13.))-.5)*.13; float D=sd(p); if(D<-.9) discard;
 vec2 g=vec2(sd(p+vec2(.16,0.))-sd(p-vec2(.16,0.)),sd(p+vec2(0.,.16))-sd(p-vec2(0.,.16))); g/=max(length(g),1e-4); float T=texture(uOrder,(p-vec2(${X0}.,${Y0}.))/vec2(${X1 - X0}.,${Y1 - Y0}.)).r;
 vec2 dir=vec2(.47,.883); float al=dot(p,dir), ac=dot(p,vec2(-dir.y,dir.x)), hair=vn(vec2(ac*2.1,al*.09)), hair2=vn(vec2(ac*4.4+9.,al*.06)); // the brush's own hairs, along the slant of the hand
 // the pen: thin where it is just arriving, full a moment later
 float w=clamp((uFront*1.16-T-.03*hair)/.13,0.,1.), t=gone(gl_FragCoord.x+(hair-.5)*60.*u+(vn(vP*.22)-.5)*70.*u); float cut=(1.-w)*(.25+.75*hair)*1.2+step(w,0.)*9., eat=t>0.?(t*1.15+(hair-.62)*.9*smoothstep(0.,.25,t))*1.9:0.; if(t>=1.) discard;
 float E=D-max(max(cut,eat),0.), px=E/mpp, a=band(px); if(a<.003) discard;
 vec3 bone=vec3(.900,.835,.705), cream=vec3(.985,.945,.850), dusk=vec3(.545,.440,.455), dark=vec3(.225,.165,.255); float sl=dot(-g,vec2(.55,-.835)); // 1 on the edge that turns from the light
 float dry=smoothstep(.80,.85,hair2), wet=.6*smoothstep(.50,.62,hair); vec3 c=mix(bone,cream,wet); c=mix(c,vec3(.720,.625,.560),dry*.75*smoothstep(.45,.75,D));
 float full=smoothstep(.30,.62,D+.25*step(.45,D)); float in1=band((mix(.12,.74,smoothstep(-.1,.9,sl))*smoothstep(-.1,.35,sl)*(.8+.5*hair)-D)/mpp), in2=band((mix(.0,.32,smoothstep(.0,.9,sl))*step(.05,sl)-D)/mpp); c=mix(c,dusk,in1); c=mix(c,dark,in2);
 a*=smoothstep(-.03,.03,uK*1.1-.05-T*.9*step(uK,.999)); c=lamps(c,.7); o=vec4(c*a,a); }`;
const FLECK_VS = `#version 300 es
precision highp float; layout(location=0) in vec4 aH; uniform mat4 uVP; uniform float uT; uniform vec3 uWipe; out vec2 vQ; flat out vec2 vR; ${SWAY}
vec3 way(float t){ float a=aH.z*6.283, e=1.-(1.-t)*(1.-t); vec2 v=vec2(9.+30.*aH.w,(aH.z-.42)*26.)*e; v.y+=(2.5+3.*aH.w)*sin(a+t*4.5)*t-7.*t*t; return sway(aH.xy)+vec3(v,4.*aH.w*t); }
void main(){ int i=gl_VertexID%6; vec2 q=vec2(i==1||i==2||i==4?1.:-1.,i==2||i==4||i==5?1.:-1.); vec4 c0=uVP*vec4(sway(aH.xy),1.); float t=gone((c0.x/c0.w*.5+.5)*uWipe.z); vR=vec2(t,aH.w); vQ=q*1.2; if(t<=.01||t>=1.){ gl_Position=vec4(9.); return; }
 vec3 p=way(t), v=normalize(way(t+.02)-p); vec2 n=vec2(-v.y,v.x); float l=mix(1.7,5.6,aH.w*aH.w)*smoothstep(0.,.10,t)*(1.-.75*t), b=mix(.30,.62,fract(aH.z*7.3))*smoothstep(1.,.35,t); p+=v*(q.x*1.2*l+q.y*q.y*0.); p.xy+=n*q.y*1.2*b; gl_Position=uVP*vec4(p,1.); }`;
const FLECK_FS = (C) => `${C} in vec2 vQ; flat in vec2 vR; out vec4 o; void main(){ float x=vQ.x, y=vQ.y+(vR.y>.5?1.:-1.)*(.55*x*x-.22), w=.42*(1.-x*x)*mix(1.,.45,smoothstep(-.2,1.,-x)), d=w-abs(y), g=max(length(vec2(dFdx(vQ.y),dFdy(vQ.y))),1e-5), a=band(d/g)*step(abs(x),1.)*uK; if(a<.003) discard; vec3 c=mix(vec3(.965,.910,.790),vec3(.640,.545,.560),step(.12,-y)); o=vec4(lamps(c,.8)*a,a); }`;

// Signed distance to the edge of the lettering, in metres, and the order in which a pen would come by.
async function lettering() {
  document.fonts.add(await new FontFace('Mea Culpa', `url(${new URL('../tools/fonts/MeaCulpa-Regular.ttf', import.meta.url)})`).load());
  const w = (X1 - X0) * TEXEL, h = (Y1 - Y0) * TEXEL, c = Object.assign(document.createElement('canvas'), { width: w, height: h }), x = c.getContext('2d', { willReadFrequently: true });
  x.font = `${FONT * TEXEL}px "Mea Culpa"`; x.fillStyle = '#fff'; x.setTransform(1, 0, 0, -1, 0, 0); x.translate(0, 0); x.setTransform(1, 0, 0, 1, 0, 0); x.fillText('Vesper\u0131ne', (PEN[0] - X0) * TEXEL, (Y1 - PEN[1]) * TEXEL); // dotless: the amber machine is the dot
  const px = x.getImageData(0, 0, w, h).data, cov = new Float32Array(w * h), A = new Float32Array(w * h), B = new Float32Array(w * h), BIG = 1e9;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const k = (h - 1 - j) * w + i, v = px[(j * w + i) * 4 + 3] / 255; cov[k] = v; A[k] = v > 0.5 ? 0 : BIG; B[k] = v > 0.5 ? BIG : 0; } // first row at the bottom, as GL has it
  const m = Math.max(w, h), v = new Int32Array(m), z = new Float64Array(m + 1), g = new Float64Array(m);
  const line = (f, o, s, l) => { let k = -1; for (let q = 0; q < l; q++) { g[q] = f[o + q * s]; if (g[q] >= BIG) continue; let t = -Infinity; while (k >= 0) { const r = v[k]; t = (g[q] + q * q - g[r] - r * r) / (2 * (q - r)); if (t > z[k]) break; k--; t = -Infinity; } v[++k] = q; z[k] = t; } if (k < 0) return; const last = k; k = 0; for (let q = 0; q < l; q++) { while (k < last && z[k + 1] < q) k++; f[o + q * s] = (q - v[k]) ** 2 + g[v[k]]; } };
  for (const f of [A, B]) { for (let i = 0; i < w; i++) line(f, i, w, h); for (let j = 0; j < h; j++) line(f, j * w, 1, w); }
  const sd = new Float32Array(w * h); for (let i = 0; i < w * h; i++) { const d = Math.sqrt(B[i]) - Math.sqrt(A[i]); sd[i] = (Math.abs(d) <= 1 ? cov[i] - 0.5 : d - Math.sign(d) * 0.5) / TEXEL; }
  // the ink runs through each piece of lettering from where the pen sets down
  const q = 3, W = w / q | 0, H = h / q | 0, on = new Uint8Array(W * H), geo = new Float32Array(W * H).fill(-1), order = new Float32Array(W * H).fill(-1); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) on[j * W + i] = sd[(j * q + 1) * w + i * q + 1] > -0.06 ? 1 : 0;
  const pieces = [], step = [[1, 5], [-1, 5], [W, 5], [-W, 5], [W + 1, 7], [W - 1, 7], [1 - W, 7], [-W - 1, 7]];
  const flood = (from, only) => { const best = new Int32Array(W * H).fill(1 << 30), at = [[from]], cells = []; best[from] = 0; for (let d = 0; d < at.length; d++) for (const k of at[d] || []) { if (best[k] !== d) continue; cells.push(k); for (const [o, e] of step) { const n = k + o; if (n < 0 || n >= W * H || !on[n]) continue; if (d + e < best[n]) { best[n] = d + e; (at[d + e] ||= []).push(n); } } } cells.forEach((k) => { geo[k] = best[k]; }); return { cells, far: best[cells[cells.length - 1]] }; };
  for (let i = 0; i < W; i++) for (let j = 0; j < H; j++) { const k = j * W + i; if (!on[k] || geo[k] >= 0) continue; let f = flood(k); if (!pieces.length) { // the capital begins at the end of its great swash, below on the left
    let s = k, d = 1e9; for (const c of f.cells) { const e = Math.hypot((c % W) * q / TEXEL + X0 + 76, (c / W | 0) * q / TEXEL + Y0 - 48); if (e < d) { d = e; s = c; } } f = flood(s); } if (f.cells.length < 40) continue; let a = W, b = 0; for (const c of f.cells) { a = Math.min(a, c % W); b = Math.max(b, c % W); } pieces.push({ ...f, a, b }); }
  const l = Math.min(...pieces.slice(1).map((p) => p.a)), r = Math.max(...pieces.map((p) => p.b)); pieces.forEach((p, i) => { const s = i ? 0.34 + 0.66 * (p.a - l) / (r - l) : 0, e = i ? 0.34 + 0.66 * (p.b - l) / (r - l) : 0.66; for (const k of p.cells) order[k] = s + (e - s) * geo[k] / p.far; });
  for (let n = 0; n < 7; n++) { const was = order.slice(); for (let k = W + 1; k < W * H - W - 1; k++) if (was[k] < 0) { let s = 0, m = 0; for (const [o] of step) if (was[k + o] >= 0) { s += was[k + o]; m++; } if (m) order[k] = s / m; } }
  for (let k = 0; k < W * H; k++) if (order[k] < 0) order[k] = 2;
  return { sd, w, h, order, W, H, pieces: pieces.length };
}

export async function create(gl, { w, h, site, noise }) {
  const n = 4096, nw = wordCount(n), D = unpack(await (await fetch('/site/data/show-4096.bin')).arrayBuffer(), n), hero = 265;
  const { createOpening, peek } = await expose('opening.js', [
    ['  const spot = { x: 0', '  __peek.moon = { tube, N, X, Y, W, D, Q, th, U, C, S, mX, mY, mAt, on, at: () => ({ cx, cy, cz, cY, sY, twist, run }) };\n  const spot = { x: 0'],
    ['  const col = new Float64Array(3);', '  __peek.flower = { TIERS, size }; const col = new Float64Array(3);']]);
  createOpening({ n, nw, rest: D.rest, tint: new Float32Array(n * 3), hero, loose: () => new Float32Array(n * 3) }).make(); const M = peek.moon, { TIERS, size } = peek.flower; if (size !== 47) throw new Error('opening: the flower has another size');
  const C = COMMON(noise), L = await lettering(), [pp, pm, pd, pn, pf] = await Promise.all([program(gl, PETAL_VS, PETAL_FS(C), 'petals'), program(gl, MOON_VS, MOON_FS(C), 'moon'), program(gl, DISC_VS, DISC_FS(C), 'night side'), program(gl, NAME_VS, NAME_FS(C), 'name'), program(gl, FLECK_VS, FLECK_FS(C), 'flecks')]), pl = await program(gl, FULL_VS, LAY_FS, 'lay');
  // how well the lettering lies on the lamps
  const sdAt = (x, y) => { const X = (x - X0) * TEXEL - 0.5, Y = (y - Y0) * TEXEL - 0.5, i = X | 0, j = Y | 0, u = X - i, v = Y - j, k = j * L.w + i; return (L.sd[k] * (1 - u) + L.sd[k + 1] * u) * (1 - v) + (L.sd[k + L.w] * (1 - u) + L.sd[k + L.w + 1] * u) * v; };
  let off = 0, m = 0, inside = 0, all = 0; for (let i = 0; i < nw; i++) { if (i === hero) continue; const k = (EYE[2] + 300) / (EYE[2] - D.rest[i * 3 + 2]), d = sdAt(D.rest[i * 3] * k, EYE[1] + (D.rest[i * 3 + 1] - EYE[1]) * k); all++; if (d > 0) inside++; if (D.kind[i] === 0) { off += Math.abs(d - INSET); m++; } }
  const fit = { outline: off / m, inside: inside / all, pieces: L.pieces }; console.info(`opening: ${m} outline lamps lie ${(fit.outline * 100).toFixed(1)} cm off their line, ${INSET} m inside the edge; ${(fit.inside * 100).toFixed(1)} % of the lamps are on ink`);

  const buf = (data, how = gl.STATIC_DRAW) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, how); return b; }, attr = (loc, size, stride, at, div = 0) => { gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, stride * 4, at * 4); gl.vertexAttribDivisor(loc, div); };
  const texture = (f, W, H) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.R16F, W, H); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, W, H, gl.RED, gl.FLOAT, f); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; };
  // petals, farthest first; then a closed heart of small ones, which carry no lamps
  const hash = (i) => { const s = Math.sin(i * 12.9898 + 4.1) * 43758.5453; return s - Math.floor(s); }, petals = []; let p = 0;
  TIERS.forEach(([deg, m, long], tier) => { for (let k = 0; k < m; k++, p++) { const b = (TAU * (k + 0.5 * (tier & 1) + 0.3 * tier)) / m, a = (deg + 5 * (hash(p) - 0.5)) * RAD; petals.push([Math.sin(a) * Math.cos(b), Math.sin(a) * Math.sin(b), Math.cos(a), long, -Math.sin(b), Math.cos(b), 0.2 * hash(p + 40) + (tier === 3 ? 0 : 0.04), tier, 0, 0.2, tier === 3 ? 1.35 : tier === 1 ? 1.32 : 1.24, p, [1, 2, 0, 3][tier] + hash(p + 7) * 0.5]); } });
  [[10.5, 11, 5.5], [8.2, 9, 7], [6, 8, 8.5], [4, 6, 9.5], [2.3, 5, 10]].forEach(([len, m, z], ring) => { for (let k = 0; k < m; k++, p++) { const b = (TAU * (k + 0.5 * (ring & 1) + 0.21 * ring)) / m, a = 80 * RAD, long = (len / 47) * (0.94 + 0.12 * hash(p)); petals.push([Math.sin(a) * Math.cos(b), Math.sin(a) * Math.sin(b), Math.cos(a), long, -Math.sin(b), Math.cos(b), 0, 4, z, 0.02, 1.75, p, 9 + ring + hash(p + 7) * 0.5]); } });
  petals.sort((a, b) => a[12] - b[12]); const SEG = 40, ACROSS = 8, pv = []; for (let i = 0; i < SEG; i++) for (let j = 0; j < ACROSS; j++) for (const [a, b] of [[0, 0], [1, 0], [0, 1], [0, 1], [1, 0], [1, 1]]) pv.push((i + a) / SEG, ((j + b) / ACROSS) * 2 - 1);
  const vp = gl.createVertexArray(); gl.bindVertexArray(vp); buf(new Float32Array(pv)); attr(0, 2, 2, 0); buf(new Float32Array(petals.flatMap((q) => q.slice(0, 12)))); attr(1, 4, 12, 0, 1); attr(2, 4, 12, 4, 1); attr(3, 4, 12, 8, 1);
  // the moon's strip, made anew for each picture
  const FINE = 5, K = M.N * FINE + 1, strip = new Float32Array(K * 14), vm = gl.createVertexArray(); gl.bindVertexArray(vm); const bm = buf(strip, gl.DYNAMIC_DRAW); attr(0, 3, 7, 0); attr(1, 4, 7, 3);
  let arc = 0; { M.tube(6.8 * 4); for (let k = 0; k < M.N; k++) arc += Math.hypot(M.X[k + 1] - M.X[k], M.Y[k + 1] - M.Y[k]); } const craters = new Float32Array([[0.31, -0.46, 1.7], [0.395, -0.20, 2.7], [0.49, -0.56, 1.4], [0.565, -0.27, 3.7], [0.70, -0.42, 2.1]].flatMap(([u, t, r]) => [u * arc, t, r]));
  const spline = (A, k, t) => { const N = M.N, a = A[k], b = A[k + 1], p = k ? A[k - 1] : 2 * a - b, q = k + 2 <= N ? A[k + 2] : 2 * b - a; return 0.5 * (2 * a + (b - p) * t + (2 * p - 5 * a + 4 * b - q) * t * t + (3 * a - p - 3 * b + q) * t * t * t); };
  function tube(s) {
    M.tube(s * 4); const { cx, cy, cz, cY, sY, twist } = M.at(), e = site.f.eye; let H = 0, lx = 0, ly = 0;
    for (let i = 0; i < K; i++) {
      const g = Math.min(M.N - 1, (i / FINE) | 0), t = i / FINE - g, f = i / FINE, x = spline(M.X, g, t), y = spline(M.Y, g, t), wd = Math.max(0, spline(M.W, g, t)), dp = Math.max(0.01, spline(M.D, g, t)), q = M.Q[g];
      const j = Math.max(0, i - 1), g0 = Math.min(M.N - 1, ((i < K - 1 ? i + 1 : i) / FINE) | 0), t0 = (i < K - 1 ? i + 1 : i) / FINE - g0, g1 = (j / FINE) | 0, t1 = j / FINE - g1; let dx = spline(M.X, g0, t0) - spline(M.X, g1, t1), dy = spline(M.Y, g0, t0) - spline(M.Y, g1, t1); const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l; if (i) H += Math.hypot(x - lx, y - ly); lx = x; ly = y;
      const r = q * 1.05 * Math.sin((TAU * f * 1.5) / M.N - twist * 0.9), cr = Math.cos(r), sr = Math.sin(r), w1 = wd + 0.02, px = cx + x * cY, py = cy + y, pz = cz - x * sY; let vx = e[0] - px, vy = e[1] - py, vz = e[2] - pz; const vl = Math.hypot(vx, vy, vz); vx /= vl; vy /= vl; vz /= vl;
      // the ring's two half axes, and the pair of points on it that make its outline from here
      const ax = -dy * cr * cY + sr * sY, ay = dx * cr, az = dy * cr * sY + sr * cY, bx = dy * sr * cY + cr * sY, by = -dx * sr, bz = -dy * sr * sY + cr * cY, av = ax * vx + ay * vy + az * vz, bv = bx * vx + by * vy + bz * vz, ph = Math.atan2(-av * dp, bv * w1), cp = Math.cos(ph) * w1, sp = Math.sin(ph) * dp; let sx = ax * cp + bx * sp, sy = ay * cp + by * sp, sz = az * cp + bz * sp; const S = Math.hypot(sx, sy, sz) || 1; sx /= S; sy /= S; sz /= S;
      const W = S + 0.45 * Math.min(1, S / 1.2) - 0.02, m = W + 1.2; for (const sg of [-1, 1]) { const o = (i * 2 + (sg > 0 ? 1 : 0)) * 7; strip[o] = px + sx * m * sg; strip[o + 1] = py + sy * m * sg; strip[o + 2] = pz + sz * m * sg; strip[o + 3] = m * sg; strip[o + 4] = W; strip[o + 5] = H; strip[o + 6] = f / M.N; }
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, bm); gl.bufferSubData(gl.ARRAY_BUFFER, 0, strip); return { cx, cy, cz, cY, sY };
  }
  // the name's sheet, and points on its ink for the flecks
  const GX = 90, GY = 24, nv = []; for (let i = 0; i < GX; i++) for (let j = 0; j < GY; j++) for (const [a, b] of [[0, 0], [1, 0], [0, 1], [0, 1], [1, 0], [1, 1]]) nv.push(X0 + ((X1 - X0) * (i + a)) / GX, Y0 + ((Y1 - Y0) * (j + b)) / GY);
  const vn = gl.createVertexArray(); gl.bindVertexArray(vn); buf(new Float32Array(nv)); attr(0, 2, 2, 0); const tSd = texture(L.sd, L.w, L.h), tOrder = texture(L.order, L.W, L.H);
  const FLECKS = 340, fv = []; for (let i = 0, k = 0; k < FLECKS && i < 4e5; i++) { const x = X0 + (X1 - X0 - 1) * hash(i * 3 + 1), y = Y0 + (Y1 - Y0 - 1) * hash(i * 3 + 2); if (sdAt(x, y) > 0.1) { for (let q = 0; q < 6; q++) fv.push(x, y, hash(k + 0.5), hash(k * 5 + 0.3)); k++; } } const fleckCount = fv.length / 4, vf = gl.createVertexArray(); gl.bindVertexArray(vf); buf(new Float32Array(fv)); attr(0, 4, 4, 0);
  gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, null); const empty = gl.createVertexArray();
  const sheet = target(gl, w, h, { format: gl.RGBA8, filter: gl.NEAREST }), cover = target(gl, w, h, { format: gl.R8, filter: gl.NEAREST }), both = gl.createFramebuffer(), NONE = new Float32Array(4); gl.bindFramebuffer(gl.FRAMEBUFFER, both); [sheet, cover].forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t.tex, 0)); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]); gl.bindFramebuffer(gl.FRAMEBUFFER, null);

  const tex = (k, t, l) => { gl.activeTexture(gl.TEXTURE0 + k); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(l, k); };
  const use = (P, o) => { gl.useProgram(P.p); const U = P.u; tex(0, site.tex, U.uSite); tex(1, o.raw, U.uRaw); gl.uniform2f(U.uRes, w, h); gl.uniform1f(U.uSeed, (o.seed || 0) % 64); gl.uniform1f(U.uK, o.k ?? 1); gl.uniformMatrix4fv(U.uVP, false, site.f.viewProj); return U; };
  const screenX = (x) => { const V = site.f.viewProj, y = 80, z = -300; return ((V[0] * x + V[4] * y + V[8] * z + V[12]) / (V[3] * x + V[7] * y + V[11] * z + V[15]) * 0.5 + 0.5) * w; };

  // age: seconds since first light. wipe 0..1, wipeX: the visitor's stroke through the name and where the pointer is, in pixels of the picture.
  function draw(o) {
    const s = o.age ?? site.now.age / 4, wipe = clamp(o.wipe || 0), k = o.k ?? 1; if (k <= 0) return;
    const flower = s > OPEN && s < LEAVE[1], body = [even(s, MOON[0], MOON[1]), even(s, MOON[2], MOON[3])], moon = s > MOON[0] && s < MOON[3], name = s > WRITE[0] && wipe < 1; if (!(flower || moon || name)) return;
    gl.bindFramebuffer(gl.FRAMEBUFFER, o.to ?? null); gl.viewport(0, 0, w, h); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    if (flower) {
      const t = s - OPEN, bloom = clamp(t / 1.9), out = 0.78 + 0.22 * (1 - (1 - bloom) ** 3), front = 1.4 * (1 - Math.pow(1 - clamp((t - 0.05) / 1.5), 1.7)) + 0.35 * smooth((t - 0.9) / 0.6), hang = Math.max(0, t - 0.5), U = use(pp, o);
      gl.uniform4f(U.uBloom, front, out, smooth(hang / 2.2), hang); gl.uniform3f(U.uAt, BURST[0], BURST[1], BURST[2] - 9 * smooth(t / 3)); gl.uniform1f(U.uLeave, even(s, LEAVE[0], LEAVE[1])); gl.bindFramebuffer(gl.FRAMEBUFFER, both); gl.clearBufferfv(gl.COLOR, 0, NONE); gl.clearBufferfv(gl.COLOR, 1, NONE); gl.bindVertexArray(vp); gl.drawArraysInstanced(gl.TRIANGLES, 0, pv.length / 2, petals.length);
      gl.bindFramebuffer(gl.FRAMEBUFFER, o.to ?? null); gl.useProgram(pl.p); tex(0, sheet.tex, pl.u.uA); tex(1, cover.tex, pl.u.uB); gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    if (moon) {
      const c = tube(s); { const U = use(pd, o); gl.uniform3f(U.uAt, c.cx - M.mX * c.cY, c.cy - M.mY, c.cz + M.mX * c.sY); gl.uniform2f(U.uTurn, c.cY, c.sY); gl.uniform4f(U.uIn, body[0], rise(s, 6.95, 7.45), 0, 0); gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
      const U = use(pm, o); gl.uniform4f(U.uIn, body[0], body[1], 0, 0); gl.uniform3fv(U.uCr, craters); gl.bindVertexArray(vm); gl.drawArrays(gl.TRIANGLE_STRIP, 0, K * 2);
    }
    if (name) {
      const x = o.wipeX ?? screenX(X0) + (screenX(X1) + 40 - screenX(X0)) * clamp(wipe / 0.7), wp = [wipe, wipe > 0 ? x : -1e5, w]; const U = use(pn, o); gl.uniform1f(U.uT, site.now.idle); gl.uniform3f(U.uWipe, ...wp); gl.uniform1f(U.uFront, clamp((s - WRITE[0]) / (WRITE[1] - WRITE[0]))); tex(2, tSd, U.uSd); tex(3, tOrder, U.uOrder); gl.bindVertexArray(vn); gl.drawArrays(gl.TRIANGLES, 0, nv.length / 2);
      if (wipe > 0) { const F = use(pf, o); gl.uniform1f(F.uT, site.now.idle); gl.uniform3f(F.uWipe, ...wp); gl.bindVertexArray(vf); gl.drawArrays(gl.TRIANGLES, 0, fleckCount); }
    }
    gl.disable(gl.BLEND); gl.bindVertexArray(null); gl.activeTexture(gl.TEXTURE0);
  }
  return Object.assign(draw, { fit });
}

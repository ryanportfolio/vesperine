// The night the swarm flies in: dusk sky, the dark city on the far shore, the water, the low mist.
//
//   const night = await create(gl, { scale: 0.5 })
//   night.reflect(frame, (f) => drawLights(f))   before the main picture; f is a mirrored frame
//   night.draw(frame)                            into the bound HDR target: city, sky, thin lines, lights, water
//   night.gust / night.wind / night.glow / night.mist are plain values, read every frame
//
// Published techniques followed (own code): mirrored-camera planar reflection; slope mean and variance filtering
// (Olano and Baker, LEAN mapping, 2010); mean Fresnel of a rough sea (Bruneton, Neyret, Holzschuch, 2010);
// closed-form airlight of a point source (Sun et al., 2005).
import { program, parallel, target, m4, v3, rng, FULL_VS } from './gl.js';
import { AIR, hour } from './air.js';
import { buildCity } from './city.js';

const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;`;

// Air with the mist bank and the swarm's own glow in it.
const NIGHT_AIR = `${AIR}
uniform vec3 uEye; uniform float uTime; uniform vec4 uMist; uniform vec4 uGlowC; uniform vec3 uGlowP; uniform sampler2D uN;
vec3 swarmGlow(vec3 d,float tmax){ // light of the whole swarm scattered by the damp air along a ray
  if(uGlowP.x+uGlowP.y+uGlowP.z<=0.) return vec3(0.);
  vec3 q=uGlowC.xyz-uEye; float b=dot(q,d),D=sqrt(max(dot(q,q)-b*b,0.)+uGlowC.w*uGlowC.w); return uGlowP*(atan((tmax-b)/D)+atan(b/D))/D; }
// optical depth of the mist lying on the water between z=-560 and the far quay. uMist: density, height, drift, -
float mistDepth(vec3 P){
  vec3 d=P-uEye; if(P.z>-560.||uMist.x<=0.) return 0.; float a=clamp((-560.-uEye.z)/min(d.z,-1.),0.,1.),b=clamp((-925.-uEye.z)/min(d.z,-1.),a,1.);
  float ya=abs(uEye.y+d.y*a),yb=abs(uEye.y+d.y*b),dy=yb-ya,H=uMist.y; float m=abs(dy)<.05?exp(-ya/H):H*(exp(-ya/H)-exp(-yb/H))/dy;
  vec2 w=(uEye+d*b).xz; float n=texture(uN,vec2(w.x/760.+uTime*.0011,w.y/330.+yb/160.)).r*.6+texture(uN,vec2(w.x/233.-uTime*.0017,w.y/97.+yb/70.)).g*.4;
  return uMist.x*length(d)*(b-a)*m*smoothstep(.22,.72,n)*2.; }
vec3 throughAir(vec3 c,vec3 P,vec3 d,float t){
  c=haze(c,t,d); float m=1.-exp(-mistDepth(P)); return mix(c,hazeColor(d)*.82+vec3(.020,.013,.0075)*smoothstep(1700.,700.,abs(P.x)),m)+swarmGlow(d,t); }
float airLeft(vec3 P,float t){ return (1.-hazeAmount(t))*exp(-mistDepth(P)); }
`;

const SKY_VS = `${HEAD}
uniform mat3 uRay; out vec3 vD; void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2)*2.-1.; vD=uRay*vec3(p,1.); gl_Position=vec4(p,1.,1.); }`;
const SKY_FS = `${HEAD}
in vec3 vD; out vec4 o; ${NIGHT_AIR}
float fib(vec2 p){ return texture(uN,p).r*.55+texture(uN,p*vec2(2.1,2.7)+.37).g*.28+texture(uN,p*vec2(4.7,6.1)+.71).b*.17; }
float bank(float az,float e,float w){ float n=texture(uN,vec2(az*.19+.09,e*.040+w*.06+.17)).r*.62+texture(uN,vec2(az*.83+.4,e*.135+w*.11)).g*.27+texture(uN,vec2(az*3.1,e*.43)).b*.11; return smoothstep(.545,.70,n); }
void main(){
  vec3 d=normalize(vD); d.y=abs(d.y); vec3 c=skyRadiance(d);
  float a=.5+.5*dot(normalize(d.xz+1e-5),normalize(DUSK_DIR.xz));
  if(a>.3&&d.y<.42){
    float h=d.y,a2=a*a;
    // high ice cloud, combed by the wind aloft: a plane seen in perspective, still catching light near the band
    if(h>.012){
      vec2 p=d.xz/(h+.045); vec2 q=vec2(dot(p,vec2(.93,.37)),dot(p,vec2(-.37,.93))); q.y+=.55*(texture(uN,q*.031).b-.5);
      float w=texture(uN,q*vec2(.011,.021)+.55).a;
      if(w>.42){
        float f=fib(vec2(q.x*.017+.13,q.y*.115));
        float ci=smoothstep(.47,.78,f)*smoothstep(.42,.66,w)*smoothstep(.012,.06,h)*smoothstep(.42,.16,h);
        if(ci>0.){ float e3=exp(-3.*h); vec3 litc=(vec3(.250,.105,.066)*e3*e3*e3*a2*a2+vec3(.010,.016,.030))*(1.-.93*uHour); c=mix(c,c*.84+litc,ci*.72); }
      }
    }
    // low cloud in front of the band, already in shadow, its underside still warm
    float e=h*57.3; if(e>1.3&&e<8.6){
      float az=atan(d.x,-d.z);
      float env=smoothstep(1.3,2.6,e)*smoothstep(8.6,4.2,e)*smoothstep(-1.35,-.75,az)*smoothstep(.75,.1,az);
      if(env>0.){
        float bw=texture(uN,vec2(az*.23,.61)).b-.5;
        float k=bank(az,e,bw);
        if(k>0.){
          c=mix(c,vec3(.030,.034,.052)*(1.-.85*uHour)+c*.36,k*env*.80);
          if(uHour<.999){ float under=bank(az,e-.32,bw); c+=vec3(.150,.056,.022)*(1.-uHour)*a2*a*env*k*(1.-under)*exp(-7.*h); }
        }
      }
    }
  }
  o=vec4(c+swarmGlow(d,2600.),1.);
}`;
const STAR_VS = `${HEAD}
layout(location=0) in vec4 aS; uniform mat4 uVP; uniform float uPx,uHour; out float vB; void main(){ vec4 c=uVP*vec4(aS.xyz,0.); gl_Position=c.w>0.?vec4(c.xy,c.w*.9999999,c.w):vec4(2.,2.,2.,1.); gl_PointSize=5.*uPx; int i=gl_VertexID; float at=i<74?-.3:.25+.6*float(i-74)/420.; vB=aS.w*(1.+.8*uHour)*smoothstep(at,at+.25,uHour); if(vB<.004) gl_Position=vec4(2.,2.,2.,1.); }`;
const STAR_FS = `${HEAD}
in float vB; out vec4 o; void main(){ vec2 p=(gl_PointCoord-.5)*5.; o=vec4(vec3(.86,.93,1.)*vB*exp(-dot(p,p)*1.15),0.); }`;

const CITY_VS = `${HEAD}
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec2 aU; layout(location=3) in vec4 aM; layout(location=4) in vec4 aK;
uniform mat4 uVP; out vec3 vP; out vec2 vU; flat out vec4 vK; flat out vec3 vM; out float vL; out vec3 vN;
void main(){ vP=aP; vN=aN; vU=aU; vM=vec3(aM.x/255.,aM.y,aM.z/255.); vL=aM.w/255.; vK=aK; gl_Position=uVP*vec4(aP,1.); }`;
const CITY_FS = `${HEAD}
in vec3 vP; in vec2 vU; flat in vec4 vK; flat in vec3 vM; in float vL; in vec3 vN; uniform float uMirror; out vec4 o; ${NIGHT_AIR}
// share of a pixel (footprint w) covered by a pulse of duty k: never flickers, fades to its mean with distance
float pulse(float x,float k,float w){ w=max(w,1e-3); float a=x-w*.5,b=x+w*.5; return clamp((floor(b)*k+min(fract(b),k)-floor(a)*k-min(fract(a),k))/w,0.,1.); }
void main(){
  if(uMirror>.5&&vP.y<0.) discard;
  vec3 e=vP-uEye; float t=length(e); vec3 v=e/t,n=normalize(vN); if(dot(n,v)>0.&&vM.y<3.5) n=-n;
  // dusk on the faces: blue from everywhere, a last warmth on what looks at the band
  vec3 tone=mix(vec3(.78,.94,1.18),vec3(1.2,.96,.76),vK.y); float w=dot(n,normalize(vec3(-.75,.12,-.66)));
  vec3 amb=vec3(.0085,.0145,.0300)*(.62+.38*n.y)*(1.-.45*uHour)+(w>0.?vec3(.105,.062,.044)*(1.-.96*uHour)*pow(w,1.6):vec3(0.))+vec3(.007,.011,.019)*max(dot(n,vec3(-.9,.2,.3)),0.);
  vec3 c=tone*vK.x*amb*1.9; int st=int(vM.y+.5);
  float dirt=texture(uN,vU*vec2(.013,.0061)+vM.x*7.).r; c*=.72+.56*dirt;
  if(st>0&&st<4&&uMirror<.5){
    vec2 cell=vec2(1.+vK.w*7.,2.5+vK.z*2.5),u=vU/cell,f=fwidth(u); float glass;
    if(st==1) glass=pulse(u.x+.25,.5,f.x)*pulse(u.y+.72,.48,f.y); else if(st==2) glass=pulse(u.x+.06,.90,f.x)*pulse(u.y+.88,.80,f.y); else glass=pulse(u.y+.70,.52,f.y)*(.82+.18*pulse(u.x+.1,.86,f.x));
    if(glass>.001){ vec3 r=reflect(v,n); r.y=abs(r.y); float f1=1.-abs(dot(v,n)),f2=f1*f1,F=.045+.72*f2*f2*f1; vec3 pane=skyRadiance(r)*F*(.75+.5*fract(sin(dot(floor(u),vec2(12.99,78.2))+vM.x*91.)*4375.5)*step(max(f.x,f.y),.5)); c=mix(c,pane+vec3(.0006,.0008,.0012),glass); }
  }
  if(st==4){ // ground and hills
    if(n.y>.5) c*=.5; else c*=.55+.45*smoothstep(0.,60.,vU.y); }
  // the light of the streets climbing the lower floors, uneven
  if(st<4&&vM.z>.001){ float g=vM.z*exp(-max(vU.y,0.)/11.)*(.25+1.5*texture(uN,vec2(vP.x*.0071+vP.z*.0113,.41)).g*dirt); c+=vK.x*tone*vec3(.115,.064,.026)*g; }
  c+=vec3(1.,.60,.27)*vL*vK.x*1.15;
  vec3 sl=uGlowC.xyz-vP; float sd=dot(sl,sl); c+=vK.x*tone*uGlowP*uMist.z*(.72+.56*dirt)*max(dot(n,sl)/sqrt(sd),0.)*9e4/(sd+4e4); // the figure lights the fronts that look at it
  o=vec4(throughAir(c,vP,v,t),1.);
}`;

// Bridge cables, lattice, masts: ribbons never thinner than a pixel, coverage in alpha
const LINE_VS = `${HEAD}
layout(location=0) in vec3 aA; layout(location=1) in vec3 aB; layout(location=2) in float aR; uniform mat4 uVP; uniform vec2 uRes; uniform float uPx; uniform vec3 uEyeV; out vec3 vP; out float vX; flat out vec2 vW;
void main(){ float k=float(gl_VertexID&1),s=float(gl_VertexID>>1)*2.-1.; vec4 a=uVP*vec4(aA,1.),b=uVP*vec4(aB,1.); if(a.w<1.||b.w<1.){ gl_Position=vec4(2.,2.,2.,1.); return; }
  vec2 d=(b.xy/b.w-a.xy/a.w)*uRes; d/=max(length(d),1e-4); vec4 c=mix(a,b,k); vP=mix(aA,aB,k); float px=aR*uPx/c.w, h=max(px,.5); vW=vec2(aR*uPx/(.5*(a.w+b.w)),0.); vX=s*(h+.75);
  gl_Position=c+vec4(vec2(-d.y,d.x)*s*(h+.75)/uRes*2.*c.w,0.,0.); }`;
const LINE_FS = `${HEAD}
in vec3 vP; in float vX; flat in vec2 vW; out vec4 o; ${NIGHT_AIR}
void main(){ float x=abs(vX),h=vW.x; float a=clamp((min(x+.5,h)-max(x-.5,-h)),0.,1.); if(a<=.002) discard; vec3 e=vP-uEye; float t=length(e); o=vec4(throughAir(vec3(.0028,.0040,.0068),vP,e/t,t),a); }`;

// Windows (rectangles on a wall), lamps and beacons (round, facing the camera): exact pixel coverage, energy kept when tiny
const LAMP_VS = `${HEAD}
layout(location=0) in vec3 aP; layout(location=1) in vec3 aS; layout(location=2) in vec4 aC; uniform mat4 uVP; uniform vec2 uRes; uniform float uPx,uGain,uLamp; out vec2 vQ; flat out vec3 vC; flat out vec3 vH; ${NIGHT_AIR}
void main(){
  vec3 P=aP; float bl=1.,k=aC.w; if(k>0.) bl=.06+smoothstep(.0,.16,fract(uTime*.36+k))*smoothstep(.62,.40,fract(uTime*.36+k)); else if(k<-20.) bl=smoothstep(.0,.04,fract(uTime*.22+k))*smoothstep(.16,.10,fract(uTime*.22+k)); else if(k<0.||k>1.){}
  if(k>1.||(k<0.&&k>-20.)){ bl=1.; P.x=mod(P.x+k*uTime+700.,1400.)-700.; }
  vec3 e=uEye-P; float t=length(e); e/=t; vec2 q=vec2(gl_VertexID&1,(gl_VertexID>>1)&1)*2.-1.; float ppm=uPx/t; vec4 c;
  if(aS.z>50.){ float px=aS.x*ppm,core=max(px,.72); vH=vec3(core,0.,0.); vQ=q*core*5.; c=uVP*vec4(P+e*(2.+t*t*4e-6),1.); c.xy+=q*core*5./uRes*2.*c.w; bl*=uLamp*min(1.,px*px/(core*core)); }
  else { vec3 N=vec3(sin(aS.z),0.,cos(aS.z)),X=vec3(N.z,0.,-N.x); float f=dot(N,e); vec2 h=aS.xy*.5*ppm; h.x*=max(length(cross(X,e)),.02); if(f<.03){ gl_Position=vec4(2.,2.,2.,1.); return; }
    vH=vec3(h,1.); vec2 g=h+1.; vQ=q*g; c=uVP*vec4(P+X*q.x*g.x/(ppm*max(length(cross(X,e)),.02))+vec3(0.,q.y*g.y/ppm,0.)+e*(1.+t*t*4e-6),1.); bl*=smoothstep(.03,.2,f); }
  if(uLamp>1.&&aC.g<aC.r*.1) bl*=.22; vC=aC.rgb*bl*uGain*airLeft(P,t); gl_Position=c; }`;
const LAMP_FS = `${HEAD}
in vec2 vQ; flat in vec3 vC; flat in vec3 vH; out vec4 o;
void main(){ float k; if(vH.z>.5){ vec2 a=abs(vQ); vec2 s=clamp(min(a+.6,vH.xy)-max(a-.6,-vH.xy),0.,1.2)/1.2; k=s.x*s.y; } else { float r=length(vQ)/vH.x; k=exp(-r*r*1.2)+.012*exp(-r*.9)*smoothstep(5.,2.,r); } o=vec4(vC*k,0.); }`;

// Two tileable patches of water, each the sum of a few dozen real waves (right speed for their length), written every frame:
// mean slopes in xy, squared slopes in zw. The mip chain then carries how rough each patch is at any distance.
// uW[i] = (kx*2pi, kz*2pi, phase, slope / |k*2pi|), precomputed on CPU so the pixel loop skips normalize().
const WAVE_FS = (n) => `${HEAD}
in vec2 vUv; uniform vec4 uW[${n}]; out vec4 o; void main(){ vec2 s=vec2(0.); for(int i=0;i<${n};i++){ vec4 w=uW[i]; s+=w.xy*(w.w*cos(dot(w.xy,vUv)+w.z)); } o=vec4(s,s*s); }`;
const SQUASH_FS = `${HEAD}
in vec2 vUv; uniform sampler2D uT; uniform vec4 uSrc; uniform vec2 uSize; out vec4 o; // uSrc: row offset, rows, 1/height of source; halves the rows only
void main(){ float y=vUv.y*uSrc.y; float a=clamp(y-.75,.5,uSrc.y-.5),b=clamp(y+.75,.5,uSrc.y-.5); vec2 x=vec2(vUv.x*uSrc.w,0.); vec3 c=texture(uT,vec2(x.x,(uSrc.x+a)*uSrc.z)).rgb+texture(uT,vec2(x.x,(uSrc.x+b)*uSrc.z)).rgb; o=vec4(min(c*.5,vec3(600.)),1.); }`;

// The whale under the water, before it rises: only light in the water, drawn by the water itself. It swims on a circle (uPath: middle x and z, radius, angle of the snout seen from the middle), so its
// body and its wake bend with its course. uDeep: brightness, how far the water blurs it (mip level), beat of the tail, on. Nothing here runs, and nothing is read, while uDeep.w is 0.
const DEEP = `uniform sampler2D uWhale; uniform vec4 uDeep,uPath,uTrail,uRise,uGlint; // uTrail: strength of the wake, where it begins behind the snout, how far the snout has come, beat of the flippers. uRise, uGlint: middle x and z, radius, strength
vec3 course(vec2 p){ vec2 k=p-uPath.xy; float r=length(k)+1e-3; if(k.x<1.) return vec3(-1e4,1e4,r); float a=abs(k.y)<k.x?k.x*k.y/(k.x*k.x+.28*k.y*k.y):sign(k.y)*1.5708-k.x*k.y/(k.y*k.y+.28*k.x*k.x); return vec3((a-uPath.w)*uPath.z,r-uPath.z,r); } // metres behind the snout, metres to the right of its course; the fraction stands for the arc tangent, which Firefox links slowly
vec4 wakeAt(vec2 p,float t,float n){ // slope to add in xy, how much of the ripple stays, roughness to add
  if(uTrail.x<=0.) return vec4(0.,0.,1.,0.); vec3 c=course(p); float a=c.x-uTrail.y; if(a<-6.) return vec4(0.,0.,1.,0.); vec2 out1=(p-uPath.xy)/c.z*sign(c.y); float l=max(a,0.),arm=11.+l*.19+(n-.5)*4.,x=abs(c.y)-arm,w=2.2+l*.012,k=uTrail.x*smoothstep(60.,150.,a+uTrail.y)*smoothstep(-6.,30.,a)*exp(-l/190.);
  float g=exp(-x*x/(w*w*5.)),crest=sin(x*2.2/w+.6)*g*smoothstep(0.,8.,abs(c.y)),lane=smoothstep(2.,-10.,x)*k; return vec4(out1*crest*k*.30,1.-.65*lane+.5*g*k,k*g*.0012*(1.+1.5*max(crest,0.))); }
vec3 under(vec2 p,vec2 e,vec2 s,float t,float th,float n){
  float down=.88/sqrt(max(1.-(1.-th*th)*.5653,.2)); vec3 col=vec3(0.); vec2 q=p+e*down*9.-s*62.; // the ray bends down into the water and every ripple bends it a little more
  if(uDeep.x>0.){ vec3 c=course(q); float a=c.x/182.,b=abs(c.y)/82.; if(a>-.06&&a<1.1&&b<1.){
    a+=.030*uDeep.z*smoothstep(.62,1.,a)+uTrail.w*sign(c.y)*max(b-.27,0.)*step(a,.8)*.12; float lod=max(uDeep.y,log2(max(t*.0016/max(th,.02),1e-3)*1.4)); vec2 w=textureLod(uWhale,vec2(b,a/1.1+.05),lod).rg; float deep=(.55+.9*n)*(1.-smoothstep(150.,285.,uTrail.z-c.x)); // it goes down as it leaves, the head first
    vec2 g=vec2(c.y/3.7,a*182./3.2); g.x+=.5*mod(floor(g.y),2.); g=fract(g)-.5; float lamp=mix(.5,1.15*exp(-dot(g,g)*6.)+.12,smoothstep(3.4,1.6,lod));
    col+=(vec3(.0045,.032,.112)*w.x*(.5+lamp)+vec3(.036,.110,.200)*w.y*(.65+.7*lamp))*uDeep.x*deep; } } // up close the light in it falls apart into the lamps it is made of
  if(uRise.w>0.){ vec2 k=(q-uRise.xy)/uRise.z; float d=dot(k,k); col+=vec3(.010,.075,.270)*uRise.w*(1.5*exp(-d)+.16/(1.+d*d*.25))*(.5+n); }
  if(uGlint.w>0.){ vec2 k=(q-uGlint.xy)/uGlint.z; float d=dot(k,k); if(d<6.){ vec2 g=q/11.,i=floor(g); vec3 h=fract(textureLod(uN,(i*vec2(7.,13.)+.5)/256.,0.).rgb*7.); vec2 m=(g-i-.25-.5*h.xy)*11.; float far=max(1.,t*.004); col+=step(h.z,.22)*vec3(.03,.20,.62)*uGlint.w*exp(-d)*exp(-dot(m,m)/(1.1*far))*(.6+.4*sin(uTime*(1.+h.x)+h.y*40.)); } }
  return col; }`;

const WATER_VS = `${HEAD}
layout(location=0) in vec2 aP; uniform mat4 uVP; void main(){ gl_Position=uVP*vec4(aP.x,0.,aP.y,1.); }`;
const WATER_FS = (taps, deep) => `${HEAD}
uniform mat3 uRay; uniform vec2 uInvRes; uniform sampler2D uA,uB,uOdd,uEven; uniform vec4 uWind; uniform vec4 uGust; uniform vec4 uGustD; // zw: radius and strength of the ring of light that runs out from the splash
uniform vec3 uR,uF; uniform vec4 uMap; uniform vec4 uLev[7]; uniform vec2 uAtl; uniform vec3 uFlock; out vec4 o; ${NIGHT_AIR}
${deep ? DEEP : ''}
vec4 patchy(sampler2D s,vec2 p,float a,float L,vec2 e,out float var){ // slopes from a patch turned by angle a, and their hidden variance along e
  float c=cos(a),k=sin(a); mat2 m=mat2(c,k,-k,c); vec4 t=texture(s,m*p/L,.75); vec2 q=m*e; var=max(dot(q*q,t.zw-t.xy*t.xy),0.); return vec4(t.xy*m,t.zw); }
void main(){
  vec3 ray=uRay*vec3(gl_FragCoord.xy*uInvRes*2.-1.,1.),d=normalize(ray); d.y=min(d.y,-1e-5); float t=uEye.y/-d.y; vec3 P=uEye+d*t; vec2 e=normalize(d.xz); float th=-d.y;
  // where the wind touches: slicks and cat's paws drawn out across the wind, and the gust front
  vec2 wd=uWind.xy,cw=vec2(-wd.y,wd.x),pw=vec2(dot(P.xz,wd),dot(P.xz,cw)); vec2 dr=vec2(uTime*uWind.w*.6,0.);
  float n1=texture(uN,(pw-dr)*vec2(1./520.,1./1130.)).r,n2=texture(uN,(pw-dr*1.3)*vec2(1./97.,1./260.)+.37).g,n3=texture(uN,(pw-dr*1.7)*vec2(1./23.,1./41.)+.71).b;
  float paw=smoothstep(.34,.70,n1*.58+n2*.30+n3*.12);
  float gx=dot(P.xz,uGustD.xy)-uGust.x-(n2-.5)*46.-(n3-.5)*14.; float gu=uGust.y*smoothstep(9.,-16.,gx)*smoothstep(-uGust.z,-uGust.z*.35,gx)*(.55+.75*n2+.35*n3);
  float rg=distance(P.xz,vec2(-32.,-292.))-uGustD.z+(n2-.5)*16.+(n3-.5)*7., rk=uGustD.w*exp(-rg*rg/(rg>0.?40.:900.));
  float rip=uWind.z*(.48+.80*paw)+gu*1.55+rk*.8, swl=uWind.z*(.72+.35*n1)+gu*.75;
  ${deep ? 'vec4 wk=vec4(0.); if(uDeep.w>0.){ wk=wakeAt(P.xz,t,n3); rip*=wk.z; swl*=mix(1.,wk.z,.5); }' : ''}
  vec2 q=P.xz-wd*uTime*.05; float va,vb,vc,vd; vec4 a=patchy(uA,q,.21,97.,e,va),b=patchy(uA,q+31.,-.83,41.3,e,vb),c=patchy(uB,q,.55,13.1,e,vc),f=patchy(uB,q+7.,-1.27,5.37,e,vd);
  vec2 s=swl*(a.xy+.62*b.xy)+rip*(.78*c.xy+.60*f.xy); float var=swl*swl*(va+.38*vb)+rip*rip*(.61*vc+.36*vd)+4e-5+rip*rip*1.2e-4; ${deep ? 'if(uDeep.w>0.){ s+=wk.xy; var+=wk.w; }' : ''} float sg=sqrt(var);
  // seen low, the facets that lean toward the eye are the ones that show
  float al=dot(s,e),ac=dot(s,cw2(e)); al=max(al,-th*.8)+var/(th+.8*sg); vec2 sl=e*al+cw2(e)*ac; vec3 n=normalize(vec3(-sl.x,1.,-sl.y));
  float ci=clamp(dot(-d,n),0.,1.); float Fr=.02+.98*pow(1.-ci,5.*exp(-2.69*sg))/(1.+22.7*sg*sqrt(sg));
  vec3 r=reflect(d,n); r.y=max(abs(r.y),.003); r=normalize(r);
  // follow the reflected ray to where the lights are, look that point up in the mirrored picture
  float L=mix(900.,max(distance(P,uFlock),70.),smoothstep(.03,.16,r.y)); vec3 Q=P+r*L-vec3(uEye.x,-uEye.y,uEye.z); float zf=max(dot(Q,uF),1.); vec2 tn=vec2(dot(Q,uR),Q.y)/zf; vec2 uv=vec2((tn.x+uMap.x)*uMap.y,1.-tn.y*uMap.z); // the picture is upside down: the waterline is its top row
 
  float near=L/(L+t); float sy=2.*sg*(1.+tn.y*tn.y)*near*uMap.w; vec2 dx=dFdx(uv),dy=dFdy(uv); vec2 fw=min(sqrt(dx*dx+dy*dy)*vec2(uLev[0].z,uLev[0].w),vec2(24.,90.)); // both in rows of the mirrored picture
  float sig=sqrt(sy*sy+mix(.16,.015,smoothstep(.12,.5,th))*fw.y*fw.y+.3); float sx=(2.*sg*.7*th*near*uMap.w+.42*fw.x);
  float lod=clamp(log2(sig*${taps > 3 ? '.62' : '.9'}/.65),1.,5.999); int li=int(lod); float lf=lod-float(li); int od=(li&1)==1?li:li+1,ev=(li&1)==1?li+1:li; float mw=(li&1)==1?lf:1.-lf;
  vec4 rO=uLev[od],rE=uLev[ev]; vec2 px=vec2(1./uLev[0].z,1./uLev[0].w); vec3 Ro=vec3(0.),Re=vec3(0.);
  ${taps > 3 ? 'const vec3 K[5]=vec3[5](vec3(0.,0.,.32),vec3(-.95,.62,.22),vec3(.95,-.62,.22),vec3(.6,1.45,.12),vec3(-.6,-1.45,.12));' : 'const vec3 K[3]=vec3[3](vec3(0.,0.,.4),vec3(-.9,.8,.3),vec3(.9,-.8,.3));'}
  for(int i=0;i<${taps > 3 ? 5 : 3};i++){ vec2 k=uv+K[i].xy*vec2(sx,sig)*px; k.y=1.-abs(1.-k.y); float kx=clamp(k.x,.5*px.x,1.-.5*px.x)*uAtl.x; Ro+=K[i].z*texture(uOdd,vec2(kx,(rO.x+clamp(k.y*rO.y,.5,rO.y-.5))*uAtl.y)).rgb; Re+=K[i].z*texture(uEven,vec2(kx,(rE.x+clamp(k.y*rE.y,.5,rE.y-.5))*uAtl.y)).rgb; }
  vec3 R=mix(Ro,Re,mw);
  R*=Fr*mix(1.,3.,smoothstep(.14,.5,th)); float pk=max(R.r,max(R.g,R.b)); if(pk>.09) R*=(.09+.16*(1.-exp((.09-pk)/.16*.6)))/pk; // lights spread over the water stay under the lights themselves, yet still show where the water mirrors only 3 percent
  vec3 body=(vec3(.0009,.0030,.0050)+vec3(.0030,.0110,.0195)*th)*(1.-.5*uHour)*(1.+clamp(al*8.,-.6,1.6)); vec3 col=body*(1.-Fr)+R+vec3(.42,.68,1.)*rk*(.03+.22*n3*n3+.10*clamp(al*9.,0.,1.)); ${deep ? 'if(uDeep.w>0.) col+=(1.-Fr)*under(P.xz,e,s-wk.xy*.8,t,th,n3)+vec3(2.2,6.6,12.)*wk.w*(1.+8.*max(al,0.));' : ''}
  o=vec4(throughAir(col,P,d,t),1.);
}`.replace(/cw2\(e\)/g, 'vec2(-e.y,e.x)');

const WAVES = 40;
function waves(R, L, lo, hi, dir, spread, slope, n) { // random waves that fit the patch, slope spectrum falling gently toward the short ones
  const w = [], seen = new Set(); let e = 0; let guard = 0;
  while (w.length < n && guard++ < 4000) { const l = lo * Math.pow(hi / lo, R()), a = dir + (R() + R() + R() - 1.5) * spread * 1.35 + (R() < 0.12 ? Math.PI : 0), kx = Math.round(L / l * Math.cos(a)), kz = Math.round(L / l * Math.sin(a)), key = kx + ',' + kz; if ((!kx && !kz) || seen.has(key)) continue; seen.add(key);
    const k = Math.hypot(kx, kz) * Math.PI * 2 / L, s = Math.pow(l / hi, 0.18) * (0.6 + 0.8 * R()); e += s * s / 2; w.push({ kx, kz, om: Math.sqrt(9.81 * k + 7.4e-5 * k * k * k), ph: R() * 6.2832, s }); }
  const g = slope / Math.sqrt(e); w.forEach((q) => { q.s *= g; q.fx = q.kx * 6.283185307; q.fz = q.kz * 6.283185307; q.sc = q.s / Math.hypot(q.fx, q.fz); }); return w;
}
function noise(gl, R) { // four tileable fractal fields in one 256 texture
  const N = 256, o = new Uint8Array(N * N * 4), f = new Float32Array(N * N), iuA = new Int32Array(N), iupA = new Int32Array(N), aA = new Float32Array(N), saA = new Float32Array(N), S = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  for (let ch = 0; ch < 4; ch++) { f.fill(0); let amp = 1; for (let q = 4 + (ch & 1); q <= 96; q *= 2, amp *= 0.52) { const g = new Float32Array(q * q * 2); for (let i = 0; i < g.length; i++) g[i] = R() * 2 - 1;
      for (let x = 0; x < N; x++) { const u = (x / N) * q, iu = u | 0, a = u - iu; iuA[x] = (iu % q) * 2; iupA[x] = ((iu + 1) % q) * 2; aA[x] = a; saA[x] = S(a); }
      for (let y = 0; y < N; y++) { const v = (y / N) * q, iv = v | 0, b = v - iv, b1 = b - 1, sb = S(b), sb1 = 1 - sb, r0 = (iv % q) * q * 2, r1 = ((iv + 1) % q) * q * 2, row = y * N;
        for (let x = 0; x < N; x++) { const a = aA[x], a1 = a - 1, sa = saA[x], x0 = iuA[x], x1 = iupA[x], i00 = r0 + x0, i10 = r0 + x1, i01 = r1 + x0, i11 = r1 + x1;
          const p = g[i00] * a + g[i00 + 1] * b, r = g[i10] * a1 + g[i10 + 1] * b, s = g[i01] * a + g[i01 + 1] * b1, t = g[i11] * a1 + g[i11 + 1] * b1;
          f[row + x] += amp * ((p + (r - p) * sa) * sb1 + (s + (t - s) * sa) * sb); } } }
    let m = 0; for (let i = 0; i < N * N; i++) m += f[i] * f[i]; m = 46 / Math.sqrt(m / (N * N)); for (let i = 0; i < N * N; i++) { const v = 127.5 + f[i] * m; o[i * 4 + ch] = v <= 0 ? 0 : v >= 255 ? 255 : v; } }
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 9, gl.RGBA8, N, N); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, N, N, gl.RGBA, gl.UNSIGNED_BYTE, o); gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); return t;
}

// The city's triangles sorted front-to-back into spatial groups so early-Z rejects occluded rows and back hill ridges.
function split({ verts, index }) {
  const V = new Float32Array(verts.buffer, verts.byteOffset, verts.byteLength >> 2), m = new Map(), old = index.slice(), out = []; let at = 0;
  for (let i = 0; i < old.length; i += 3) {
    const a = old[i] * 8, x = V[a], z = V[a + 2], r = Math.hypot(x, z);
    let k, ord;
    if (r > 3200) { const ring = r < 3900 ? 1 : r < 4700 ? 2 : 3, sec = Math.floor(((Math.atan2(x, -z) + Math.PI) / (Math.PI * 2)) * 12) % 12; k = 100000 + ring * 32 + sec; ord = ring * 10000 + sec; }
    else { const gx = Math.floor(x / 500), gz = Math.floor(z / 500); k = gx * 64 + gz; ord = -gz * 100 + Math.abs(gx); }
    let l = m.get(k); if (!l) m.set(k, (l = { ord, tris: [] })); l.tris.push(i);
  }
  const groups = [...m.values()].sort((a, b) => a.ord - b.ord);
  for (const g of groups) { const s = { from: at, count: g.tris.length * 3, box: [1e9, 1e9, 1e9, -1e9, -1e9, -1e9] }; for (const i of g.tris) for (let k = 0; k < 3; k++) { const v = old[i + k]; index[at++] = v; for (let c = 0; c < 3; c++) { s.box[c] = Math.min(s.box[c], V[v * 8 + c]); s.box[c + 3] = Math.max(s.box[c + 3], V[v * 8 + c]); } } out.push(s); }
  return out;
}
// The whale from above, for the water: 48 x 256, half of it because both sides are alike (across: 0 to 82 m, down: snout to notch and a little more), worked out once from the measures in whale.js.
// red: the body, brighter along its edge and its ridge; green: what is white on it, the flippers and the rims of the tail.
function whaleMap(gl) {
  const W = 48, H = 256, L = 182, o = new Uint8Array(W * H * 2), st = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); }, line = (T, x) => { let i = 0; while (i < T.length - 2 && x > T[i + 1][0]) i++; const [a, y] = T[i], [b, z] = T[i + 1], k = Math.min(1, Math.max(0, (x - a) / (b - a))); return y + (z - y) * k * k * (3 - 2 * k); };
  const WIDE = [[0, 0.016], [0.01, 0.036], [0.03, 0.054], [0.06, 0.07], [0.1, 0.085], [0.15, 0.098], [0.2, 0.108], [0.26, 0.119], [0.32, 0.126], [0.38, 0.127], [0.45, 0.121], [0.52, 0.108], [0.59, 0.091], [0.66, 0.072], [0.73, 0.053], [0.8, 0.036], [0.87, 0.024], [0.93, 0.016], [1, 0.006]], CHORD = [[0, 9.4], [0.12, 11], [0.26, 11.8], [0.42, 10.6], [0.6, 8.8], [0.76, 6.9], [0.88, 5.2], [0.96, 3.2], [1, 0.6]], LE = [[0, 12.5], [0.12, 9.6], [0.3, 6.6], [0.5, 3.4], [0.7, -0.6], [0.86, -4.8], [0.95, -8.2], [1, -11]], TE = [[0, -1.2], [0.05, -4.4], [0.13, -6.8], [0.28, -7.8], [0.45, -7.2], [0.62, -7], [0.8, -8.4], [0.92, -10.4], [1, -11.8]];
  for (let j = 0, i = 0; j < H; j++) for (let k = 0; k < W; k++, i += 2) {
    const s = ((j + 0.5) / H - 0.05) * 1.1, x = s * L, y = ((k + 0.5) / W) * 82, e = s < 0 || s > 1 ? -9 : (line(WIDE, s) * L) - y, body = st(-1.5, 2.5, e), rim = Math.exp(-(((e - 1.5) / 4) ** 2)), ridge = Math.exp(-((y / 2.2) ** 2)) * st(0.02, 0.2, s), knob = s > 0.02 && s < 0.2 ? 0.35 * Math.max(0, Math.sin(s * 210)) * Math.exp(-(((y - 0.55 * line(WIDE, s) * L) / 2.6) ** 2)) : 0;
    let red = body * (0.26 + 0.52 * rim + 0.30 * ridge + knob), green = 0.12 * body * rim;
    const sw = 0.72, u = x - 0.3 * L, v = y - 0.095 * L, r = (u * Math.sin(sw) + v * Math.cos(sw)) / (0.318 * L); if (r > -0.05 && r < 1.02) { const c = u * Math.cos(sw) - v * Math.sin(sw) - 9 * r * r, h = line(CHORD, r) / 2 + 0.5 * Math.sin(r * 52) * (c < 0 ? 1 : 0), f = st(-1.3, 1.6, h - Math.abs(c)) * st(-0.05, 0.05, r); green = Math.max(green, f * (0.62 + 0.38 * st(3, 0, h - Math.abs(c)))); red = Math.max(red, 0.3 * f); }
    const q = y / (0.162 * L), fwd = 0.965 * L - x; if (q < 1.02) { const f = st(-1.2, 1.6, Math.min(line(LE, q) - fwd, fwd - line(TE, q))); red = Math.max(red, 0.5 * f); green = Math.max(green, 0.42 * f * st(4.5, 0, Math.min(line(LE, q) - fwd, fwd - line(TE, q)))); }
    o[i] = Math.min(255, red * 255); o[i + 1] = Math.min(255, green * 255);
  }
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 8, gl.RG8, W, H); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, W, H, gl.RG, gl.UNSIGNED_BYTE, o); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t;
}
export function sees(m, b) { // is any of the box inside all of left, right, bottom, top and near
  for (let p = 0; p < 5; p++) { const r = p >> 1, s = p & 1 ? -1 : 1, x = m[3] + s * m[r], y = m[7] + s * m[4 + r], z = m[11] + s * m[8 + r]; if (x * (x > 0 ? b[3] : b[0]) + y * (y > 0 ? b[4] : b[1]) + z * (z > 0 ? b[5] : b[2]) + m[15] + s * m[12 + r] < 0) return false; }
  return true;
}

export async function create(gl, { scale = 0.5, quality = 1, bank = true, seed = 11 } = {}) {
  const R = rng(seed * 7 + 1), low = quality < 1, nW = low ? 24 : WAVES, PATCH = 256;
  const jobs = Promise.all([program(gl, SKY_VS, SKY_FS, 'sky'), program(gl, STAR_VS, STAR_FS, 'stars'), program(gl, CITY_VS, CITY_FS, 'city'), program(gl, LINE_VS, LINE_FS, 'lines'), program(gl, LAMP_VS, LAMP_FS, 'lamps'), program(gl, FULL_VS, WAVE_FS(nW), 'waves'), program(gl, FULL_VS, SQUASH_FS, 'squash'), program(gl, WATER_VS, WATER_FS(low ? 3 : 5, !parallel(gl)), 'water')]);
  const nTex = noise(gl, rng(5)); let wTex = null, pDeep = null, asked = false, gone = false; const chart = () => { if (gone || gl.isContextLost()) return; wTex ||= whaleMap(gl); if (!pDeep && !asked && parallel(gl)) { asked = true; program(gl, WATER_VS, WATER_FS(low ? 3 : 5, true), 'water with the whale').then((p) => { if (gone) gl.deleteProgram(p.p); else { pDeep = p; api.late?.(); } }, (e) => { if (!gl.isContextLost()) console.error(e); }); } }; setTimeout(chart, 4000); // the whale's map and its water are made once, long before they are needed and never between two texture bindings. Browsers that link in the background get the plain water first and this one later; the others would freeze then, so they have it from the start
  await new Promise((r) => setTimeout(r, 0));
  const city = buildCity({ seed, bank }), squares = split(city);
  const [pSky, pStar, pCity, pLine, pLamp, pWave, pSquash, pWater] = await jobs; if (!parallel(gl)) pDeep = pWater;
  const buffers = [], vaos = [], buf = (data, kind = gl.ARRAY_BUFFER) => { const b = gl.createBuffer(); buffers.push(b); gl.bindBuffer(kind, b); gl.bufferData(kind, data, gl.STATIC_DRAW); return b; }, vao = (fn) => { const v = gl.createVertexArray(); vaos.push(v); gl.bindVertexArray(v); fn(); gl.bindVertexArray(null); return v; };
  const attr = (i, n, type, norm, stride, off, div = 0) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, type, norm, stride, off); if (div) gl.vertexAttribDivisor(i, div); };
  const vEmpty = vao(() => {});
  const vCity = vao(() => { buf(city.verts); attr(0, 3, gl.FLOAT, false, 32, 0); attr(1, 3, gl.BYTE, true, 32, 12); attr(2, 2, gl.FLOAT, false, 32, 16); attr(3, 4, gl.UNSIGNED_BYTE, false, 32, 24); attr(4, 4, gl.UNSIGNED_BYTE, true, 32, 28); buf(city.index, gl.ELEMENT_ARRAY_BUFFER); });
  const vLine = vao(() => { buf(city.lines); attr(0, 3, gl.FLOAT, false, 28, 0, 1); attr(1, 3, gl.FLOAT, false, 28, 12, 1); attr(2, 1, gl.FLOAT, false, 28, 24, 1); });
  const vLamp = vao(() => { buf(city.lights); attr(0, 3, gl.FLOAT, false, 40, 0, 1); attr(1, 3, gl.FLOAT, false, 40, 12, 1); attr(2, 4, gl.FLOAT, false, 40, 24, 1); });
  const nIndex = city.index.length, nLine = city.lines.length / 7, nLamp = city.lights.length / 10;
  // first stars: a handful bright enough for this hour, none near the horizon
  const st = []; for (let i = 0; st.length < 74 * 4 && i < 4000; i++) { const y = 0.30 + 0.7 * R(), a = R() * Math.PI * 2, r = Math.sqrt(1 - y * y), mag = Math.pow(R(), 5.5); st.push(Math.sin(a) * r, y, Math.cos(a) * r, (0.05 + 0.95 * mag) * Math.min(1, (y - 0.26) / 0.34)); }
  for (let i = 0; i < 420; i++) { const h = (k) => { const x = Math.sin((i + 1) * k) * 43758.5453; return x - Math.floor(x); }, y = 0.10 + 0.8 * h(12.9898), a = h(78.233) * Math.PI * 2, r = Math.sqrt(1 - y * y); st.push(Math.sin(a) * r, y, Math.cos(a) * r, (0.05 + 0.75 * Math.pow(h(39.425), 4)) * Math.min(1, (y - 0.05) / 0.3)); } // the ones that come out with the night
  const vStar = vao(() => { buf(new Float32Array(st)); attr(0, 4, gl.FLOAT, false, 16, 0); });
  const WX = 5400, vWater = vao(() => { buf(new Float32Array([-WX, 7, WX, 7, -WX, -WX, WX, -WX])); attr(0, 2, gl.FLOAT, false, 8, 0); });
  // water patches
  const aniso = gl.getExtension('EXT_texture_filter_anisotropic'), windA = 0.42;
  const patchTex = [0, 1].map(() => { const tex = gl.createTexture(), fbo = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texStorage2D(gl.TEXTURE_2D, 9, gl.RGBA16F, PATCH, PATCH); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, low ? 4 : 8); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0); return { tex, fbo }; });
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  const sets = [waves(R, 97, 4.2, 44, windA, 0.75, 0.015, nW), waves(R, 13.1, 0.24, 3.3, windA, 1.05, 0.042, nW)], wBuf = new Float32Array(nW * 4);

  let refl = null, odd = null, even = null, rw = 0, rh = 0, map = null, stamp = -1, turn = 0; const lev = new Float32Array(28);
  const api = {
    wind: { dir: [Math.cos(windA), Math.sin(windA)], ripple: 1, drift: 3 }, // direction the wind blows toward in xz, ripple 0.3 (glass) to 2 (rough), metres per second
    gust: { dir: [Math.cos(windA), Math.sin(windA)], front: -1e4, strength: 0, length: 260, ring: 0, ringK: 0 }, // the front stands where dot(P.xz, dir) = front, the rough patch trails behind it
    glow: { center: [0, 115, -300], radius: 75, color: [1, 0.8, 0.6], power: 0 },
    mist: { density: 0.0022, height: 6.5 }, lamps: 1, facade: 1, far: false, flock: [0, 110, -300], deep: { on: 0, whale: new Float32Array(4), path: new Float32Array(4), trail: new Float32Array(4), rise: new Float32Array(4), glint: new Float32Array(4) }, // deep: the whale under the water, see DEEP above and swim() in world.js
    stats: { tris: nIndex / 3, lines: nLine, lights: nLamp }, set scale(x) { scale = x; }, // size of the mirrored picture as a share of the main one
  };
  const tex = (unit, t, loc) => { if (loc == null) return; gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(loc, unit); };
  const focal = (f) => f.focal || f.h * 0.5 * f.proj[5];
  const rays = (f) => { const v = f.view, p = f.proj, x = 1 / p[0], y = 1 / p[5], ox = p[8] / p[0], oy = p[9] / p[5]; // ndc (x,y,1) -> world direction
    const X = [v[0], v[4], v[8]], Y = [v[1], v[5], v[9]], Z = [v[2], v[6], v[10]]; return new Float32Array([X[0] * x, X[1] * x, X[2] * x, Y[0] * y, Y[1] * y, Y[2] * y, X[0] * ox + Y[0] * oy - Z[0], X[1] * ox + Y[1] * oy - Z[1], X[2] * ox + Y[2] * oy - Z[2]]); };
  const air = (p, f) => { const g = api.glow; if (p.u.uHour) gl.uniform1f(p.u.uHour, hour.k); gl.uniform3fv(p.u.uEye, f.eye); if (p.u.uTime) gl.uniform1f(p.u.uTime, f.time); if (p.u.uMist) gl.uniform4f(p.u.uMist, api.mist.density, api.mist.height, api.facade, 0); if (p.u.uGlowC) gl.uniform4f(p.u.uGlowC, ...g.center, g.radius); if (p.u.uGlowP) gl.uniform3f(p.u.uGlowP, ...g.color.map((c) => c * g.power)); tex(0, nTex, p.u.uN); };

  const keep = (fn) => { const b = gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING), v = gl.getParameter(gl.VIEWPORT), r = fn(); gl.bindFramebuffer(gl.FRAMEBUFFER, b); gl.viewport(...v); return r; };
  const patches = (f) => { // the two water patches, at most once per time value; far (the water is a strip behind the field): each one every fourth picture
    if (stamp === f.time) return; const first = stamp < 0; stamp = f.time; const only = api.far && !first ? turn++ & 3 : -1; if (only & 1 && only > 0) return; gl.useProgram(pWave.p); gl.bindVertexArray(vEmpty); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.viewport(0, 0, PATCH, PATCH);
    sets.forEach((s, i) => { if (only >= 0 && only >> 1 !== i) return; s.forEach((w, k) => { wBuf[k * 4] = w.fx; wBuf[k * 4 + 1] = w.fz; wBuf[k * 4 + 2] = (w.ph - w.om * f.time) % 6.283185307; wBuf[k * 4 + 3] = w.sc; }); gl.bindFramebuffer(gl.FRAMEBUFFER, patchTex[i].fbo); gl.uniform4fv(pWave.u.uW, wBuf); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, patchTex[i].tex); gl.generateMipmap(gl.TEXTURE_2D); });
    gl.bindVertexArray(null); gl.enable(gl.DEPTH_TEST);
  };
  api.update = (f) => keep(() => patches(f)); // only needed by a caller that draws water without reflect()
  // A level camera under the water that sees only what the visible water can mirror. Columns of light are exact verticals in it.
  const mirrorFrame = (f) => {
    const ray = rays(f), z = [f.view[2], f.view[6], f.view[10]], u = [f.view[1], f.view[5], f.view[9]], e = f.eye;
    if (e[1] <= 0.02) { map = null; return null; }
    let F = [-z[0], 0, -z[2]]; if (Math.hypot(...F) < 0.05) F = [u[0], 0, u[2]]; F = v3.norm(F); const Rr = [-F[2], 0, F[0]];
    let X = 0.12, Y = 0, seen = false;
    for (let j = 0; j <= 8; j++) for (let i = 0; i <= 8; i++) {
      const a = i / 4 - 1, b = j / 4 - 1, dx = ray[0] * a + ray[3] * b + ray[6], dy = ray[1] * a + ray[4] * b + ray[7], dz = ray[2] * a + ray[5] * b + ray[8];
      if (dy >= 0) continue; seen = true;
      const dl = Math.hypot(dx, dy, dz), k = Math.max(0.24, (dx * F[0] + dz * F[2]) / dl) * dl;
      X = Math.max(X, Math.abs(dx * Rr[0] + dz * Rr[2]) / k); Y = Math.max(Y, -dy / k);
    }
    if (!seen) { map = null; return null; } if (e[2] > 14) Y = Math.min(Y, e[1] / (e[2] - 8) * 1.1); // from the field the water starts behind the quay: no mirrored rows for what the concrete covers
    X = Math.min(3.2, X * 1.05 + 0.03); Y = Math.min(2.8, Y * 1.12 + 0.26 + 0.12 * Math.min(1.5, api.gust.strength));
    // Deep on the field (z > 40, matching world.js night.far), water is only a thin distant strip behind the concrete quay: smooth ramp to 0.5x mirror density with no pop.
    const farK = api.far && e[2] > 40 ? Math.max(0.5, 1 - (e[2] - 40) / 30) : 1;
    const den = Math.min(rw / (2 * X), rh / Y) * farK, w = Math.max(16, Math.min(rw, Math.round(2 * X * den))), h = Math.max(16, Math.min(rh, Math.round(Y * den))), n = 0.4, fr = 6000;
    // mirrored view: the picture is upside down, height tan Y sits at -Y, so the frustum runs from -Y to 0
    const flat = new Float32Array([Rr[0], 0, -F[0], 0, 0, 1, 0, 0, Rr[2], 0, -F[2], 0, -v3.dot(Rr, e), -e[1], v3.dot(F, e), 1]), view = m4.mirrorY(flat), proj = new Float32Array([1 / X, 0, 0, 0, 0, 2 / Y, 0, 0, 0, -1, (fr + n) / (n - fr), -1, 0, 0, 2 * fr * n / (n - fr), 0]);
    map = { X, Y, den, w, h, R: Rr, F };
    return { ...f, view, proj, viewProj: m4.mul(proj, view), eye: [e[0], -e[1], e[2]], w, h, mirrored: true, focal: den, lightGain: 2.6 * Math.min(1, den / focal(f)) ** 1.45 };
  };
  const drawCity = (f) => { gl.useProgram(pCity.p); air(pCity, f); gl.uniformMatrix4fv(pCity.u.uVP, false, f.viewProj); gl.uniform1f(pCity.u.uMirror, f.mirrored ? 1 : 0); gl.enable(gl.CULL_FACE); gl.cullFace(f.mirrored ? gl.FRONT : gl.BACK); gl.bindVertexArray(vCity); let from = 0, count = 0; for (const s of squares) { if (!sees(f.viewProj, s.box)) continue; if (s.from === from + count) count += s.count; else { if (count) gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_INT, from * 4); from = s.from; count = s.count; } } if (count) gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_INT, from * 4); gl.disable(gl.CULL_FACE); gl.bindVertexArray(null); };
  const drawSky = (f) => { gl.useProgram(pSky.p); air(pSky, f); gl.uniformMatrix3fv(pSky.u.uRay, false, rays(f)); gl.depthFunc(gl.LEQUAL); gl.depthMask(false); gl.bindVertexArray(vEmpty); gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (!f.mirrored) { gl.useProgram(pStar.p); gl.uniformMatrix4fv(pStar.u.uVP, false, f.viewProj); gl.uniform1f(pStar.u.uPx, Math.max(1, f.h / 1080)); gl.uniform1f(pStar.u.uHour, hour.k); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.bindVertexArray(vStar); gl.drawArrays(gl.POINTS, 0, st.length / 4); gl.disable(gl.BLEND); }
    gl.depthMask(true); gl.depthFunc(gl.LESS); gl.bindVertexArray(null); };
  const drawLines = (f) => { gl.useProgram(pLine.p); air(pLine, f); gl.uniformMatrix4fv(pLine.u.uVP, false, f.viewProj); gl.uniform2f(pLine.u.uRes, f.w, f.h); gl.uniform1f(pLine.u.uPx, focal(f)); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); gl.depthMask(false); gl.bindVertexArray(vLine); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, nLine); gl.depthMask(true); gl.disable(gl.BLEND); gl.bindVertexArray(null); };
  const drawLamps = (f) => { gl.useProgram(pLamp.p); air(pLamp, f); gl.uniformMatrix4fv(pLamp.u.uVP, false, f.viewProj); gl.uniform2f(pLamp.u.uRes, f.w, f.h); gl.uniform1f(pLamp.u.uPx, focal(f)); gl.uniform1f(pLamp.u.uGain, api.lamps * (1 + 0.35 * hour.k) * (f.mirrored ? 3 : 1)); gl.uniform1f(pLamp.u.uLamp, f.mirrored ? 6 : 1); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false); gl.bindVertexArray(vLamp); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, nLamp); gl.depthMask(true); gl.disable(gl.BLEND); gl.bindVertexArray(null); };
  const size = (f) => { const w = Math.max(64, Math.round(f.w * scale)), h = Math.max(64, Math.round(f.h * scale)); if (w === rw && h === rh) return; [refl, odd, even].forEach((t) => t?.dispose()); rw = w; rh = h; refl = target(gl, w, h, { depth: true, format: gl.R11F_G11F_B10F }); const a = Math.ceil(h * 0.68) + 24; odd = target(gl, w, a, { format: gl.R11F_G11F_B10F }); even = target(gl, w, a, { format: gl.R11F_G11F_B10F }); };

  api.sky = drawSky; api.city = (f) => { drawCity(f); }; api.lines = drawLines; api.lights = drawLamps;
  api.reflect = (f, drawLights) => keep(() => { // returns the mirrored frame (or null when no water is in view); restores the caller's framebuffer and viewport
    size(f); const m = mirrorFrame(f);
    if (m) {
      patches(f);
      refl.bind(); gl.viewport(0, 0, m.w, m.h); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); drawCity(m); drawSky(m); drawLamps(m); if (drawLights) drawLights(m);
      gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.useProgram(pSquash.p); gl.bindVertexArray(vEmpty); let src = refl, off = 0, rows = m.h; const at = [0, 0]; lev.set([0, rows, m.w, rows], 0);
      for (let l = 1; l <= 6; l++) { const dst = l & 1 ? odd : even, h = Math.max(2, Math.ceil(rows / 2)), o = at[l & 1]; at[l & 1] += h + 2; gl.bindFramebuffer(gl.FRAMEBUFFER, dst.fbo); gl.viewport(0, o, m.w, h); tex(1, src.tex, pSquash.u.uT); gl.uniform4f(pSquash.u.uSrc, off, rows, 1 / src.h, m.w / src.w); gl.drawArrays(gl.TRIANGLES, 0, 3); lev.set([o, h, 0, 0], l * 4); src = dst; off = o; rows = h; }
      gl.enable(gl.DEPTH_TEST); gl.bindVertexArray(null);
    }
    return m;
  });
  api.water = (f) => { // needs reflect() in the same frame
    if (!map || f.eye[1] <= 0.02) return; if (api.deep.on) chart(); const pw = api.deep.on && pDeep ? pDeep : pWater, u = pw.u, g = api.gust, w = api.wind; gl.useProgram(pw.p); air(pw, f); gl.uniformMatrix4fv(u.uVP, false, f.viewProj); gl.uniformMatrix3fv(u.uRay, false, rays(f)); gl.uniform2f(u.uInvRes, 1 / f.w, 1 / f.h);
    tex(1, patchTex[0].tex, u.uA); tex(2, patchTex[1].tex, u.uB); tex(3, odd.tex, u.uOdd); tex(4, even.tex, u.uEven); gl.uniform4f(u.uWind, ...w.dir, w.ripple, w.drift); gl.uniform4f(u.uGust, g.front, g.strength, g.length, 0); gl.uniform4f(u.uGustD, ...g.dir, g.ring, g.ringK); gl.uniform3fv(u.uR, map.R); gl.uniform3fv(u.uF, map.F);
    gl.uniform4f(u.uMap, map.X, 1 / (2 * map.X), 1 / map.Y, map.den); gl.uniform4fv(u.uLev, lev); gl.uniform2f(u.uAtl, map.w / odd.w, 1 / odd.h); gl.uniform3fv(u.uFlock, api.flock); if (u.uDeep) { const D = api.deep; if (D.on) { tex(5, wTex, u.uWhale); gl.uniform4fv(u.uPath, D.path); gl.uniform4fv(u.uTrail, D.trail); gl.uniform4fv(u.uRise, D.rise); gl.uniform4fv(u.uGlint, D.glint); } else gl.uniform1i(u.uWhale, 0); D.whale[3] = D.on; gl.uniform4fv(u.uDeep, D.whale); } gl.bindVertexArray(vWater); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.bindVertexArray(null);
  };
  api.draw = (f) => { drawCity(f); drawSky(f); drawLines(f); api.water(f); drawLamps(f); };
  api.quit = () => { gone = true; }; // the context was lost: what is still on its way belongs to nobody
  api.dispose = () => { gone = true; [refl, odd, even].forEach((t) => t?.dispose()); patchTex.forEach((t) => { gl.deleteTexture(t.tex); gl.deleteFramebuffer(t.fbo); }); gl.deleteTexture(nTex); if (wTex) gl.deleteTexture(wTex); if (pDeep) gl.deleteProgram(pDeep.p); buffers.forEach((b) => gl.deleteBuffer(b)); vaos.forEach((v) => gl.deleteVertexArray(v)); [pSky, pStar, pCity, pLine, pLamp, pWave, pSquash, pWater].forEach((p) => gl.deleteProgram(p.p)); };
  return api;
}

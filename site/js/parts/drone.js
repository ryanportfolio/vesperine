// The Vesperine machine: instanced near and mid detail, blades that smear into discs, baked occlusion, its own lamp.
// const drone = await create(gl); before your target is bound: ground.update(frame), drone.mirror(frame, sets)
// then drone.draw(frame, instances, count, "near" | "mid", {pads: ground.padMap}), the ground, and last drone.drawRotors(frame, instances, count)
import { program, m4, FULL_VS } from './gl.js';
import { AIR, hour } from './air.js';
import { kit, ENV, NUMBER, BRDF, FIELD_Y, PARK_H, LAMP_I, FILL } from './kit.js';
import { build, ROTORS, MOTOR, LAMP_Y, ROTOR_Y } from './mesh.js';

export { FIELD_Y, PARK_H, LAMP_I };
export const STRIDE = 16;                       // floats per instance
const RY = (ROTOR_Y - LAMP_Y) / 1000, MO = MOTOR / 1000;

// Writes machine i. Layout, 16 floats: position 3, fade | quaternion xyzw | lamp rgb * gain 3, rotor speed 0..1 | rotor angle rad, number, seed 0..1, spare
// position = centre of the lamp, so the light point and the machine share one coordinate.
// fade: 1 solid, 0..1 fading (keeps that share of the pixels), negative = the other half of a pair: near a with mid a - 1 leaves no holes.
export function put(out, i, x, y, z, qx, qy, qz, qw, r, g, b, speed, angle, number, fade = 1, seed = ((number * 0.61803) % 1)) {
  const o = i * STRIDE; out[o] = x; out[o + 1] = y; out[o + 2] = z; out[o + 3] = fade; out[o + 4] = qx; out[o + 5] = qy; out[o + 6] = qz; out[o + 7] = qw;
  out[o + 8] = r; out[o + 9] = g; out[o + 10] = b; out[o + 11] = speed; out[o + 12] = angle; out[o + 13] = number; out[o + 14] = seed; out[o + 15] = 0;
}
// Visible turn rate for a rotor speed 0..1, rad/s. Capped far below the display's sampling limit: the smear carries the speed.
export const rotorRate = (s) => 36 * Math.pow(Math.min(1, Math.max(0, s)), 0.8);
// Which detail to draw at distance d (metres): {near, mid, point}. near and mid are fades for put(); point is a gain for the light sprite,
// which starts as a glow over the solid machine and has taken over completely when the mesh is gone.
export function lodAt(d, nearEnd = 5.5, midEnd = 42) {
  const s = (a, b) => { const t = Math.min(1, Math.max(0, (d - a) / (b - a))); return t; };
  const a = 1 - s(nearEnd * 0.82, nearEnd), b = 1 - s(midEnd * 0.72, midEnd);
  const g = s(nearEnd * 0.8, midEnd); return { near: a, mid: a >= 1 ? 0 : a > 0 ? a - 1 : b, point: g * g * (3 - 2 * g) };
}

// One machine starting up, u 0..1: {lamp, speed, lift m}. Lamp first, then rotors, then it leaves the ground.
export function startUp(u) {
  const s = (a, b) => { const t = Math.min(1, Math.max(0, (u - a) / (b - a))); return t * t * (3 - 2 * t); };
  return { lamp: s(0.02, 0.10) * (0.35 + 0.65 * s(0.10, 0.26)), speed: s(0.14, 0.66), lift: 0.4 * s(0.62, 1) };
}

// albedo (or F0 for metals) and roughness, by MAT id in mesh.js
const MATS = new Float32Array([
  0.4, 0.415, 0.43, 0.5,
  0.016, 0.017, 0.019, 0.3,
  0.36, 0.37, 0.4, 0.34,
  0.019, 0.02, 0.022, 0.42,
  0.58, 0.57, 0.55, 0.24,
  0.72, 0.33, 0.15, 0.38,
  0.62, 0.64, 0.66, 0.32,
  0.014, 0.014, 0.015, 0.78,
  0.02, 0.021, 0.024, 0.3,
  0.5, 0.5, 0.485, 0.42,
  0.36, 0.37, 0.4, 0.32,
  0.006, 0.006, 0.006, 0.6,
  0.1, 0.1, 0.1, 0.4,
]);
const ROT = new Float32Array(ROTORS.flatMap((r) => [r[0] * MO, r[1] * MO, r[2]]));

const INST = `layout(location=3) in vec4 iA; layout(location=4) in vec4 iQ; layout(location=5) in vec4 iL; layout(location=6) in vec4 iR;
vec3 qrot(vec4 q,vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
uniform vec3 uRot[4];
float solidBlades(float s){ return 1.-smoothstep(.035,.17,s); }
`;

const VS = `#version 300 es
precision highp float; precision highp int;
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in uvec4 aI; layout(location=7) in vec4 aB; // baked: bent normal (octahedral), occlusion, lamp visibility
${INST}
uniform mat4 uVP; uniform int uBase;
centroid out vec4 sP,sN; centroid out vec3 sB; flat out uint fKey; // 4 interpolant slots instead of 8: per-instance data lives in uInst
void main(){
  int mat=int(aI.x),rot=int(aI.y); vec3 p=aP,n=aN; float A=1.;
  if(rot>0){ vec3 R=uRot[rot-1]; float a=R.z*(iR.x+float(rot)*1.13+iR.z*2.7),c=cos(a),s=sin(a); vec3 q=p-vec3(R.x,0.,R.y); mat3 m=mat3(c,0.,-s,0.,1.,0.,s,0.,c); p=m*q+vec3(R.x,0.,R.y); n=m*n; A=solidBlades(iL.w); if(A<.004){ gl_Position=vec4(2.,2.,2.,1.); return; } }
  vec4 b=vec4(aN,1.); float lv=1.;
  if(rot==0){ vec2 e=aB.xy*2.-1.; vec3 q=vec3(e.x,1.-abs(e.x)-abs(e.y),e.y); if(q.y<0.) q.xz=(1.-abs(q.zx))*vec2(q.x<0.?-1.:1.,q.z<0.?-1.:1.); b=vec4(q,aB.z); lv=aB.w; }
  sP=vec4(p,lv); sN=vec4(n,b.a); sB=normalize(b.xyz+n*.05);
  fKey=(uint(gl_InstanceID+uBase)<<12u)|uint(mat+16*int(aI.z)+256*rot);
  gl_Position=uVP*vec4(qrot(iQ,p)+iA.xyz,1.);
}`;

const FS = (near) => `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; precision highp samplerCube;
centroid in vec4 sP,sN; centroid in vec3 sB; flat in uint fKey; uniform vec4 uMats[13]; uniform sampler2D uInst; uniform float uHasNear; // albedo or F0, roughness; uInst: 5 texels per instance (P, Q, L, R, near light)
vec3 vO,vW,vN,vON,vNear,vLP; vec4 vB,vAlb,vL${near ? ',vR' : ''}; ivec3 vM; float vMetal,vA,vLV;
vec3 qrot(vec4 q,vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
uniform vec3 uEye; uniform float uClipY,uClipSign,uDamp,uFill,uFlat; uniform int uOne; ${near ? 'uniform highp sampler3D uNoise3;' : ''} layout(location=0) out vec4 o;
${AIR}${ENV}${BRDF}${near ? NUMBER : ''}
const float I=${LAMP_I.toFixed(2)};
float box(vec2 p,vec2 b,float r){ vec2 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
${near ? `
// smooth 3D value noise 0..1 from pre-baked tileable 32^3 texture
float vnoise(vec3 p){ return texture(uNoise3,p*(1./32.)).r; }
// surface normal from a height field given in metres (Mikkelsen's surface gradient, screen derivatives)
vec3 bump(vec3 N,float h){ vec3 dx=dFdx(vW),dy=dFdy(vW); vec3 r1=cross(dy,N),r2=cross(N,dx); float det=dot(dx,r1); vec3 g=sign(det)*(dFdx(h)*r1+dFdy(h)*r2); return normalize(abs(det)*N-g+N*1e-12); }
// beads of water: one cap per jittered cell. xy = offset in the bead -1..1, z = cover
vec3 bead(vec2 p,float cell,float px,float dens,int lay){ vec2 g=p/cell,i=floor(g),f=g-i; vec4 hk=texelFetch(uNoise3,ivec3(ivec2(i)&31,lay),0); vec2 h=hk.xy,k=hk.zw; if(k.x>dens) return vec3(0); float r=mix(.10,.36,k.y*k.y); vec2 c=mix(vec2(r),vec2(1.-r),h),d=(f-c)/r; d.x*=1.+.25*(h.x-.5); float l=length(d),e=px/(r*cell); return vec3(d,(1.-smoothstep(1.-e,1.+.3*e,l))*smoothstep(1.6,.5,e)); }
` : ''}
void main(){
  uint key=fKey; int inst=int(key>>12u),id=int(key&4095u);
  vec4 fP=texelFetch(uInst,ivec2(0,inst),0);
  float fd=fP.w; if(uFlat<.5&&abs(fd)<.999){ float n=ign(gl_FragCoord.xy); if(fd>=0.?n>=fd:n<1.+fd) discard; }
  vec4 fQ=texelFetch(uInst,ivec2(1,inst),0);
  vO=sP.xyz; vLP=fP.xyz; vW=qrot(fQ,vO)+vLP;
  if((vW.y-uClipY)*uClipSign<0.) discard;
  vec4 fL=texelFetch(uInst,ivec2(2,inst),0);
  ${near ? 'vR=texelFetch(uInst,ivec2(3,inst),0);' : ''}
  vec3 fN=uHasNear>.5?texelFetch(uInst,ivec2(4,inst),0).rgb:vec3(0);
  vM=ivec3(id&15,(id>>4)&15,id>>8); vLV=clamp(sP.w,0.,1.); vON=sN.xyz; vL=fL; vN=qrot(fQ,vON); float ao1=clamp(sN.w,0.,1.); vB=vec4(qrot(fQ,sB),ao1);
  vAlb=uMats[vM.x]; vMetal=(vM.x==2||vM.x==4||vM.x==5||vM.x==10)?1.:0.; vA=vM.z>0?1.-smoothstep(.035,.17,fL.w):1.; vNear=fN*(1.05-.75*vN.y*vN.y)*(.3+.7*ao1);
  int mat=vM.x,fl=vM.y; vec3 V=uEye-vW; float dist=length(V); V/=dist; vec3 N=normalize(vN); float back=dot(N,V); if(back<0.) N=normalize(N-V*back*1.05);
  vec3 alb=vAlb.rgb; float rough=vAlb.a,metal=vMetal,ao=vB.a,coat=0.,trans=0.; vec3 emit=vec3(0); vec3 lamp=vL.rgb*I;
  ${near ? `
  float px=length(fwidth(vO))*.6+1e-6; vec3 mm=vO*1000.; float top=smoothstep(.35,.7,vON.y); float hgt=0.; float mark=0.,cav=0.,grain=.5;
  int numKind=0; vec2 numT=vec2(0),numGx=vec2(0),numGy=vec2(0);
  if(mat==0){
    vec2 q=mm.xz; vec2 gx=dFdx(q),gy=dFdy(q); float e=px*1000.;
    grain=(e<.5||(fl==0&&top>0.))?vnoise(mm*2.6):.5; if(e<.5) hgt+=(grain-.5)*.000028*smoothstep(.5,.15,e); rough+=(vnoise(mm*.09)-.5)*.10;
    if(fl==0){
      // hatch: number, wordmark, finger latch
      if(top>0.){ vec2 b=vec2(42.,18.5); numKind=1; numT=(q-vec2(0.,1.5))/b+.5; numGx=gx/b; numGy=gy/b;
        vec2 b2=vec2(31.,6.6),c2=(q-vec2(0.,-19.))/b2+.5; mark=wordMask(c2,gx/b2,gy/b2)*.85;
        float l=box(q-vec2(0.,27.5),vec2(9.,3.6),3.5); cav=max(cav,(1.-smoothstep(-e,e,l))*.86); hgt-=.0011*(1.-smoothstep(-1.4,.2,l));
        float tick=min(box(q-vec2(0.,-33.),vec2(.45,3.2),.1),box(vec2(abs(q.x)-1.2,q.y+35.2)*mat2(.707,.707,-.707,.707),vec2(.42,2.1),.1)); mark=max(mark,1.-smoothstep(-e*.5,e*.5,tick)); }
      // side louvres
      float sd=smoothstep(.6,.9,abs(vON.x)); if(sd>0.){ float u=mm.z-6.; float id=clamp(floor(u/7.+.5),-3.,3.); vec2 lq=vec2(u-id*7.+(mm.y+${LAMP_Y}.-82.)*.35,mm.y+${LAMP_Y}.-82.); float l=box(lq,vec2(1.55,6.6),1.5); cav=max(cav,(1.-smoothstep(-e*.8,e*.8,l))*sd); hgt-=.0009*(1.-smoothstep(-1.,.9,l))*sd; }
      // nose: dark window with two position lights
      float nf=smoothstep(.55,.85,-vON.z); if(nf>0.){ vec2 lq=vec2(mm.x,mm.y+${LAMP_Y}.-80.); float l=box(lq,vec2(17.,4.6),4.5),g=(1.-smoothstep(-e*.7,e*.7,l))*nf; alb=mix(alb,vec3(.008),g); rough=mix(rough,.08,g); hgt-=.0005*(1.-smoothstep(-.6,.6,l))*nf;
        vec2 d=vec2(abs(lq.x)-10.,lq.y); emit+=vec3(.55,.62,.7)*exp(-dot(d,d)/2.2)*g*min(1.,vL.w*4.+max(lamp.r,max(lamp.g,lamp.b)))*.9; }
      // tail: charge port
      float tf=smoothstep(.55,.85,vON.z); if(tf>0.){ vec2 lq=vec2(mm.x,mm.y+${LAMP_Y}.-82.); float l=box(lq,vec2(8.5,5.),1.6),r=box(lq,vec2(6.6,3.2),.8); hgt-=.0008*(1.-smoothstep(-.8,.5,l))*tf; float g=(1.-smoothstep(-e*.7,e*.7,l))*tf; alb=mix(alb,vec3(.03),g); cav=max(cav,(1.-smoothstep(-e*.7,e*.7,r))*tf*.9);
        float t=smoothstep(e,-e,length(vec2(abs(lq.x)-3.,lq.y))-1.35); alb=mix(alb,vec3(.5,.36,.12),t*tf*.8); cav*=1.-t*.8; }
    }
    // polymer lets a little of the lamp through near the collar
    trans=fl==1?.05:.012;
  } else if(mat==1){
    // twill weave under clear resin
    vec2 dir=normalize(vec2(sign(mm.x),sign(mm.z))); float u=dot(mm.xz,dir),v=abs(vON.y)>.6?dot(mm.xz,vec2(-dir.y,dir.x)):mm.y; vec2 c=vec2(u,v)/1.05,i=floor(c),f=c-i-.5; float over=step(mod(i.x-i.y,4.),1.5),fa=smoothstep(1.3,.35,px*1000.);
    vec3 W=vec3(dir.x,0.,dir.y),X=normalize(cross(N,W)); vec3 fib=over>.5?W:X; float th=dot(fib,normalize(V+normalize(vec3(-.3,.5,-.8)))); float st2=max(1.-th*th,0.); alb*=1.+fa*(1.5*st2*st2*st2-.7)*.6; N=normalize(N+(over>.5?X*f.y:W*f.x)*.07*fa); rough=mix(.40,.30,fa); coat=1.;
    // white number near the root of the two rear arms, read from behind
    if(vON.y>.6&&dir.y>0.){ vec2 td=dir*sign(dir.x),q=vec2(dot(mm.xz,td)-122.*sign(dir.x),dot(mm.xz,vec2(-td.y,td.x))); vec2 b=vec2(24.,8.4); numKind=2; numT=q/b+.5; numGx=dFdx(q)/b; numGy=dFdy(q)/b; }
  } else if(mat==10||mat==2){
    vec3 R=vec3(sign(mm.x)*${MOTOR.toFixed(1)},0.,sign(mm.z)*${MOTOR.toFixed(1)}),q=mm-R; float r=length(q.xz),a=atan(q.z,q.x);
    if(mat==10){ // open top: six spokes over the windings, averaged once it spins
      float sp=(mm.x*mm.z<0.?1.:-1.)*vR.x; float s=sin((a+sp)*3.),w=.42+.10*(12.4-r)*.3,ee=max(fwidth(a*3.),.02); float k=1.-smoothstep(w-ee,w+ee,abs(s)); float spin=smoothstep(.05,.3,vL.w); k=mix(k,.29,spin); k=max(k,max(smoothstep(11.5-px*900.,11.5+px*900.,r),1.-smoothstep(7.1-px*900.,7.1+px*900.,r)));
      vec3 Vo=V; vec2 deep=q.xz-Vo.xz/max(Vo.y,.25)*4.5; float da=atan(deep.y,deep.x),dr=length(deep); float coil=sqrt(abs(cos(da*6.)))*smoothstep(5.,7.,dr)*smoothstep(12.6,11.2,dr);
      vec3 inner=mix(vec3(.004),vec3(.30,.13,.05),coil*.55); alb=mix(inner,alb,k); metal=mix(coil*.8,1.,k); ao*=mix(.35,1.,k); rough=mix(.5,rough,k); }
    else { rough+=.07*(vnoise(vec3(0.,mm.y*9.,3.))-.5); }
    // turned metal: stretch the highlight around the axis
    hgt+=sin(r*21.)*.000004*smoothstep(.35,.1,px*1000.);
  } else if(mat==3){ float e=px*1000.; if(e<1.4) rough+=(vnoise(mm*1.7)-.5)*.16*smoothstep(1.4,.4,e); if(e<.4) hgt+=(vnoise(mm*3.1)-.5)*.000025*smoothstep(.4,.12,e);
  } else if(mat==5){ N=normalize(N+vec3(0.,(fract(mm.y*2.2)-.5)*1.1,0.)*smoothstep(.4,.12,px*1000.)); alb*=.75;
  } else if(mat==9){ float e=px*1000.; float l=abs(mm.y+${LAMP_Y}.-124.6); hgt-=.0005*(1.-smoothstep(.15,.6,l)); alb*=1.-.6*(1.-smoothstep(.1,.35+e*.5,l)); rough+=(vnoise(mm*.2)-.5)*.1;
  }
  if(numKind>0){
    float nm=numberMask(numT,vR.y,numGx,numGy);
    if(numKind==1){ mark=max(mark,nm)*top*(.90+.10*step(.3,grain)); alb=mix(alb,vec3(.022,.024,.028),mark); rough=mix(rough,.38,mark); }
    else { alb=mix(alb,vec3(.46),nm*.92); rough=mix(rough,.5,nm); coat*=1.-nm; }
  }
  if(hgt!=0.||mat==0||mat==9) N=bump(N,hgt);
  alb*=1.-cav*.96; ao*=1.-cav*.8;
  // damp: a thin film smooths the gloss, beads sit on everything that faces up
  float up=smoothstep(.15,.75,vON.y)*(mat==0||mat==1||mat==9||mat==3?1.:.0)*uDamp*(1.-cav); vec3 beadN=N; float bd=0.;
  if(up>0.&&px<.0011){ vec2 q=vO.xz; float s=vnoise(mm*.045+7.); vec3 b=vec3(0);
    for(int k=0;k<3*uOne;k++){ if(b.z>.01) break; vec2 bp=k==0?q:k==1?mat2(.8,.6,-.6,.8)*q+.31:mat2(.28,.96,-.96,.28)*q+.77; b=bead(bp,k==0?.0052:k==1?.0031:.0088,px,k==0?.42+.4*s:k==1?.5*s+.2:.16*s,k); }
    bd=b.z*up; if(bd>0.){ vec3 X=normalize(cross(vec3(0,1,.01),N)),Z=cross(X,N); float l=min(dot(b.xy,b.xy),1.); beadN=normalize(N*sqrt(1.-l*.82)+(-X*b.x+Z*b.y)*-.92); alb*=mix(1.,.62,bd); } }
  alb*=mix(1.,.82,up*.6); rough=mix(rough,rough*.8,up*.5); if(mat==0||mat==9||mat==3) coat=.55*up;
  ` : `
  if(mat==0) alb=mix(alb,vec3(.03),(1.-smoothstep(.012,.02,abs(vO.x)))*(1.-smoothstep(.006,.012,abs(vO.z+.009)))*step(.6,vON.y)*.55);
  `}
  // light of the evening
  float nv=clamp(dot(N,V),.02,1.); vec3 f0=mix(vec3(.04),alb,metal),dif=alb*(1.-metal); rough=clamp(rough,.06,1.); float a=rough*rough;
  vec3 bent=normalize(mix(vB.xyz,N,.55)); float so=clamp(pow(nv+ao,exp2(-16.*rough-1.))-1.+ao,0.,1.); vec3 R=reflect(-V,N); so*=smoothstep(-.5,.45,dot(R,vB.xyz)+ao*.5);
  vec3 col=dif*envDiff(bent)*ao*uFill+envSpec(R,rough)*envBrdf(f0,rough,nv)*so*sqrt(uFill);
  // its own lamp, just below: a small bright area light. Baked visibility says what the body hides
  vec3 C=vL.rgb*I;
  if(mat!=6&&C.r+C.g+C.b>0.){
    vec3 L=-vO; float d2=dot(L,L),d=sqrt(d2); L/=d; // object space, lamp at the origin
    vec3 ON=normalize(vON); float nl=clamp(dot(ON,L)*.86+.14,0.,1.),hide=vLV; if(vM.z>0){ hide=(1.-.86*smoothstep(.20,.46,vO.y/length(vO.xz)))*.55; }
    float pat=.42+.58*clamp(L.y,0.,1.); C*=pat; vec3 E=C/(d2+.0045)*nl*hide; col+=min(dif*E*.3183,vec3(3.));
    // highlight: view and light in world space
    vec3 Pw=vW-vLP; vec3 lw=normalize(-Pw),H=normalize(lw+V); float nl2=clamp(dot(N,lw),0.,1.),aw=min(1.,a+.016/d); if(nl2>0.) col+=min(F_schlick(f0,max(dot(V,H),0.))*D_ggx(clamp(dot(N,H),0.,1.),aw)*V_smith(nv,nl2,aw)*nl2*C/(d2+.0009)*hide*(a/aw)*(a/aw),vec3(${near ? '14.' : '1.5'}));
    // the lit ground throws light back up while the machine is low
    float hg=max(vLP.y-${FIELD_Y.toFixed(1)},.03); if(vLP.z>6.&&hg<6.){ float dn=.5-.5*N.y; vec3 G=C*.055/((hg+.16)*(hg+.16))*dn*dn*mix(ao,1.,.35); col+=dif*G*.55+envBrdf(f0,rough,nv)*G*.10*smoothstep(.2,-.6,R.y); }
    ${near ? 'if(trans>0.){ float d3=length(vec3(vO.x,(vO.y-.004)*2.2,vO.z)); col+=C*trans*alb*exp(-d3*52.)*9.; }' : ''}
  }
  col+=dif*vNear*.3183;
  ${near ? `if(coat>0.){ vec3 cN=normalize(mix(N,normalize(vN),.8)); float f1=1.-clamp(dot(cN,V),0.,1.),f2=f1*f1,f=.04+.96*f2*f2*f1; col+=envSpec(reflect(-V,cN),.12)*f*so*coat*sqrt(uFill); }
  if(bd>0.){ float bv=clamp(dot(beadN,V),0.,1.),f1=1.-bv,f2=f1*f1,f=.03+.97*f2*f2*f1; vec3 r=reflect(-V,beadN); col=mix(col,col*.72+envSpec(r,.06)*f*1.4*uFill+alb*envDiff(-beadN*vec3(1.,-1.,1.))*.35*uFill,bd); }` : ''}
  if(mat==6){
    // frosted diffuser: brightness follows how close the sight line passes to the three emitters behind it
    vec3 t=vL.rgb; float m=max(t.r,max(t.g,t.b));
    ${near ? 'float rg=vO.y*1000.; float ridge=1.+.11*sin(rg*4.1)*smoothstep(1.,.3,px*1000.);' : 'float ridge=1.;'}
    col=dif*envDiff(bent)*(.35+.65*ao)*.55*uFill*(ridge*.5+.5)+envSpec(R,rough*.7)*envBrdf(vec3(.04),rough,nv)*uFill;
    if(${near ? 'true' : 'm>1e-4'}){
      vec3 oV=normalize(qrot(vec4(-fQ.xyz,fQ.w),uEye-vW)); vec3 cam=vO; float core=0.,wide=0.; const float RD=.034;
      const vec2 EM[3]=vec2[3](vec2(.005968,.003260),vec2(-.005807,.003539),vec2(-.000161,-.006798));
      for(int k=0;k<3*uOne;k++){ vec3 q=vec3(EM[k].x,.0035,EM[k].y)-cam; float b=length(q-oV*dot(q,oV))/RD; core+=exp(-b*b*26.); ${near ? 'if(m>1e-4) ' : ''}wide+=exp(-b*b*5.2); }
      if(m>1e-4){ float nvv=clamp(dot(N,V),0.,1.); float rim=pow(1.-nvv,1.6); vec3 hue=t/(m+1e-5); vec3 deep=pow(hue,vec3(2.5)),hot=mix(hue,vec3(1),.35);
        vec3 e=hot*core*9.5+mix(hue,deep,.35)*wide*1.35*ridge+deep*(.30+.22*(1.-rim))*ridge; col+=e*m; }
      ${near ? 'col*=1.-.55*min(core*.8,1.)*(1.-min(m*8.,1.));' : ''}
    }
  }
  col+=emit;
  if(vM.z>0){ // blade tips are painted pale so a stopped rotor can be seen
    float r=length(vO.xz-vec2(sign(vO.x),sign(vO.z))*${MO.toFixed(4)}); float tip=smoothstep(.0908,.0914,r); col+=tip*(envDiff(bent)*uFill*.24+vNear*.07); }
  if(!(col.r+col.g+col.b<1e3)) col=vec3(0); // a sliver of a triangle can still divide by nothing
  col=haze(col,dist,-V); float al=uFlat>.5?vA*(fd<0.?0.:fd):vA; o=vec4(col*al,al);
}`;

// Rotor disc: exact exposure smear of two blades, from a still blade (tiny sweep) to an even disc (half a turn).
const DVS = `#version 300 es
precision highp float; precision highp int; layout(location=0) in vec3 aD; // xz on the unit disc, rotor
${INST}
uniform mat4 uVP; out vec2 vQ; out vec3 vRW,vW,vO; flat out vec3 vR; flat out vec4 vL; flat out vec4 vN; flat out vec3 vC;
void main(){ int k=int(aD.z); vec3 R=uRot[k]; vec3 p=vec3(R.x+aD.x*.1012,${RY.toFixed(4)}+.0012,R.y+aD.y*.1012); vQ=aD.xy*.1012; vO=p; vW=qrot(iQ,p)+iA.xyz; vN=vec4(qrot(iQ,vec3(0,1,0)),abs(iA.w)); vL=iL; vC=iA.xyz; vRW=qrot(iQ,vec3(aD.x,0.,aD.y));
  vR=vec3(R.z,R.z*(iR.x+float(k+1)*1.13+iR.z*2.7),0.); gl_Position=uVP*vec4(vW,1.); if(iL.w<.03) gl_Position=vec4(2.,2.,2.,1.); }`;
const DFS = `#version 300 es
precision highp float; precision highp samplerCube; in vec2 vQ; in vec3 vRW,vW,vO; flat in vec3 vR; flat in vec4 vL; flat in vec4 vN; flat in vec3 vC; uniform vec3 uEye; uniform float uClipY,uClipSign,uFill; layout(location=0) out vec4 o;
${AIR}${ENV}
const float I=${LAMP_I.toFixed(2)},PI=3.14159265;
float ov(float a,float S,float w){ return max(0.,min(a,w)-max(a-S,0.)); }
void main(){
  if((vW.y-uClipY)*uClipSign<0.) discard; float r=length(vQ),e=fwidth(r); if(r>.1012) discard; float R=r*1000.;
  float t=clamp((R-8.)/92.,0.,1.),c=(11.+13.5*sin(PI*min(1.,pow(t,.62))*.86)*(1.-.18*t)-3.2*t),pt=min(.62,atan(16.55/max(R,12.)));
  float edge=1.-smoothstep(.1-e,.1+e*.4,r); float w=min(c*cos(pt)/max(R,6.),1.5);
  float s=vL.w,S=PI*smoothstep(.02,.46,s); S=max(S,.02);
  // angle behind the leading edge, 0..pi. +spin turns +x toward -z, so the lead grows with -atan
  float th=atan(-vQ.y,vQ.x)*vR.x; float a=mod(vR.y*vR.x-th+w*.36,PI); float soft=.05+.22*smoothstep(.1,.6,s);
  float cov=(ov(a,S,w)+ov(a+PI,S,w))/S; float even=w/PI; cov=mix(cov,even,smoothstep(.30,.62,s));
  cov*=1.+.16*smoothstep(.3,.6,s)*cos(2.*(a-.4)); // a last trace of the blades drifting round
  float solid=1.-smoothstep(.035,.17,s); cov*=1.-solid; cov*=edge;
  vec3 V=uEye-vW; float d=length(V); V/=d; vec3 N=vN.xyz; float nv=dot(N,V),av=abs(nv),a1=1.-av,a2=a1*a1; float al=clamp(cov*(1.+1.4*a2*a1),0.,1.)*.92;
  float tip=smoothstep(.0905-e,.0917+e,r)*smoothstep(.1005,.095,r); vec3 alb=mix(vec3(.030,.032,.036),vec3(.13,.133,.137),tip); vec3 F=nv>0.?N:-N;
  vec3 rad=alb*envDiff(F)*uFill;
  // blades fan their faces around the radius, so a highlight lies along it: a bow tie that stays put while the rotor turns
  vec3 rw=normalize(vRW+1e-6); vec3 G=normalize(vec3(DUSK_DIR.x,.05,DUSK_DIR.z)),H=normalize(G+V); float hr=dot(H,rw),ht=dot(H,N); float f1=1.-clamp(dot(V,H),0.,1.),f2=f1*f1,fr=.05+.95*f2*f2*f1;
  rad+=skyRadiance(G)*fr*exp(-hr*hr/.02)*smoothstep(.2,.8,abs(ht))*1.5; rad+=envSpec(reflect(-V,F),.55)*(.04+.5*a2*a2*a1)*uFill;
  // lamp from below: the body hides it near the hub, the outer rim of the disc catches it
  vec3 C=vL.rgb*I; float dh=length(vO.xz),d2=dh*dh+vO.y*vO.y; float vis=1.-smoothstep(.20,.46,vO.y/dh); float lit=vO.y/sqrt(d2)/d2*(.18+.82*vis)*(nv<0.?1.:.42);
  vec3 L=normalize(vC-vW),H2=normalize(L+V); float h2=dot(H2,rw); rad+=C*lit*(alb*.3183*1.6+.010*exp(-h2*h2/.012));
  float hg=max(vC.y-${FIELD_Y.toFixed(1)},.03); if(vC.z>6.&&hg<6.) rad+=C*alb*.02/((hg+.2)*(hg+.2))*(nv<0.?1.:.5);
  rad=haze(rad,d,-V); al*=vN.w; o=vec4(rad*al,al);
}`;

// Occlusion, bent normal and lamp visibility per vertex, baked on the GPU: shadow maps from many directions, one texel per vertex.
const BAKE_VS = `#version 300 es
layout(location=0) in vec3 aP; uniform mat4 uM; void main(){ gl_Position=uM*vec4(aP,1.); }`;
const NIL_FS = `#version 300 es
precision mediump float; out vec4 o; void main(){ o=vec4(0); }`;
const GATHER_VS = `#version 300 es
precision highp float; precision highp sampler2D; layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; uniform mat4 uM; uniform sampler2D uD; uniform vec3 uDir; uniform float uLamp,uW; uniform vec2 uSize; out vec4 vO;
void main(){ vec3 N=normalize(aN),d=uLamp>.5?normalize(uDir-aP):uDir; float w=max(dot(N,d),0.); vec3 p=aP+N*.0007+d*.0012; vec4 c=uM*vec4(p,1.); vec3 s=c.xyz/c.w*.5+.5; float vis=1.;
  if(c.w>0.&&all(greaterThan(s.xy,vec2(0)))&&all(lessThan(s.xy,vec2(1)))){ vis=0.; vec2 T=vec2(textureSize(uD,0)); for(int k=0;k<4;k++){ vec2 q=s.xy*T-.5+vec2(k&1,k>>1); vis+=.25*step(s.z-(uLamp>.5?.0006:.0),texelFetch(uD,ivec2(clamp(q,vec2(0),T-1.)),0).r); } if(uLamp>.5&&s.z>1.) vis=1.; }
  else if(uLamp>.5) vis=0.;
  vO=uLamp>.5?vec4(vis*uW):vec4(d*w*vis,w*vis)*uW; vec2 t=(vec2(gl_VertexID%int(uSize.x),gl_VertexID/int(uSize.x))+.5)/uSize; gl_Position=vec4(t*2.-1.,0.,1.); gl_PointSize=1.; }`;
const GATHER_FS = `#version 300 es
precision highp float; in vec4 vO; out vec4 o; void main(){ o=vO; }`;

const PACK_FS = `#version 300 es
precision highp float; precision highp sampler2D; uniform sampler2D uA,uB; out vec4 o;
void main(){ ivec2 t=ivec2(gl_FragCoord.xy); vec4 a=texelFetch(uA,t,0); vec3 n=normalize(a.xyz+vec3(0.,1e-5,0.)); n/=abs(n.x)+abs(n.y)+abs(n.z); vec2 e=n.y>=0.?n.xz:(1.-abs(n.zx))*vec2(n.x<0.?-1.:1.,n.z<0.?-1.:1.); o=vec4(e*.5+.5,clamp(a.a,0.,1.),clamp(texelFetch(uB,t,0).r,0.,1.)); }`;

// Is a machine at x, y, z (radius r) inside the view? const see = frustum(frame.viewProj); see(x, y, z)
export function frustum(m) {
  const P = []; for (const [i, s] of [[0, 1], [0, -1], [1, 1], [1, -1], [2, 1]]) { const p = [0, 1, 2, 3].map((k) => m[k * 4 + 3] + s * m[k * 4 + i]), l = Math.hypot(p[0], p[1], p[2]); P.push(p.map((v) => v / l)); }
  return (x, y, z, r = 0.32) => { for (const p of P) if (p[0] * x + p[1] * y + p[2] * z + p[3] < -r) return false; return true; };
}

export async function create(gl, opts = {}) {
  const [K, pn, pm, pd, pz, pg, pk] = await Promise.all([kit(gl, opts), program(gl, VS, FS(true), 'machine near'), program(gl, VS, FS(false), 'machine mid'), program(gl, DVS, DFS, 'rotor disc'), program(gl, BAKE_VS, NIL_FS, 'bake depth'), program(gl, GATHER_VS, GATHER_FS, 'bake gather'), program(gl, FULL_VS, PACK_FS, 'bake pack')]);
  const sent = new Map(); let stamp = 0; // one GPU buffer per instance array, filled once a frame (api.fresh) however many passes read it
  const bindInst = (from) => { for (let k = 0; k < 4; k++) { gl.enableVertexAttribArray(3 + k); gl.vertexAttribPointer(3 + k, 4, gl.FLOAT, false, STRIDE * 4, from * STRIDE * 4 + k * 16); gl.vertexAttribDivisor(3 + k, 1); } };
  const lod = {};
  for (const [name, near, pr] of [['near', true, pn], ['mid', false, pm], ['far', 'far', pm]]) {
    const m = build(near), vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    const vb = (data, loc, fn) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); gl.enableVertexAttribArray(loc); fn(); return b; };
    const bufs = [vb(m.pos, 0, () => gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0)), vb(m.nrm, 1, () => gl.vertexAttribPointer(1, 3, gl.SHORT, true, 8, 0)), vb(m.info, 2, () => gl.vertexAttribIPointer(2, 4, gl.UNSIGNED_BYTE, 0, 0))];
    const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.idx, gl.STATIC_DRAW); bufs.push(ib);
    const type = m.idx instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, size = type === gl.UNSIGNED_INT ? 4 : 2;
    const bb = bake(gl, m, vao, type, size, pz, pg, pk, near === true); bufs.push(bb);
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, bb); gl.enableVertexAttribArray(7); gl.vertexAttribPointer(7, 4, gl.UNSIGNED_BYTE, true, 0, 0); gl.bindVertexArray(null);
    lod[name] = { ...m, vao, bufs, type, size, pr };
  }
  // four octagons around the discs, one per rotor; the shader cuts the circle
  const dv = [], seg = 8, g = 1 / Math.cos(Math.PI / seg), rim = (i, k) => dv.push(Math.cos((i / seg) * 6.28319) * g, Math.sin((i / seg) * 6.28319) * g, k); for (let k = 0; k < 4; k++) for (let i = 1; i < seg - 1; i++) { rim(0, k); rim(i, k); rim(i + 1, k); }
  const dvao = gl.createVertexArray(), dbuf = gl.createBuffer(); gl.bindVertexArray(dvao); gl.bindBuffer(gl.ARRAY_BUFFER, dbuf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(dv), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null);

  // machines from .. to of one array, for the vertex array that is bound
  const upload = (data, to, from = 0, pads = undefined) => {
    let s = sent.get(data); if (!s) {
      const cap = (data.length / STRIDE) | 0, t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, 5, Math.max(1, cap));
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      s = { buf: gl.createBuffer(), tex: t, tArr: new Float32Array(cap * 20), at: -1, n: 0, tAt: -1, tN: 0, pAt: -1, pN: 0 }; sent.set(data, s);
      gl.bindBuffer(gl.ARRAY_BUFFER, s.buf); gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
    } else gl.bindBuffer(gl.ARRAY_BUFFER, s.buf);
    if (s.at !== stamp || to > s.n) { s.at = stamp; s.n = to; gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, to * STRIDE); } bindInst(from);
    if (pads !== undefined) {
      const needP = !!(pads && !pads.empty), fresh = s.tAt !== stamp || to > s.tN, needN = needP && (s.pAt !== stamp || to > s.pN);
      if (fresh || needN) {
        const aF = s.tAt === stamp ? s.tN : 0, aP = s.pAt === stamp ? s.pN : 0;
        const a = fresh && needN ? Math.min(aF, aP) : fresh ? aF : aP;
        const ta = s.tArr;
        for (let i = a; i < to; i++) {
          const o = i * STRIDE, q = i * 20;
          if (i >= aF) for (let k = 0; k < 16; k++) ta[q + k] = data[o + k];
          if (needP && i >= aP) pads.sample(data[o], data[o + 1], data[o + 2], ta, q + 16);
          else if (i >= aF) ta[q + 16] = ta[q + 17] = ta[q + 18] = 0;
        }
        if (fresh) { s.tAt = stamp; s.tN = to; }
        if (needP && needN) { s.pAt = stamp; s.pN = to; }
        gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, s.tex);
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, a, 5, to - a, gl.RGBA, gl.FLOAT, ta, a * 20);
      }
    }
    return s;
  };
  const tex = (unit, target, t, loc) => { if (!loc) return; gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(target, t); gl.uniform1i(loc, unit); };
  const setup = (pr, f, o) => {
    gl.useProgram(pr.p); gl.uniformMatrix4fv(pr.u.uVP, false, o.viewProj || f.viewProj); const e = o.eye || (f.mirrored && f.eye[1] > 0 ? [f.eye[0], -f.eye[1], f.eye[2]] : f.eye); gl.uniform3f(pr.u.uEye, e[0], e[1], e[2]); gl.uniform1f(pr.u.uHour, hour.k);
    gl.uniform1f(pr.u.uClipY, o.clipY ?? (f.mirrored ? 0 : -1e4)); gl.uniform1f(pr.u.uClipSign, 1); gl.uniform1f(pr.u.uFill, o.fill ?? opts.fill ?? FILL); gl.uniform1f(pr.u.uDamp, o.damp ?? 1); gl.uniform3fv(pr.u.uRot, ROT); if (pr.u.uMats) gl.uniform4fv(pr.u.uMats, MATS); gl.uniform1f(pr.u.uFlat, o.flat ? 1 : 0); if (pr.u.uOne) gl.uniform1i(pr.u.uOne, 1);
    tex(0, gl.TEXTURE_CUBE_MAP, K.envS, pr.u.uEnvS); tex(1, gl.TEXTURE_CUBE_MAP, K.envD, pr.u.uEnvD); tex(4, gl.TEXTURE_3D, K.noise3, pr.u.uNoise3);
  };
  let mt = null; // the machines upside down in the wet ground
  const api = {
    lod, mirrorTex: null, fresh() { stamp++; }, // the instance arrays hold a new frame
    // Solid parts, then still or slow blades, of machines from .. from + count. detail 'near' | 'mid' | 'far'. o: {pads: ground.padMap, fill, damp}
    draw(f, data, count, detail = 'near', o = {}, from = 0) {
      if (!count) return; const m = lod[detail], pr = m.pr; gl.bindVertexArray(m.vao); const s = upload(data, from + count, from, o.pads || null); setup(pr, f, o);
      tex(2, gl.TEXTURE_2D, K.atlas, pr.u.uAtlas); tex(3, gl.TEXTURE_2D, s.tex, pr.u.uInst);
      gl.uniform1i(pr.u.uBase, from); gl.uniform1f(pr.u.uHasNear, o.pads && !o.pads.empty ? 1 : 0);
      gl.enable(gl.CULL_FACE); gl.cullFace(f.mirrored || o.flip ? gl.FRONT : gl.BACK); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND);
      gl.drawElementsInstanced(gl.TRIANGLES, m.opaque[1], m.type, 0, count);
      let still = false; for (let i = from; i < from + count && !still; i++) still = data[i * STRIDE + 11] < 0.17;
      if (still) { if (detail === 'far') gl.disable(gl.CULL_FACE); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.drawElementsInstanced(gl.TRIANGLES, m.blades[1], m.type, m.blades[0] * m.size, count); gl.disable(gl.BLEND); }
      gl.disable(gl.CULL_FACE); gl.bindVertexArray(null);
    },
    // Translucent discs. Call after every opaque thing (ground, water) is down. Order between discs does not matter at this opacity.
    drawRotors(f, data, count, o = {}) {
      let from = 0; while (from < count && data[from * STRIDE + 11] < 0.03) from++; if (from === count) return; while (data[count * STRIDE - STRIDE + 11] < 0.03) count--;
      gl.bindVertexArray(dvao); upload(data, count, from); setup(pd, f, o); gl.disable(gl.CULL_FACE); gl.enable(gl.DEPTH_TEST); gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, dv.length / 3, count - from); gl.depthMask(true); gl.disable(gl.BLEND); gl.bindVertexArray(null);
    },
    // Draws machines upside down below the field into a texture that ground.draw() takes as `mirror`. Restores the bound target.
    // Full size and read one mip down, which is its antialiasing; o.scale 0.5 for phones (pass the same number to ground.draw as mirrorScale).
    // sets: [[data, count, 'near'], [data, count, 'mid']]. A blurred reflection needs near detail only for a machine within about 1.6 m.
    // Here fade in put() is a plain opacity, so reflections can dissolve before their radius ends.
    mirror(f, sets, o = {}) {
      const k = o.scale ?? 1, w = Math.max(2, Math.round(f.w * k)), h = Math.max(2, Math.round(f.h * k)), was = gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING), Y = o.plane ?? FIELD_Y;
      if (!mt || mt.w !== w || mt.h !== h) { if (mt) { gl.deleteTexture(mt.tex); gl.deleteRenderbuffer(mt.rb); gl.deleteFramebuffer(mt.fbo); } const levels = Math.min(7, 1 + Math.floor(Math.log2(Math.max(w, h)))); mt = { w, h, tex: gl.createTexture(), rb: gl.createRenderbuffer(), fbo: gl.createFramebuffer() }; gl.bindTexture(gl.TEXTURE_2D, mt.tex); gl.texStorage2D(gl.TEXTURE_2D, levels, gl.RGBA16F, w, h); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.bindRenderbuffer(gl.RENDERBUFFER, mt.rb); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h); gl.bindFramebuffer(gl.FRAMEBUFFER, mt.fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, mt.tex, 0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, mt.rb); }
      gl.bindFramebuffer(gl.FRAMEBUFFER, mt.fbo); gl.viewport(0, 0, w, h); gl.depthMask(true); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      if (sets.some((q) => q[1])) {
        const v = new Float32Array(f.view); for (let r = 0; r < 4; r++) { v[12 + r] += v[4 + r] * 2 * Y; v[4 + r] = -v[4 + r]; }
        const q = { ...o, viewProj: m4.mul(f.proj, v), eye: [f.eye[0], 2 * Y - f.eye[1], f.eye[2]], clipY: Y - 0.002, flip: true, flat: true };
        for (const [data, count, detail] of sets) { api.draw(f, data, count, detail, q); api.drawRotors(f, data, count, q); }
      }
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, mt.tex); gl.generateMipmap(gl.TEXTURE_2D);
      gl.bindFramebuffer(gl.FRAMEBUFFER, was); gl.viewport(0, 0, f.w, f.h); return (api.mirrorTex = mt.tex);
    },
    dispose() {
      for (const m of Object.values(lod)) { m.bufs.forEach((b) => gl.deleteBuffer(b)); gl.deleteVertexArray(m.vao); }
      [pn, pm, pd].forEach((q) => gl.deleteProgram(q.p)); sent.forEach((s) => { gl.deleteBuffer(s.buf); gl.deleteTexture(s.tex); }); gl.deleteBuffer(dbuf); gl.deleteVertexArray(dvao); if (mt) { gl.deleteTexture(mt.tex); gl.deleteRenderbuffer(mt.rb); gl.deleteFramebuffer(mt.fbo); }
    },
  };
  [pz, pg, pk].forEach((q) => gl.deleteProgram(q.p));
  return api;
}

// Returns a vertex buffer: the result goes from texture to buffer without a stop in JavaScript.
function bake(gl, m, vao, type, size, pz, pg, pk, near) {
  const W = 128, H = Math.ceil(m.count / W), S = near ? 768 : 256, dirs = near ? 112 : 64, was = gl.getParameter(gl.FRAMEBUFFER_BINDING);
  const mk = (iw, ih, fmt, filter) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, fmt, iw, ih); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; };
  const bakeTex = mk(W, H, gl.RGBA16F, gl.NEAREST), lampTex = mk(W, H, gl.RGBA16F, gl.NEAREST), depth = mk(S, S, gl.DEPTH_COMPONENT24, gl.NEAREST), fb = [bakeTex, lampTex].map((t) => { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); return f; });
  const df = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, df); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth, 0); gl.drawBuffers([gl.NONE]);
  // everything but the diffuser hides the lamp; the diffuser is the lamp
  const solid = []; let run = null; for (let i = 0; i < m.opaque[1]; i += 3) { const d = m.info[m.idx[i] * 4] === 6; if (!d) { if (!run) solid.push((run = [i, 0])); run[1] += 3; } else run = null; }
  gl.bindVertexArray(vao); gl.disable(gl.CULL_FACE);
  const one = (M, dir, lamp, w) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, df); gl.viewport(0, 0, S, S); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND); gl.clear(gl.DEPTH_BUFFER_BIT); gl.useProgram(pz.p); gl.uniformMatrix4fv(pz.u.uM, false, M);
    if (lamp) solid.forEach(([s, n]) => gl.drawElements(gl.TRIANGLES, n, type, s * size)); else gl.drawElements(gl.TRIANGLES, m.opaque[1], type, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb[lamp ? 1 : 0]); gl.viewport(0, 0, W, H); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.useProgram(pg.p); gl.uniformMatrix4fv(pg.u.uM, false, M); gl.uniform3fv(pg.u.uDir, dir); gl.uniform1f(pg.u.uLamp, lamp ? 1 : 0); gl.uniform1f(pg.u.uW, w); gl.uniform2f(pg.u.uSize, W, H);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, depth); gl.uniform1i(pg.u.uD, 0); gl.drawArrays(gl.POINTS, 0, m.count);
  };
  const R = 0.27, ortho = new Float32Array([1 / R, 0, 0, 0, 0, 1 / R, 0, 0, 0, 0, -1 / (2 * R), 0, 0, 0, -1, 1]);
  for (let i = 0; i < dirs; i++) { const y = 1 - (2 * (i + 0.5)) / dirs, q = Math.sqrt(1 - y * y), a = i * 2.399963, d = [q * Math.cos(a), y, q * Math.sin(a)]; one(m4.mul(ortho, m4.lookAt([d[0] * R * 2, d[1] * R * 2, d[2] * R * 2], [0, 0, 0], Math.abs(d[1]) > 0.98 ? [1, 0, 0] : [0, 1, 0])), d, false, 4 / dirs); }
  const P = m4.perspective(Math.PI / 2, 1, 0.004, 0.6), pts = near ? [[0.02, -0.004, 0.02], [-0.02, -0.004, 0.02], [0.02, -0.004, -0.02], [-0.02, -0.004, -0.02], [0, -0.009, 0]] : [[0, -0.004, 0]];
  for (const e of pts) for (const [d, u] of [[[1, 0, 0], [0, 1, 0]], [[-1, 0, 0], [0, 1, 0]], [[0, 1, 0], [0, 0, 1]], [[0, -1, 0], [0, 0, 1]], [[0, 0, 1], [0, 1, 0]], [[0, 0, -1], [0, 1, 0]]]) one(m4.mul(P, m4.lookAt(e, [e[0] + d[0], e[1] + d[1], e[2] + d[2]], u)), e, true, 1 / pts.length);
  const packTex = mk(W, H, gl.RGBA8, gl.NEAREST), pf = gl.createFramebuffer(), out = gl.createBuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, pf); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, packTex, 0);
  gl.viewport(0, 0, W, H); gl.disable(gl.BLEND); gl.useProgram(pk.p); [bakeTex, lampTex].forEach((t, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); }); gl.uniform1i(pk.u.uA, 0); gl.uniform1i(pk.u.uB, 1); gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.bindBuffer(gl.PIXEL_PACK_BUFFER, out); gl.bufferData(gl.PIXEL_PACK_BUFFER, W * H * 4, gl.STATIC_DRAW); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, 0); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
  gl.bindVertexArray(null); gl.bindFramebuffer(gl.FRAMEBUFFER, was); gl.deleteFramebuffer(df); gl.deleteFramebuffer(pf); fb.forEach((f) => gl.deleteFramebuffer(f)); [depth, bakeTex, lampTex, packTex].forEach((t) => gl.deleteTexture(t)); gl.enable(gl.DEPTH_TEST);
  return out;
}

// The print shop. Takes the site's own picture and its machines and prints them: flat inks that change over in
// halftone, plates that miss each other, painted ground, and swarms that fill in to drawn bodies with an outline.
// All lengths are in thousandths of the picture height, so a 1080 proof and the 4K print look the same.
import { STRIDE } from './site.js';
import { drawnFS } from './drawn.js';
import { createMachine } from './machine.js';
import { program, target, FULL_VS } from '/site/js/parts/gl.js';

const NOISE = `
float h1(vec2 p){ uvec2 q=uvec2(ivec2(floor(p)))*uvec2(1597334673u,3812015801u); uint n=(q.x^q.y)*1597334673u; n^=n>>15; n*=2246822519u; n^=n>>13; return float(n)*(1./4294967295.); }
float vn(vec2 p){ vec2 i=floor(p),f=p-i; f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ return vn(p)*.55+vn(p*2.03+7.1)*.28+vn(p*4.1+3.7)*.17; }`;

// Each machine lays down a soft blot. Where enough of them meet there is a body.
const MASS_VS = `#version 300 es
layout(location=0) in vec4 aPos; layout(location=2) in vec4 aCol;
uniform mat4 uVP,uV; uniform vec2 uRes; uniform float uPx,uGrow,uMin,uHero,uFloor; layout(location=3) in vec4 aVel;
out vec2 q; flat out vec4 c; flat out vec3 v;
void main(){ vec4 p=uVP*vec4(aPos.xyz,1.); float g=smoothstep(.03,.2,aPos.w); if(p.w<1.||g<=0.||aPos.y<uFloor||abs(aVel.w-uHero)<.5){ gl_Position=vec4(2,2,2,1); return; }
  q=vec2(gl_VertexID&1,(gl_VertexID>>1)&1)*2.-1.; float r=max(uMin*uRes.y*.001,uGrow*uPx/p.w); v=(uV*vec4(aPos.xyz,1.)).xyz; c=vec4(aCol.rgb/max(.2,max(aCol.r,max(aCol.g,aCol.b))),g); gl_Position=vec4(p.xy+q*r/uRes*2.*p.w,0.,p.w); }`;
const MASS_FS = `#version 300 es
precision highp float; in vec2 q; flat in vec4 c; flat in vec3 v; layout(location=0) out vec4 a; layout(location=1) out vec4 b;
void main(){ float r=dot(q,q); if(r>1.) discard; float w=(1.-r)*(1.-r)*c.a; a=vec4(c.rgb*w,w); float n=w*exp(v.z*.03); b=vec4(v*n,n); }`;

// The machine itself as a mark on the page: a dab, pulled along its way when it is fast.
const DAB_VS = `#version 300 es
layout(location=0) in vec4 aPos; layout(location=2) in vec4 aCol; layout(location=3) in vec4 aVel;
uniform mat4 uVP; uniform vec2 uRes,uOff; uniform float uPx,uSize,uMin,uMax,uPull,uSeed,uHero,uHeroK,uShake,uHeroMax,uAll; uniform vec3 uRide;
out vec2 q; flat out vec3 c; flat out vec4 k;
float h(float n){ return fract(sin(n*12.9898+uSeed*78.233)*43758.5453); }
void main(){ vec4 p=uVP*vec4(aPos.xyz,1.); float id=aVel.w; bool star=abs(id-uHero)<.5; float g=star?1.:max(uAll,smoothstep(.03,.6,aPos.w)); if(p.w<.4||g<=.02||(star&&uHeroK<=0.)){ gl_Position=vec4(2,2,2,1); return; }
  float u=uRes.y*.001, r=clamp(uSize*uPx/p.w,uMin*u,uMax*u)*(.72+.5*h(id))*sqrt(g); if(star) r=clamp(uSize*uPx/p.w*uHeroK,uMin*u*3.,uHeroMax*u);
  vec4 p0=uVP*vec4(aPos.xyz-(aVel.xyz-uRide)*uPull,1.); vec2 s=p.xy/p.w*.5*uRes,s0=p0.w>.4?p0.xy/p0.w*.5*uRes:s,d=s0-s; float L=min(length(d),uRes.y*.16); vec2 ax=L>.5?normalize(d):vec2(1,0),ay=vec2(-ax.y,ax.x);
  vec2 e=vec2(gl_VertexID&1,(gl_VertexID>>1)&1)*2.-1.; q=vec2(e.x*r*1.3+(e.x*.5+.5)*L,e.y*r*1.3); vec2 at=s+ax*q.x+ay*q.y+(vec2(h(id+3.),h(id+9.))-.5)*uShake*u+uOff*u;
  c=aCol.rgb; k=vec4(r,L,h(id+5.),star?1.:0.); gl_Position=vec4(at/uRes*2.,0.,1.); }`;
const DAB_FS = `#version 300 es
precision highp float; in vec2 q; flat in vec3 c; flat in vec4 k; uniform vec3 uInk,uSpot; uniform float uOwn; out vec4 o; ${NOISE}
void main(){ float t=clamp(q.x/max(k.y,1e-3),0.,1.); vec2 d=vec2(q.x-clamp(q.x,0.,k.y),q.y); float a=atan(d.y,d.x),wob=k.w>.5?.02:mix(.2,.05,clamp(k.x/40.,0.,1.)),r=k.x*(1.-.85*t*step(.5,k.y))*(1.+wob*(.6*sin(a*3.+k.z*20.)+.4*sin(a*5.+k.z*50.))); float e=length(d)-r; float A=1.-smoothstep(-.7,.7,e); if(A<=0.) discard;
  float dry=k.y>k.x*2.?step(.35*t+.12,vn(vec2(q.x*.03/max(k.x*.1,.3),q.y/max(k.x*.16,.5)+k.z*90.))):1.; vec3 own=c/max(.25,max(c.r,max(c.g,c.b))); vec3 ink=k.w>.5?uSpot:mix(uInk,own,uOwn); A*=dry; o=vec4(ink*A,A); }`;

// Kuwahara, 8 half-overlapping sectors on a coarse disc: noise goes, edges stay, and what is left looks laid on with a brush.
const PAINT_FS = `#version 300 es
precision highp float; in vec2 vUv; uniform sampler2D uT; uniform vec2 uPx; uniform float uR,uSeed; out vec4 o; ${NOISE}
void main(){ vec2 g=vUv/uPx; float an=(vn(g*.013+uSeed)-.5)*3.; vec4 m[8]; vec3 s[8]; for(int i=0;i<8;i++){ m[i]=vec4(0); s[i]=vec3(0); }
  float C=cos(an),S=sin(an); for(int j=1;j<=4;j++) for(int i=0;i<16;i++){ float a=(float(i)+.5*float(j&1))*.3926991,r=uR*float(j)*.25; vec2 d=vec2(cos(a),sin(a))*r; vec3 c=texture(uT,vUv+vec2(C*d.x*1.7-S*d.y,S*d.x*1.7+C*d.y)*uPx).rgb; int k=i/2; m[k]+=vec4(c,1); s[k]+=c*c; int l=(k+7)%8; m[l]+=vec4(c,1)*.5; s[l]+=c*c*.5; }
  vec3 z=texture(uT,vUv).rgb; vec4 f=vec4(0); for(int i=0;i<8;i++){ vec3 a=(m[i].rgb+z)/(m[i].a+1.),v=abs((s[i]+z*z)/(m[i].a+1.)-a*a); float w=1./(1.+pow(255.*9.*(v.r+v.g+v.b),4.)); f+=vec4(a,1)*w; } o=vec4(f.rgb/f.a,1.); }`;

const PRINT_FS = `#version 300 es
precision highp float; in vec2 vUv; out vec4 o; ${NOISE}
uniform sampler2D uBg,uMassC,uMassP,uDabs,uSite; uniform vec2 uRes;
uniform vec3 uPal[4],uBody[4],uLine,uSpot; uniform vec2 uOff[3]; uniform vec3 uSun;
uniform vec4 uGate; uniform float uGain,uGamma,uDot,uSeed,uBoil,uKeep,uFill,uLineW,uBodyOwn,uHatch,uWaterY,uWaterHatch,uGrain,uEdge,uReal,uSoft,uBodyDot,uDabK,uTooth,uRim; uniform float uAng;
float u; vec2 px;
mat2 rot(float a){ float c=cos(a),s=sin(a); return mat2(c,-s,s,c); }
float dots(vec2 p,float a,float s){ vec2 q=rot(a)*p/(s*u); q=fract(q)-.5; return clamp(length(q)*1.42,0.,1.); } // 0 in the middle of a dot, 1 in the corners
float lines(vec2 p,float a,float s,float wob){ vec2 q=rot(a)*p/(s*u); q.y+=(vn(vec2(q.x*.12,floor(q.y)*3.1+uSeed*17.))-.5)*wob; return abs(fract(q.y)-.5)*2.; }
float lum(vec3 c){ return dot(c,vec3(.3,.55,.15)); }
vec2 hand(vec2 p){ return p+(vec2(fbm(p/(26.*u)+uSeed*3.7),fbm(p/(26.*u)+31.+uSeed*5.3))-.5)*uBoil*u; }
float tone(vec2 p){ vec2 h=hand(p); if(p.y<uWaterY*uRes.y) h.x+=(vn(vec2(h.x/(60.*u),h.y/(4.*u))+uSeed)-.5)*10.*u; return clamp(pow(lum(texture(uBg,h/uRes).rgb),uGamma)*uGain,0.,1.); }
vec4 mass(vec2 p){ vec2 h=(hand(p)); vec4 m=texture(uMassC,h/uRes); return m; }
float cover(float f,float th,float soft){ return smoothstep(th-soft,th+soft,f); }
void main(){
  u=uRes.y*.001; px=vUv*uRes; float tooth=fbm(px/(1.6*u)+9.), fibre=vn(px/vec2(9.*u,1.1*u)); vec3 col=uPal[0];
  float aa=clamp(1.1/(uDot*u),.02,.4), water=1.-step(uWaterY*uRes.y,px.y+(vn(vec2(px.x/(40.*u),uSeed))-.5)*2.*u);
  // ground: three plates over the stock, each a little off its place, each changing over in dots (lines on the water)
  for(int k=0;k<3;k++){ vec2 p=px+uOff[k]*u; float t=tone(p)*3.-float(k), th=mix(dots(p,uAng+float(k)*.5236,uDot),lines(p,.0,uDot*.9,1.4),water*uWaterHatch); float a=cover(mix(t,clamp((t-.5)*4.+.5,0.,1.),uSoft),th*.96+.02,aa); a*=step(uTooth*.55,tooth+.18*float(2-k)*0.+.12); col=mix(col,uPal[k+1],a); }
  // drawn edges of the ground: city, bridge, hills
  if(uEdge>0.){ float w=1.3*u; float a=tone(px+vec2(w,0)),b=tone(px-vec2(w,0)),c=tone(px+vec2(0,w)),d=tone(px-vec2(0,w)); float e=length(vec2(a-b,c-d)); col=mix(col,uLine,smoothstep(.10,.2,e)*uEdge*(1.-water*.7)*step(.25,tooth)); }
  // bodies
  vec4 M=mass(px); if(uFill>0.){
    float w=M.a, ed=max(fwidth(w),1e-4), in0=smoothstep(uKeep-ed,uKeep+ed,w); vec4 M1=mass(px+uOff[0]*u*1.5); float in1=smoothstep(uKeep-ed,uKeep+ed,M1.a);
    if(in0+in1>0.||w>uKeep*.05){
      vec2 h=hand(px),e=vec2(4.*u,0.); vec4 A=texture(uMassP,(h+e.xy)/uRes),B=texture(uMassP,(h-e.xy)/uRes),C=texture(uMassP,(h+e.yx)/uRes),D=texture(uMassP,(h-e.yx)/uRes); vec3 n=normalize(cross(A.xyz/max(A.w,1e-6)-B.xyz/max(B.w,1e-6),C.xyz/max(C.w,1e-6)-D.xyz/max(D.w,1e-6))+vec3(0,0,1e-4)); if(n.z<0.) n=-n;
      vec3 own=M1.rgb/max(M1.a,1e-4); float warm=smoothstep(-.12,.25,own.r-own.b), s=dot(n,normalize(uSun))*.5+.5; s=clamp(s*.75+warm*.38-.08+.12*(vn(px/(30.*u)+uSeed)-.5),0.,1.);
      vec3 b=uBody[0]; float th=dots(px,uAng+.4,uBodyDot),hz=lines(px,-.9,uBodyDot*.8,1.); float t=s*3.; b=mix(b,uBody[1],cover(t,mix(th,hz,uHatch),aa)); b=mix(b,uBody[2],cover(t-1.,th*.9+.05,aa)); b=mix(b,uBody[3],cover(t-2.,th*.9+.05,aa)); b=mix(b,own*(.35+.65*floor(s*4.)/3.),uBodyOwn);
      col=mix(col,b,in1*uFill*step(uTooth*.4,tooth+.2));
      // rim light on the lit side, then the key line: thick below, thin above, like a loaded brush
      float g=length(vec2(dFdx(w),dFdy(w))), dist=(w-uKeep)/max(g,1e-5)/u, side=clamp(dot(vec2(dFdx(w),dFdy(w))/max(g,1e-6),-normalize(uSun.xy))*.5+.5,0.,1.);
      col=mix(col,uBody[3],uRim*in0*smoothstep(.55,.8,side)*(1.-smoothstep(5.,6.,dist))*uFill);
      float lw=uLineW*mix(1.5,.45,side)*(.65+.7*vn(px/(14.*u)+uSeed*2.)); float ln=(1.-smoothstep(lw-.5,lw+.5,abs(dist)))*step(1e-4,g); col=mix(col,uLine,ln*step(.12,tooth)*uFill);
    } }
  vec4 D=texture(uDabs,vUv); col=mix(col,D.rgb/max(D.a,1e-4),D.a*uDabK*step(uTooth*.25,tooth+.1));
  col*=1.+uGrain*((tooth-.5)*.5+(fibre-.5)*.35); float real=uReal; if(uGate.z>-9e3){ float d=length(px-uGate.xy)/u, k=(uGate.z-d)/uGate.w; if(uGate.w<0.) k=(d-uGate.z)/-uGate.w; k+=(vn(px/(38.*u)+4.)-.5)*.5; real=cover(k*1.2,dots(px,uAng,14.),.06); } col=mix(col,texture(uSite,vUv).rgb,real);
  o=vec4(clamp(col,0.,1.),1.); }`;

export const hex = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16) / 255);
// What every look starts from. Colours: pal, the ground from stock to light; body, a figure from shade to light; line, key line; spot, the one lamp.
export const BASE = {
  pal: ['#0b1030', '#1d2a78', '#e0517a', '#ffd9a0'], body: ['#0e1a5c', '#2b57d9', '#8fd0ff', '#fff4dc'], line: '#070918', spot: '#ff6a13', ink: '#fff4dc',
  gain: 1.5, gamma: 0.62, dot: 9, soft: 0, ang: 0.26, off: [[0, 0], [2.4, -1.2], [-2, 1.6]], boil: 5, keep: 0.8, fill: 1, lineW: 3, bodyOwn: 0, hatch: 0, bodyDot: 9, rim: 1, sun: [-0.5, 0.7, 0.5], waterY: 0, waterHatch: 1, grain: 0.35, edge: 0, tooth: 0.3, real: 0, paint: 7,
  grow: 4, growMin: 3, floor: -5, dabs: 1, own: 0, dabSize: 0.5, dabMin: 1.2, dabMax: 60, pull: 0, shake: 0, all: 0, plates: null, hero: 2, heroMax: 16, gate: null, seed: 0, clean: true,
};

export async function createInk(gl, site, { w, h }) {
  const n = site.n, [pn, pm, pd, pk, pp] = await Promise.all([program(gl, FULL_VS, drawnFS(NOISE), 'drawn'), program(gl, MASS_VS, MASS_FS, 'mass'), program(gl, DAB_VS, DAB_FS, 'dabs'), program(gl, FULL_VS, PAINT_FS, 'paint'), program(gl, FULL_VS, PRINT_FS, 'print')]);
  const machine = await createMachine(gl, { w, h, noise: NOISE });
  const buf = gl.createBuffer(), vao = gl.createVertexArray(), empty = gl.createVertexArray(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, n * STRIDE * 4, gl.DYNAMIC_DRAW);
  gl.bindVertexArray(vao); for (const i of [0, 2, 3]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, STRIDE * 4, i * 16); gl.vertexAttribDivisor(i, 1); } gl.bindVertexArray(null);
  const hw = w >> 1, hh = h >> 1, massC = target(gl, hw, hh), massP = target(gl, hw, hh, { format: gl.RGBA32F }), both = gl.createFramebuffer(), paint = target(gl, hw, hh, { format: gl.RGBA8 }), dabs = target(gl, w, h, { format: gl.RGBA8, samples: 4 }), bg = target(gl, w, h, { format: gl.RGBA8 });
  gl.bindFramebuffer(gl.FRAMEBUFFER, both); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, massC.tex, 0); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, massP.tex, 0); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]); gl.getExtension('EXT_float_blend');
  const tex = (k, t, l) => { gl.activeTexture(gl.TEXTURE0 + k); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(l, k); };
  const src = gl.createFramebuffer(), spare = new Float32Array(n * STRIDE);
  // look.plate: also keep the empty evening, for things drawn on top
  const page = (look, to) => {
      const L = { ...BASE, ...look }, f = site.f, focal = (h / 2) * f.proj[5], c3 = (l, c) => gl.uniform3fv(l, typeof c === 'string' ? hex(c) : c), list = (l, a) => gl.uniform3fv(l, a.flatMap((c) => (typeof c === 'string' ? hex(c) : c)));
      const plate = () => { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, src); gl.framebufferTexture2D(gl.READ_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, site.tex, 0); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, bg.fbo); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST); };
      if (L.real >= 1 && !L.machine && !L.plate) { site.draw(); plate(); } else if (L.clean) { site.draw({ machines: false }); plate(); if (L.real > 0 || L.gate || L.drawn) site.draw(); } else { site.draw(); plate(); }
      gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.bindBuffer(gl.ARRAY_BUFFER, buf); let data = site.inst; if (L.loose < 1) { data = spare; data.set(site.inst); for (let i = 0; i < n; i++) if (site.loose[i]) data[i * STRIDE + 3] *= L.loose; } gl.bufferSubData(gl.ARRAY_BUFFER, 0, data); // loose: the machines that are no part of the name
      // painted ground
      gl.bindVertexArray(empty); gl.disable(gl.BLEND); paint.bind(); gl.useProgram(pk.p); tex(0, bg.tex, pk.u.uT); gl.uniform2f(pk.u.uPx, 1 / w, 1 / h); gl.uniform1f(pk.u.uR, (L.paint * h) / 1000); gl.uniform1f(pk.u.uSeed, L.seed); gl.drawArrays(gl.TRIANGLES, 0, 3);
      // bodies
      gl.bindFramebuffer(gl.FRAMEBUFFER, both); gl.viewport(0, 0, hw, hh); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.useProgram(pm.p); gl.bindVertexArray(vao);
      gl.uniformMatrix4fv(pm.u.uVP, false, f.viewProj); gl.uniformMatrix4fv(pm.u.uV, false, f.view); gl.uniform2f(pm.u.uRes, hw, hh); gl.uniform1f(pm.u.uPx, focal / 2); gl.uniform1f(pm.u.uGrow, L.grow); gl.uniform1f(pm.u.uMin, L.growMin); gl.uniform1f(pm.u.uHero, site.hero); gl.uniform1f(pm.u.uFloor, L.floor); if (L.fill > 0) gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
      if (L.drawn) {
        gl.disable(gl.BLEND); gl.bindVertexArray(empty); gl.bindFramebuffer(gl.FRAMEBUFFER, to); gl.viewport(0, 0, w, h); gl.useProgram(pn.p); const N = pn.u, g = L.gate, q = L.focus || site.project(site.hero, []);
        tex(0, paint.tex, N.uBg); tex(1, massC.tex, N.uMassC); tex(2, massP.tex, N.uMassP); tex(3, bg.tex, N.uRaw); tex(4, site.tex, N.uSite); gl.uniform2f(N.uRes, w, h); gl.uniform2f(N.uFocus, q[0], h - q[1]); gl.uniform4f(N.uGate, ...(g ? [g[0], h - g[1], g[2], g[3]] : [0, 0, -1e4, 1])); gl.uniform3fv(N.uSun, L.sun); if (N.uOwn) gl.uniform1f(N.uOwn, L.own);
        for (const [k, v] of Object.entries({ uSeed: L.seed, uLift: L.lift, uKeep: L.keep, uFill: L.fill, uLineW: L.lineW, uDot: L.dot, uStroke: L.stroke, uLight: L.light, uSplit: L.split, uEdge: L.edge, uBands: L.bands, uWaterY: L.waterY })) if (N[k]) gl.uniform1f(N[k], v);
        gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindVertexArray(null); return;
      }
      // marks
      dabs.bind(); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.useProgram(pd.p); const U = pd.u;
      gl.uniformMatrix4fv(U.uVP, false, f.viewProj); gl.uniform2f(U.uRes, w, h); gl.uniform2f(U.uOff, 0, 0); gl.uniform1f(U.uPx, focal); gl.uniform1f(U.uSize, L.dabSize); gl.uniform1f(U.uMin, L.dabMin); gl.uniform1f(U.uMax, L.dabMax); gl.uniform1f(U.uPull, L.pull); gl.uniform1f(U.uSeed, (L.seed % 97) + 1); gl.uniform1f(U.uShake, L.shake); gl.uniform1f(U.uHero, site.hero); gl.uniform1f(U.uHeroK, L.hero); gl.uniform1f(U.uHeroMax, L.heroMax); gl.uniform3fv(U.uRide, f.ride); c3(U.uInk, L.ink); c3(U.uSpot, L.spot); gl.uniform1f(U.uOwn, L.own);
      gl.uniform1f(U.uAll, L.all);
      // plates: the same machines printed once per ink, each ink dragged its own way: [ink, right, up, pull]
      if (L.dabs > 0) { if (L.plates) { gl.uniform1f(U.uHeroK, 0); for (const [ink, x, y, pull] of L.plates) { c3(U.uInk, ink); gl.uniform2f(U.uOff, x, y); gl.uniform1f(U.uPull, pull); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); } gl.uniform1f(U.uHeroK, L.hero); gl.uniform2f(U.uOff, 0, 0); c3(U.uInk, L.ink); gl.uniform1f(U.uPull, L.pull); } gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); } dabs.resolve(); gl.disable(gl.BLEND);
      // print
      gl.bindVertexArray(empty); gl.bindFramebuffer(gl.FRAMEBUFFER, to); gl.viewport(0, 0, w, h); gl.useProgram(pp.p); const P = pp.u;
      tex(0, paint.tex, P.uBg); tex(1, massC.tex, P.uMassC); tex(2, massP.tex, P.uMassP); tex(3, dabs.tex, P.uDabs); tex(4, site.tex, P.uSite); gl.uniform2f(P.uRes, w, h);
      { const g = L.gate; gl.uniform4f(P.uGate, ...(g ? [g[0], h - g[1], g[2], g[3]] : [0, 0, -1e4, 1])); } list(P.uPal, L.pal); list(P.uBody, L.body); c3(P.uLine, L.line); if (P.uSpot) c3(P.uSpot, L.spot); gl.uniform2fv(P.uOff, L.off.flat()); gl.uniform3fv(P.uSun, L.sun);
      for (const [k, v] of Object.entries({ uGain: L.gain, uGamma: L.gamma, uDot: L.dot, uSeed: L.seed, uBoil: L.boil, uKeep: L.keep, uFill: L.fill, uLineW: L.lineW, uBodyOwn: L.bodyOwn, uHatch: L.hatch, uWaterY: L.waterY, uWaterHatch: L.waterHatch, uGrain: L.grain, uEdge: L.edge, uReal: L.real, uSoft: L.soft, uBodyDot: L.bodyDot, uDabK: L.dabs, uTooth: L.tooth, uAng: L.ang, uRim: L.rim })) if (P[k]) gl.uniform1f(P[k], v);
      gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindVertexArray(null);
  };
  return {
    noise: NOISE, get raw() { return bg.tex; },
    // Print the present moment of the site with a look into the framebuffer to (null: the screen).
    print(look, to = null) { page(look, to); },
    // The one drone, over whatever has been drawn on the ground behind it.
    drone(look, to = null) {
      if (look.machine > 0) machine(site, site.hero, { k: look.machine, seed: look.seed || 0, line: look.machineLine, raw: bg.tex, to });
    },
    // Height of the far shore in the picture, 0 below to 1 above, for waterY.
    horizon() { const V = site.f.viewProj, d = [site.f.look[0] - site.f.eye[0], 0, site.f.look[2] - site.f.eye[2]], l = Math.hypot(d[0], d[2]) || 1, x = site.f.eye[0] + (d[0] / l) * 900, z = site.f.eye[2] + (d[2] / l) * 900; return ((V[1] * x + V[9] * z + V[13]) / (V[3] * x + V[11] * z + V[15])) * 0.5 + 0.5; },
  };
}

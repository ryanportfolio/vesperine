// The picture. One HDR pass (sky, city, water, field, machines, lights), the water's own mirror pass,
// one bloom chain, one tone map. Every light is drawn from the same instance buffer the flight model fills.
import { program, target, FULL_VS } from './parts/gl.js';
import { STRIDE } from './layout.js';

// A light is a 4 cm dome. Close up it covers pixels and its radiance is constant; once it is smaller than a pixel the
// peak falls with the area it covers, as a lens would see it. Around it hangs the glow of the damp air: single
// scattering along the view ray gives radiance proportional to 1 / (distance from ray to light, in metres).
const LIGHT_VS = `#version 300 es
layout(location=0) in vec4 aPos; layout(location=1) in vec4 aAtt; layout(location=2) in vec4 aCol; layout(location=3) in vec4 aVel;
uniform mat4 uVP; uniform vec3 uEye; uniform vec2 uRes; uniform float uPx,uExp,uPower,uSoft,uPart,uGlow,uFine,uNear; uniform vec3 uRide; uniform vec4 uWords[8]; uniform float uWordK[8]; uniform int uWordN; // uWords: boxes with text in them, centre and half size in ndc. part 0: lamp and air glow, 1: lamp only, 2: air glow only
out vec2 vQ; flat out vec3 vC; flat out vec4 vK; flat out float vM;
void main(){
  float gain=aPos.w; if(gain<.002){ gl_Position=vec4(2.,2.,2.,1.); return; }
  vec3 p=aPos.xyz; vec4 c=uVP*vec4(p,1.);
  if(c.w<=.05){ gl_Position=vec4(2.,2.,2.,1.); return; }
  vec3 e=uEye-p; float d=length(e); e/=d;
  if(uPart==0.&&p.z>7.){ gain*=smoothstep(8.,18.,d); if(gain<.002){ gl_Position=vec4(2.,2.,2.,1.); return; } } // the water behind the field cannot mirror a lamp beside the camera, and that lamp is the size of the picture
  float w=c.w, px=.042*uPx/w, close=smoothstep(5.,17.,px*uFine);
  if(close>=1.){ gl_Position=vec4(2.,2.,2.,1.); return; }
  float core=max(px,uSoft), halo=uGlow*min(2.4*uPx/w,uRes.y*.13), R=core*2.4+(uPart==1.?0.:halo);
  vec2 ndc=c.xy/w; vec2 c0pad=vec2(R+uRes.y*.055)/uRes*2.;
  if(abs(ndc.x)>1.+c0pad.x||abs(ndc.y)>1.+c0pad.y){ gl_Position=vec4(2.,2.,2.,1.); return; }
  vec4 c0=uVP*vec4(p-(aVel.xyz-uRide)*uExp,1.);
  vec2 s=ndc*.5*uRes, s0=c0.w>.1?c0.xy/c0.w*.5*uRes:s;
  vec2 dv=s0-s; float L=min(length(dv),uRes.y*.055)*(1.-smoothstep(1.2,3.5,px*uFine))*(1.-.85*uNear); // a lamp close enough to have a body does not smear away from it
  vec2 ax=L>.05?normalize(dv):vec2(1.,0.), ay=vec2(-ax.y,ax.x);
  vec3 up=vec3(aAtt.x,sqrt(max(.05,1.-dot(aAtt.xy,aAtt.xy))),aAtt.y); float ue=smoothstep(.12,.72,dot(up,e));
  // Beside a machine: lamps in the distance step back, small and dim, or the swarm would look like insects round the one that fills the picture.
  float cover=px*px/(core*core), deep=mix(1.,pow(12./max(d,12.),1.2),uNear), a=uPower*pow(cover,.80)/(1.+L/(core*2.4))*mix(1.,.06,smoothstep(.35,3.2,px))*(1.-close)*mix(1.,.20,ue)*deep;
  float fog=exp(-d*.00055);
  vec2 q=vec2(gl_VertexID&1,(gl_VertexID>>1)&1)*2.-1.;
  vQ=vec2(q.x*R+(q.x*.5+.5)*L,q.y*R); vK=vec4(1.15/(core*core),L,1./R,w/uPx);
  vec3 base=aCol.rgb*gain*fog*smoothstep(.12,.5,d);
  float glowK=(1.-.6*uNear*smoothstep(2.6,4.,d))*uPower*.00085/(1.+L*uFine*.05)*mix(1.,.5,ue)*mix(1.,.28,smoothstep(1.,9.,px*uFine))*mix(1.,.45,close);
  if(uPart==2.){
    vC=base*(glowK*(a/max(a,1e-4))); vM=1.;
  } else {
    vM=uPart==1.?0.:glowK/max(a,1e-4);
    vC=base*a;
  }
  for(int i=0;i<uWordN;i++){ vec2 b=max(abs(ndc-uWords[i].xy)-uWords[i].zw,0.)*vec2(uRes.x/uRes.y,1.); vC*=1.-uWordK[i]*(1.-smoothstep(.03,.14,length(b))); }
  gl_Position=c+vec4((ax*vQ.x+ay*vQ.y)/uRes*2.*w,-.12,0.);
}`;
const LIGHT_FS = `#version 300 es
precision highp float; in vec2 vQ; flat in vec3 vC; flat in vec4 vK; flat in float vM; uniform float uPart; out vec4 o;
void main(){
  vec2 d=vec2(vQ.x-clamp(vQ.x,0.,vK.y),vQ.y); float r2=dot(d,d), r=sqrt(r2), t=1.-r*vK.z; if(t<=0.) discard;
  if(uPart==1.){ o=vec4(vC*(exp(-r2*vK.x)*min(1.,t*4.)),0.); return; }
  float b=max(r*vK.w,.02);
  if(uPart==2.){ o=vec4(vC*(t*t/b),0.); return; }
  o=vec4(vC*(exp(-r2*vK.x)+vM/b*t*t),0.);
}`;
// Between the full airframe and a bare point: a flat drawing of the machine in its own plane, arms and rotor rims, lit from under by its lamp.
const BODY_VS = `#version 300 es
layout(location=0) in vec4 aPos; layout(location=1) in vec4 aAtt; layout(location=2) in vec4 aCol;
uniform mat4 uVP; uniform vec3 uEye; uniform vec2 uRes; uniform float uPx,uFar; uniform vec4 uWords[8]; uniform float uWordK[8]; uniform int uWordN; out vec2 vP; flat out vec3 vC; flat out vec3 vK;
void main(){
  float d=distance(aPos.xyz,uEye), px=.42*uPx/d, a=smoothstep(uFar*.70,uFar,d)*smoothstep(1.3,4.,px); if(a<.01){ gl_Position=vec4(2.,2.,2.,1.); return; }
  vec4 c0=uVP*vec4(aPos.xyz,1.); if(c0.w<=.05||abs(c0.x)>c0.w*1.12+.4||abs(c0.y)>c0.w*1.12+.4){ gl_Position=vec4(2.,2.,2.,1.); return; }
  vec2 ndc=c0.xy/c0.w;
  for(int i=0;i<uWordN;i++){ vec2 b=max(abs(ndc-uWords[i].xy)-uWords[i].zw,0.)*vec2(uRes.x/uRes.y,1.); a*=1.-uWordK[i]*(1.-smoothstep(.03,.14,length(b))); } // gives way to words as its lamp does
  if(a<.01){ gl_Position=vec4(2.,2.,2.,1.); return; }
  vec3 up=normalize(vec3(aAtt.x,sqrt(max(.05,1.-dot(aAtt.xy,aAtt.xy))),aAtt.y)); float c=cos(aAtt.z),s=sin(aAtt.z); vec3 x=normalize(cross(vec3(s,0.,c),up)*-1.),z=cross(x,up);
  vec2 q=(vec2(gl_VertexID&1,(gl_VertexID>>1)&1)*2.-1.)*.29; vP=q; float under=smoothstep(-.08,.15,-dot(up,normalize(uEye-aPos.xyz)));
  vC=aCol.rgb*aPos.w*under; vK=vec3(a,1./uPx*d,aAtt.w); gl_Position=uVP*vec4(aPos.xyz+up*.03+x*q.x+z*q.y,1.);
}`;
const BODY_FS = `#version 300 es
precision highp float; in vec2 vP; flat in vec3 vC; flat in vec3 vK; out vec4 o;
void main(){
  vec2 p=abs(vP); float w=vK.y*.8, arm=max(abs(p.x-p.y)*.7071-.009,max(p.x,p.y)-.15), hub=length(vP)-.05, r=length(p-.1485), motor=r-.017, rim=abs(r-.095)-.004;
  float A=1.-smoothstep(-w,w,min(min(arm,hub),motor)); A*=min(1.,.022/w+.25); float R=(1.-smoothstep(-w,w,rim))*.35*min(1.,.012/w)+(1.-smoothstep(-w,w,r-.095))*.07*vK.z;
  float l=dot(vP,vP); vec3 c=vec3(.012,.015,.021)*A+vC*(A*.045/(l+.012)+R*1.3); float k=max(A,R)*vK.x; o=vec4(c*vK.x,k*.85);
}`;
const DOWN_FS = `#version 300 es
precision highp float; in vec2 vUv; uniform sampler2D uT; uniform vec2 uPx; uniform float uFirst; out vec4 o;
vec3 s0(vec2 k){ vec3 c=texture(uT,vUv+k*uPx).rgb; return c/(1.+max(c.r,max(c.g,c.b))*.05); }
void main(){
  if(uFirst>0.){
    vec3 c=s0(vec2(0))*.125; c+=(s0(vec2(-1,-1))+s0(vec2(1,-1))+s0(vec2(-1,1))+s0(vec2(1,1)))*.125;
    c+=(s0(vec2(-2,0))+s0(vec2(2,0))+s0(vec2(0,-2))+s0(vec2(0,2)))*.0625; c+=(s0(vec2(-2,-2))+s0(vec2(2,-2))+s0(vec2(-2,2))+s0(vec2(2,2)))*.03125;
    o=vec4(c,1.); return;
  }
  vec3 c=texture(uT,vUv).rgb*.5+(texture(uT,vUv-uPx).rgb+texture(uT,vUv+vec2(uPx.x,-uPx.y)).rgb+texture(uT,vUv+vec2(-uPx.x,uPx.y)).rgb+texture(uT,vUv+uPx).rgb)*.125;
  o=vec4(c,1.);
}`;
const UP_FS = `#version 300 es
precision highp float; in vec2 vUv; uniform sampler2D uT; uniform vec2 uPx; uniform float uK; out vec4 o;
void main(){ vec2 d=uPx*.5; vec3 c=texture(uT,vUv-d).rgb+texture(uT,vUv+vec2(d.x,-d.y)).rgb+texture(uT,vUv+vec2(-d.x,d.y)).rgb+texture(uT,vUv+d).rgb; o=vec4(c*(uK*.25),1.); }`;
// Tone map, then the page's own needs: up to five soft shades where text sits, fine grain against banding.
const OUT_FS = `#version 300 es
precision highp float; in vec2 vUv; uniform sampler2D uT,uB; uniform float uBloom,uGrain,uExpose; uniform vec3 uVeil; uniform vec4 uShade[5]; uniform float uShadeK[5]; uniform int uShadeN; uniform vec2 uHead,uRes,uInvPad; out vec4 o;
vec3 aces(vec3 x){ x*=.8; return clamp(x*(2.51*x+.03)/(x*(2.43*x+.59)+.14),0.,1.); }
void main(){
  vec3 c=(texture(uT,vUv).rgb+texture(uB,vUv).rgb*uBloom)*uExpose; vec2 p=vec2(vUv.x*uRes.x,(1.-vUv.y)*uRes.y);
  float hold=1.-uHead.y*(1.-smoothstep(uHead.x*.55,uHead.x*1.5,p.y));
  for(int i=0;i<uShadeN;i++){ vec4 r=uShade[i]; vec2 q=max(abs(p-r.xy)-r.zw,0.)*uInvPad; float q2=dot(q,q); if(q2<1.){ float k=1.-smoothstep(0.,1.,sqrt(q2)); hold*=1.-uShadeK[i]*k; } }
  if(hold<.999){ float l=max(c.r,max(c.g,c.b)); c*=mix(1.,1./(1.+l*16.),1.-hold); }
  c=aces(c); c=mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));
  float n=fract(52.9829189*fract(dot(gl_FragCoord.xy+uGrain,vec2(.06711056,.00583715))));
  o=vec4(c+uVeil+(n-.5)/190.,1.); }`; // uVeil is the calm cut: the picture goes down to the page's own night, not to black

export async function createRenderer(gl, { n, samples = 4 }) {
  const [pl, pb, pd, pu, po] = await Promise.all([program(gl, LIGHT_VS, LIGHT_FS, 'lights'), program(gl, BODY_VS, BODY_FS, 'bodies'), program(gl, FULL_VS, DOWN_FS, 'down'), program(gl, FULL_VS, UP_FS, 'up'), program(gl, FULL_VS, OUT_FS, 'out')]);
  const inst = gl.createBuffer(), vao = gl.createVertexArray(), empty = gl.createVertexArray();
  gl.bindBuffer(gl.ARRAY_BUFFER, inst); gl.bufferData(gl.ARRAY_BUFFER, n * STRIDE * 4, gl.DYNAMIC_DRAW);
  gl.bindVertexArray(vao); for (let i = 0; i < 4; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, STRIDE * 4, i * 16); gl.vertexAttribDivisor(i, 1); } gl.bindVertexArray(null);
  let hdr = null, chain = [], w = 0, h = 0, cw = 0, ch = 0;
  const tex = (unit, t, loc) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(loc, unit); };
  const words = { box: new Float32Array(32), k: new Float32Array(8) }, wBox = new Float32Array(32), wK = new Float32Array(8), sBox = new Float32Array(20), sK = new Float32Array(5);
  let glow = 1; const air = { mirrored: false }; // the half-size view the glow is drawn with
  const R = {
    inst, words, bloom: 0.062, power: 30, glow: 1, get w() { return w; }, get h() { return h; },
    // canvas pixels, and the scale the scene is drawn at inside them
    size(W, H, scale) {
      const a = Math.max(2, Math.round(W * scale)), b = Math.max(2, Math.round(H * scale)); cw = W; ch = H; if (a === w && b === h) return; w = a; h = b;
      hdr?.dispose(); chain.forEach((c) => c.dispose()); chain = [];
      hdr = target(gl, w, h, { depth: true, samples, format: gl.R11F_G11F_B10F }); // 4 bytes a sample, not 8; nothing reads its alpha
      for (let i = 1; i <= 7 && h >> i > 6 && w >> i > 0; i++) chain.push(target(gl, w >> i, h >> i, { format: gl.R11F_G11F_B10F }));
    },
    upload(data) { gl.bindBuffer(gl.ARRAY_BUFFER, inst); gl.bufferSubData(gl.ARRAY_BUFFER, 0, data); },
    // The lamps go into the main picture. Their air glow is wide, smooth and overlapping, so it goes into the quarter-size bloom picture
    // instead of 4 samples a pixel here: at takeoff that was the dearest pass of the frame. uFine 2: sizes that shape the glow are still counted in half-size pixels.
    lights(f, exposure, part = f.part ?? (f.mirrored ? 0 : 1), gain = 1, fine = 1) {
      let wn = 0;
      if (!f.mirrored) for (let i = 0; i < 8; i++) if (words.k[i] > 0.01) { const s = i * 4, d = wn * 4; wBox[d] = words.box[s]; wBox[d + 1] = words.box[s + 1]; wBox[d + 2] = words.box[s + 2]; wBox[d + 3] = words.box[s + 3]; wK[wn++] = words.k[i]; }
      gl.useProgram(pl.p); gl.uniformMatrix4fv(pl.u.uVP, false, f.viewProj); gl.uniform3fv(pl.u.uEye, f.eye); gl.uniform2f(pl.u.uRes, f.w, f.h);
      gl.uniform1f(pl.u.uPx, f.focal || (f.h / 2) * f.proj[5]); gl.uniform1f(pl.u.uExp, exposure); gl.uniform3fv(pl.u.uRide, f.ride || [0, 0, 0]); gl.uniform1f(pl.u.uPart, part); gl.uniform1f(pl.u.uGlow, glow); gl.uniform1f(pl.u.uPower, R.power * (f.mirrored ? f.lightGain * 2.4 : part === 2 ? gain / R.bloom : 1)); gl.uniform1f(pl.u.uSoft, f.mirrored ? 0.9 : fine > 1 ? 0.41 : 0.82); gl.uniform1f(pl.u.uFine, fine); gl.uniform1f(pl.u.uNear, f.near || 0); gl.uniform1i(pl.u.uWordN, wn); if (wn) { gl.uniform4fv(pl.u.uWords, wBox); gl.uniform1fv(pl.u.uWordK, wK); }
      gl.bindVertexArray(vao); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); part === 2 ? gl.disable(gl.DEPTH_TEST) : gl.enable(gl.DEPTH_TEST); gl.depthMask(false);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); gl.depthMask(true); gl.disable(gl.BLEND); gl.bindVertexArray(null);
    },
    bodies(f, far) {
      let wn = 0;
      for (let i = 0; i < 8; i++) if (words.k[i] > 0.01) { const s = i * 4, d = wn * 4; wBox[d] = words.box[s]; wBox[d + 1] = words.box[s + 1]; wBox[d + 2] = words.box[s + 2]; wBox[d + 3] = words.box[s + 3]; wK[wn++] = words.k[i]; }
      gl.useProgram(pb.p); gl.uniformMatrix4fv(pb.u.uVP, false, f.viewProj); gl.uniform3fv(pb.u.uEye, f.eye); gl.uniform1f(pb.u.uPx, (f.h / 2) * f.proj[5]); gl.uniform1f(pb.u.uFar, far); gl.uniform2f(pb.u.uRes, f.w, f.h); gl.uniform1i(pb.u.uWordN, wn); if (wn) { gl.uniform4fv(pb.u.uWords, wBox); gl.uniform1fv(pb.u.uWordK, wK); }
      gl.bindVertexArray(vao); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.enable(gl.DEPTH_TEST); gl.depthMask(false); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); gl.depthMask(true); gl.disable(gl.BLEND); gl.bindVertexArray(null);
    },
    begin(t) { t.bind(); gl.clearColor(0, 0, 0, 1); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); },
    beginMain() { R.begin(hdr); },
    finish(time, expose, shades, f, exposure) {
      glow += (R.glow - glow) * 0.03; hdr.resolve(); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.bindVertexArray(empty); gl.useProgram(pd.p);
      chain.forEach((c, i) => { const s = i ? chain[i - 1] : hdr; c.bind(); tex(0, s.tex, pd.u.uT); gl.uniform2f(pd.u.uPx, 1 / s.w, 1 / s.h); gl.uniform1f(pd.u.uFirst, i ? 0 : 1); gl.drawArrays(gl.TRIANGLES, 0, 3); });
      gl.useProgram(pu.p); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      const haze = () => { const k = chain.length > 1 ? 1 : 0, c = chain[k]; c.bind(); air.w = c.w; air.h = c.h; air.viewProj = f.viewProj; air.eye = f.eye; air.ride = f.ride; air.near = f.near; air.focal = (c.h / 2) * f.proj[5]; R.lights(air, exposure, 2, k ? 1 / 0.82 : 1, k ? 2 : 1); gl.bindVertexArray(empty); gl.useProgram(pu.p); gl.enable(gl.BLEND); gl.disable(gl.DEPTH_TEST); };
      for (let i = chain.length - 1; i > 0; i--) { if (i === 1) haze(); chain[i - 1].bind(); tex(0, chain[i].tex, pu.u.uT); gl.uniform2f(pu.u.uPx, 1 / chain[i].w, 1 / chain[i].h); gl.uniform1f(pu.u.uK, 0.82); gl.drawArrays(gl.TRIANGLES, 0, 3); }
      if (chain.length < 2) haze();
      let sn = 0; for (let i = 0; i < 5; i++) if (shades.k[i] >= 0.01) { const s = i * 4, d = sn * 4; sBox[d] = shades.box[s]; sBox[d + 1] = shades.box[s + 1]; sBox[d + 2] = shades.box[s + 2]; sBox[d + 3] = shades.box[s + 3]; sK[sn++] = shades.k[i]; }
      const veil = 1 - Math.pow(Math.max(0, expose), 0.45);
      gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, cw, ch); gl.useProgram(po.p); tex(0, hdr.tex, po.u.uT); tex(1, chain[0].tex, po.u.uB);
      gl.uniform1f(po.u.uBloom, R.bloom); gl.uniform1f(po.u.uGrain, (time * 61) % 97); gl.uniform1f(po.u.uExpose, expose); gl.uniform3f(po.u.uVeil, veil * 0.02, veil * 0.039, veil * 0.078); gl.uniform2f(po.u.uRes, cw, ch); gl.uniform2f(po.u.uInvPad, 1 / (ch * 0.26), 1 / (ch * 0.2)); gl.uniform1i(po.u.uShadeN, sn); if (sn) { gl.uniform4fv(po.u.uShade, sBox); gl.uniform1fv(po.u.uShadeK, sK); } gl.uniform2f(po.u.uHead, shades.head, 0.68); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindVertexArray(null);
    },
    dispose() { hdr?.dispose(); chain.forEach((c) => c.dispose()); [pl, pb, pd, pu, po].forEach((p) => gl.deleteProgram(p.p)); gl.deleteBuffer(inst); gl.deleteVertexArray(vao); gl.deleteVertexArray(empty); },
  };
  return R;
}


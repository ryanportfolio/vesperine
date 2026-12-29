// The one drone, drawn. Its real 3D model is rendered to a sheet of facings, parts and depth; the drawing is made from
// that: ink where one part ends and another begins, flat tones lit by its own lamp, hatching in the turn of the light.
import { build, MOTOR, ROTOR_Y, LAMP_Y, ROTORS } from '/site/js/parts/mesh.js';
import { program, target, FULL_VS } from '/site/js/parts/gl.js';
const VS = `#version 300 es
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in uvec4 aI; uniform mat4 uVP; uniform vec3 uAt; uniform vec4 uQ,uRot; uniform float uSpin,uSeat; uniform vec4 uCrop;
out vec3 vN,vP; out float vD; flat out float vM; vec3 qr(vec4 q,vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
void main(){ vec3 p=aP,n=aN; int r=int(aI.y); if(r>0&&aI.x!=99u){ vec2 m=vec2(r==1||r==4?1.:-1.,r==1||r==2?-1.:1.)*${(MOTOR / 1000).toFixed(4)}; float a=(uSpin+float(r)*1.13+uSeat*2.7)*uRot[r-1],c=cos(a),s=sin(a); p.xz-=m; p.xz=vec2(c*p.x+s*p.z,c*p.z-s*p.x)+m; n.xz=vec2(c*n.x+s*n.z,c*n.z-s*n.x); }
 vN=qr(uQ,n); vP=aP; vM=float(aI.x); gl_Position=uVP*vec4(qr(uQ,p)+uAt,1.); vD=gl_Position.w; gl_Position.xy=gl_Position.xy*uCrop.zw+uCrop.xy*gl_Position.w; }`;
const FS = `#version 300 es
precision highp float; in vec3 vN,vP; in float vD; flat in float vM; layout(location=0) out vec4 a; layout(location=1) out vec4 b; void main(){ vec3 n=normalize(vN); a=vec4(gl_FrontFacing?n:-n,vD); b=vec4(vP,vM+1.); }`;
const DRAW = (NOISE) => `#version 300 es
precision highp float; in vec2 vUv; out vec4 o; ${NOISE} uniform sampler2D uA,uB,uSite,uRaw; uniform vec2 uRes; uniform vec4 uQ,uCrop; uniform float uSeed,uK,uLamp,uLine,uU; float u;
vec3 qr(vec4 q,vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
// pen lines laid over the part, not over the screen: k is where along the part we are, in line spacings
float pen(float k,float along){ k+=(vn(vec2(along*60.,floor(k)*3.7+uSeed*7.))-.5)*.35; float w=fwidth(k); return mix(abs(fract(k)-.5)*2.,.5,smoothstep(.35,.8,w)); }
// x: outline of the whole machine, y: lines inside it, where one part ends or folds
vec2 ink(vec2 p,float ro,float ri){ vec4 a=texture(uA,p/uRes),b=texture(uB,p/uRes); vec2 e=vec2(0.); float in0=step(.5,b.a); for(int i=0;i<12;i++){ float t=float(i)*.5236; vec2 d=vec2(cos(t),sin(t)); e.x=max(e.x,abs(in0-step(.5,texture(uB,(p+d*ro)/uRes).a))); vec2 q=(p+d*ri)/uRes; vec4 c=texture(uA,q),f=texture(uB,q); if(in0*step(.5,f.a)>0.) e.y=max(e.y,max(step(.016,abs(a.w-c.w)),max(step(1.05,length(a.xyz-c.xyz)),step(.5,abs(b.a-f.a))))); } return e; }
void main(){ u=uU; vec2 px=vUv*uRes, h=px+(vec2(fbm(px/(34.*u)+uSeed*3.1),fbm(px/(34.*u)+31.+uSeed*4.7))-.5)*1.5*u; vec4 A=texture(uA,h/uRes),B=texture(uB,h/uRes); float in0=step(.5,B.a);
 vec3 N=A.xyz; if(in0<.5){ float best=0.; for(int i=0;i<12;i++){ float t=float(i)*.5236; vec2 q=(h+vec2(cos(t),sin(t))*uLine*1.7*u)/uRes; vec4 f=texture(uB,q); if(f.a>.5){ B=f; A=texture(uA,q); N+=A.xyz; best=1.; } } if(best<.5) discard; N=normalize(N); }
 float lit=clamp(N.y*.6+.5,0.,1.), wob=.75+.5*vn(px/(40.*u)+uSeed); vec2 e=ink(h,uLine*mix(1.65,.42,lit)*wob*u,uLine*mix(.62,.26,lit)*wob*u); if(in0+e.x<=0.) discard;
 int m=int(B.a-.5); vec3 P=B.xyz,L=-P; float r=length(L); vec3 l=qr(uQ,L/max(r,1e-4)); float warm=(dot(A.xyz,l)*.55+.45)*uLamp/(1.+pow(r/.085,2.))*2.6, sky=clamp(A.y*.5+.5,0.,1.);
 float pale=(m==0||m==10)?1.:(m==6)?1.5:(m==2||m==4||m==9)?.7:.30; vec2 dg=normalize(vec2(P.x<0.?-1.:1.,P.z<0.?-1.:1.)); float arm=dot(P.xz,dg), k=(m==0||m==10)?P.x*150.+P.y*110.+P.z*60.:(m==1)?arm*190.+P.y*120.:(m==2||m==4)?P.y*230.+P.x*60.:P.y*170.+arm*60.; float hz=pen(k,m==0?P.z:P.y), h2=pen(k*.8+P.y*220.,arm);
 vec3 deep=mix(vec3(.026,.034,.090),vec3(.090,.115,.245),pale), mid=mix(vec3(.060,.088,.205),vec3(.270,.360,.580),pale), top=mix(vec3(.150,.205,.390),vec3(.700,.800,.930),pale); float t=sky, aa=.10; vec3 c=mix(deep,mid,smoothstep(-aa,aa,(t-.34)*7.-hz*.9)); c=mix(c,top,smoothstep(-.02,.02,t-.80-(vn(P.xz*70.)-.5)*.03));
 vec3 ember=mix(vec3(.300,.075,.050),vec3(.520,.160,.065),pale), fire=mix(vec3(.800,.290,.065),vec3(1.,.540,.150),pale), hot=vec3(1.,.850,.520); c=mix(c,ember,smoothstep(-aa,aa,(warm-.20)*8.-h2*.9)); c=mix(c,fire,smoothstep(-.04,.04,warm-.62)); c=mix(c,hot,smoothstep(-.05,.05,warm-1.35)); if(m==6||m==12) c=mix(c,mix(vec3(1.,.80,.45),vec3(1.,.95,.80),smoothstep(-.036,-.004,P.y)),uLamp);
 float edge=max(e.x*in0,e.y); vec2 st=(vUv*2.-1.-uCrop.xy)/uCrop.zw*.5+.5; vec3 li=max(texture(uSite,st).rgb-texture(uRaw,st).rgb,0.); c=mix(c,vec3(.010,.013,.040),max(e.y*(m==6?.35:.92),in0<.5?1.:0.)); c=1.-(1.-c)*(1.-li*(m==6?.5:.18));
 float gone=smoothstep(-.1,.1,uK*1.4-.2-hz), al=gone; o=vec4(c*al,al); }`;
// what a turning rotor looks like to someone with a pen: a few quick strokes along its circle
const ARC_VS = `#version 300 es
layout(location=0) in vec4 aP; uniform mat4 uVP; uniform vec3 uAt; uniform vec4 uQ; uniform float uA,uJ,uAsp,uFoc; uniform vec4 uCrop; out float vT; flat out float vR; vec3 qr(vec4 q,vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
float h(float n){ return fract(sin(n*91.7+uJ*17.3)*43758.5); }
void main(){ int id=int(aP.w); int k=id/4, j=id&3; float f=float(k*4+j), sx=(k==0||k==3)?1.:-1., sz=(k==0||k==1)?-1.:1., sp=(k==0||k==3)?1.:-1.; float r=mix(.052,.099,h(f)), a=(uA+h(f+40.)*6.283+aP.x*mix(1.1,2.5,h(f+9.)))*sp; vec3 p=vec3(sx*${(MOTOR / 1000).toFixed(4)}+cos(a)*r,${((ROTOR_Y - LAMP_Y) / 1000).toFixed(4)},sz*${(MOTOR / 1000).toFixed(4)}+sin(a)*r); vT=aP.x; vR=h(f+3.); gl_Position=uVP*vec4(qr(uQ,p)+uAt,1.); { vec4 e=uVP*vec4(qr(uQ,p+vec3(-sin(a),0.,cos(a))*.002)+uAt,1.); vec2 d=(e.xy/e.w-gl_Position.xy/gl_Position.w)*vec2(uAsp,1.); d=length(d)>1e-7?normalize(d):vec2(1.,0.); gl_Position.xy+=vec2(-d.y/uAsp,d.x)*(aP.y-.5)*.0052*uFoc*sin(3.1416*aP.x); } gl_Position.xy=gl_Position.xy*uCrop.zw+uCrop.xy*gl_Position.w; }`;
const ARC_FS = `#version 300 es
precision highp float; in float vT; flat in float vR; uniform float uK; out vec4 o; void main(){ float a=uK*smoothstep(0.,.05,vT)*smoothstep(1.,.93,vT)*mix(.55,1.,vR); o=vec4(mix(vec3(.62,.78,1.),vec3(1.,.90,.72),vR)*a,a); }`;

export async function createMachine(gl, { w, h, noise }) {
  const [po, pg, pd, pa] = await Promise.all([program(gl, `#version 300 es
uniform vec4 uCrop; out vec2 u; void main(){ vec2 c=vec2(gl_VertexID&1,(gl_VertexID>>1)&1); u=c; gl_Position=vec4((c*2.-1.-uCrop.xy)/uCrop.zw,0.,1.); }`, `#version 300 es
precision highp float; in vec2 u; uniform sampler2D uT; uniform float uW; out vec4 o; void main(){ vec2 d=fwidth(u)*.25; o=uW*(texture(uT,u+d)+texture(uT,u-d)+texture(uT,u+vec2(d.x,-d.y))+texture(uT,u+vec2(-d.x,d.y)))*.25; }`, 'machine over'), program(gl, VS, FS, 'machine sheet'), program(gl, FULL_VS, DRAW(noise), 'machine drawing'), program(gl, ARC_VS, ARC_FS, 'rotor strokes')]), m = build(true), vao = gl.createVertexArray(), empty = gl.createVertexArray();
  const buf = (data, loc, set) => { gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); gl.enableVertexAttribArray(loc); set(); };
  gl.bindVertexArray(vao); buf(m.pos, 0, () => gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0)); buf(m.nrm, 1, () => gl.vertexAttribPointer(1, 3, gl.SHORT, true, 8, 0)); buf(m.info, 2, () => gl.vertexAttribIPointer(2, 4, gl.UNSIGNED_BYTE, 0, 0));
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.idx, gl.STATIC_DRAW); const type = m.idx instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, wide = type === gl.UNSIGNED_INT ? 4 : 2;
  const av = [], arcs = gl.createVertexArray(); for (let id = 0; id < 16; id++) for (let i = 0; i < 28; i++) for (const [a, b] of [[i, 0], [i, 1], [i + 1, 0], [i + 1, 0], [i, 1], [i + 1, 1]]) av.push(a / 28, b, 0, id);
  gl.bindVertexArray(arcs); buf(new Float32Array(av), 0, () => gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0)); gl.bindVertexArray(null);
  const A = target(gl, w, h, { format: gl.RGBA16F, filter: gl.NEAREST }), B = target(gl, w, h, { format: gl.RGBA16F, filter: gl.NEAREST }), sheet = target(gl, w, h, { format: gl.RGBA8 }), sum = target(gl, w, h, { format: gl.RGBA16F }), whole = [0, 0, 1, 1], fbo = gl.createFramebuffer(), depth = gl.createRenderbuffer();
  gl.bindRenderbuffer(gl.RENDERBUFFER, depth); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, A.tex, 0); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, B.tex, 0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
  const tex = (k, t, l) => { gl.activeTexture(gl.TEXTURE0 + k); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(l, k); };
  let size = 1; const crop = [0, 0, 1, 1]; // middle and size of the part of the picture the sheets hold
  // Draw machine i of the site over what is in the framebuffer to. k: how far it is drawn, 0 to 1. raw: the evening without machines.
  return (site, i, { k, seed, line = 2.1, raw, to = null }) => {
    const I = site.inst, o = i * 16, f = site.f, ux = I[o + 4], uz = I[o + 5], uy = Math.sqrt(Math.max(0, 1 - ux * ux - uz * uz)), s = Math.sqrt(2 * (1 + uy)), tx = uz / s, tz = -ux / s, tw = s / 2, hh = I[o + 6] / 2, sy = Math.sin(hh), cy = Math.cos(hh);
    const Q = [tx * cy - tz * sy, tw * sy, tz * cy + tx * sy, tw * cy], at = [I[o], I[o + 1], I[o + 2]], spin = I[o + 7], still = spin < 0.42;
    { let x0 = 9, x1 = -9, y0 = 9, y1 = -9; const V = f.viewProj; for (let q = 0; q < 8; q++) { const X = at[0] + (q & 1 ? 0.34 : -0.34), Y = at[1] + (q & 2 ? 0.13 : -0.06), Z = at[2] + (q & 4 ? 0.34 : -0.34), c = Math.max(0.05, V[3] * X + V[7] * Y + V[11] * Z + V[15]), x = (V[0] * X + V[4] * Y + V[8] * Z + V[12]) / c, y = (V[1] * X + V[5] * Y + V[9] * Z + V[13]) / c; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      size = (Math.max(x1 - x0, (y1 - y0) * 1.6) / 2) * 0.8; const sc = Math.max(1, Math.min(3, 2 / Math.max(0.02, x1 - x0, y1 - y0))); crop[2] = crop[3] = sc; crop[0] = -sc * Math.max(-1 + 1 / sc, Math.min(1 - 1 / sc, (x0 + x1) / 2)); crop[1] = -sc * Math.max(-1 + 1 / sc, Math.min(1 - 1 / sc, (y0 + y1) / 2)); }
    { const q = Math.max(0, Math.min(1, (size - 0.07) / 0.05)); k *= q * q * (3 - 2 * q); line *= Math.min(1, 0.45 + size * 1.9); } if (k <= 0) return;
    const mid = [crop[0], crop[1]], times = crop[2] < 2 ? 4 : 1; sum.bind(); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); 
    for (let q = 0; q < times; q++) { if (times > 1) { crop[0] = mid[0] + ([-0.125, 0.375, -0.375, 0.125][q] * 2) / w; crop[1] = mid[1] + ([-0.375, -0.125, 0.125, 0.375][q] * 2) / h; }
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.viewport(0, 0, w, h); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.useProgram(pg.p); gl.bindVertexArray(vao);
    gl.uniformMatrix4fv(pg.u.uVP, false, f.viewProj); gl.uniform4fv(pg.u.uCrop, crop); gl.uniform3fv(pg.u.uAt, at); gl.uniform4fv(pg.u.uQ, Q); gl.uniform4f(pg.u.uRot, ...ROTORS.map((r) => r[2])); gl.uniform1f(pg.u.uSpin, I[o + 11]); gl.uniform1f(pg.u.uSeat, ((i + 1) * 0.61803) % 1); gl.drawElements(gl.TRIANGLES, m.opaque[1], type, 0); if (still) gl.drawElements(gl.TRIANGLES, m.blades[1], type, m.blades[0] * wide);
    gl.disable(gl.DEPTH_TEST); sheet.bind(); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.bindVertexArray(empty); gl.useProgram(pd.p); const U = pd.u;
    tex(0, A.tex, U.uA); tex(1, B.tex, U.uB); tex(2, site.tex, U.uSite); tex(3, raw, U.uRaw); gl.uniform2f(U.uRes, w, h); gl.uniform4fv(U.uQ, Q); gl.uniform1f(U.uSeed, seed); gl.uniform1f(U.uK, k); gl.uniform1f(U.uLamp, Math.min(1, I[o + 3])); gl.uniform1f(U.uLine, line); gl.uniform4fv(U.uCrop, crop); gl.uniform1f(U.uU, (h / 1000) * crop[2]); gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (spin > 0.08) { gl.useProgram(pa.p); gl.bindVertexArray(arcs); gl.uniformMatrix4fv(pa.u.uVP, false, f.viewProj); gl.uniform4fv(pa.u.uCrop, crop); gl.uniform3fv(pa.u.uAt, at); gl.uniform4fv(pa.u.uQ, Q); gl.uniform1f(pa.u.uAsp, w / h); gl.uniform1f(pa.u.uFoc, f.proj[5]); gl.uniform1f(pa.u.uA, seed * 2.4); gl.uniform1f(pa.u.uJ, seed % 7); gl.uniform1f(pa.u.uK, k * Math.min(1, (spin - 0.08) * 4)); gl.drawArrays(gl.TRIANGLES, 0, 16 * 28 * 6); }
    sum.bind(); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.useProgram(po.p); gl.bindVertexArray(empty); tex(0, sheet.tex, po.u.uT); gl.uniform4fv(po.u.uCrop, crop); gl.uniform1f(po.u.uW, 1 / times); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.disable(gl.BLEND); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, to); gl.viewport(0, 0, w, h); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.useProgram(po.p); gl.bindVertexArray(empty); tex(0, sum.tex, po.u.uT); gl.uniform4fv(po.u.uCrop, whole); gl.uniform1f(po.u.uW, 1); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.disable(gl.BLEND); gl.bindVertexArray(null);
  };
}

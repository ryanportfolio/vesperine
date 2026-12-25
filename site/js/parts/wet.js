// The field after rain: where the water stands, what the years have left on the concrete, and what the water mirrors.
// const wet = await createWet(gl, { hero: [x, z], small }); wet.map goes into the field's shader; wet.mirror(frame, night, lights, level) before the main picture.
// Published techniques followed (own code): planar reflection with a mirrored camera; streaks from an upright blur of that picture.
import { program, target, FULL_VS, m4 } from './gl.js';
import { HASH, FIELD_Y } from './kit.js';

export const AREA = [-90, 6, 180, 169]; // the field: corner x, z and size in metres

// One picture of the whole field, nothing in it repeats. r: how high water would stand (0.5 is the surface), g: stains and rubber (0.5 is clean), b: sealed cracks as a distance, a: wear of the paint
const MAP_FS = `#version 300 es
precision highp float; in vec2 vUv; uniform vec2 uHero; uniform int uOne; out vec4 o; // uOne is 1, so that the compiler does not unroll the loops
${HASH}
vec2 h2(vec2 p,uint s){ return hash2(ivec2(floor(p)),s); }
float n2(vec2 p,uint s){ vec2 i=floor(p),f=p-i; f=f*f*(3.-2.*f); return mix(mix(h2(i,s).x,h2(i+vec2(1,0),s).x,f.x),mix(h2(i+vec2(0,1),s).x,h2(i+vec2(1,1),s).x,f.x),f.y); }
float fbm(vec2 p,int n,uint s){ float a=.5,v=0.,t=0.; for(int i=0;i<n*uOne;i++){ v+=a*n2(p,s+uint(i)); t+=a; a*=.5; p=mat2(.8,.6,-.6,.8)*p*2.03+7.1; } return v/t; }
// two wheel tracks round a centre, far away for an almost straight run. x: rubber, y: the rut they have worn
vec2 tracks(vec2 p,vec2 c,float R,float from,float to,float w,uint s){ vec2 d=p-c; float r=length(d)-R,a=atan(d.y,d.x),on=smoothstep(from,from+.06,a)*smoothstep(to,to-.06,a); r+=.10*(n2(vec2(a*R*.13,3.),s)-.5); float k=abs(abs(r)-.82);
  return on*vec2(smoothstep(w,w*.55,k)*(.35+.65*n2(vec2(a*R*.35,r*9.),s+3u)),exp(-k*k/.10)); }
void main(){
  vec2 p=vec2(${AREA[0]}.,${AREA[1]}.)+vUv*vec2(${AREA[2]}.,${AREA[3]}.);
  vec2 q=p+3.4*(vec2(fbm(p/6.,3,11u),fbm(p/6.+31.,3,17u))-.5);
  // the ground: long swells, dips, slabs that have settled a little askew
  float h=.62*(fbm(q/17.,4,3u)-.5)+.40*(fbm(q/5.2+9.,4,23u)-.5);
  vec2 sl=p/4.+vec2(0.,-.25),si=floor(sl),sf=sl-si-.5,a=h2(si,41u),b=h2(si,43u); h+=(a.x-.5)*.055+dot(sf,b-.5)*.10;
  vec2 t=vec2(0); // the van that brings the machines, and the fork lift
  t=max(t,tracks(p,vec2(-420.,96.),437.,-.30,.30,.13,51u)); t=max(t,tracks(p,vec2(380.,70.),402.,2.90,3.5,.12,53u)*.8); t=max(t,tracks(p,vec2(30.,190.),46.,-2.6,-1.2,.11,57u)); t=max(t,tracks(p,vec2(-52.,150.),24.,-1.5,.9,.12,59u)*.9); t=max(t,tracks(p,vec2(24.,36.),13.,-.4,2.2,.10,61u)*.9); t=max(t,tracks(p,vec2(-30.,28.),17.,.2,2.9,.10,67u)*.7);
  h-=.085*t.y*(.4+.6*fbm(p/9.,2,71u));
  // the amber machine's pad has a puddle beside it: in front of the lens, open to the city
  vec2 e=(q-uHero-vec2(-.5,-2.6))/vec2(2.3,3.1); h-=.24*exp(-dot(e,e)); e=(q-uHero-vec2(-1.15,.75))/vec2(.75,.5); h-=.22*exp(-dot(e,e)); e=(p-uHero-vec2(.35,.55))/vec2(1.0,1.35); h+=.26*exp(-dot(e,e));
  h-=.055*smoothstep(78.,100.,p.y)*smoothstep(172.,150.,p.y)*smoothstep(75.,45.,abs(p.x)); // more of it where the whole swarm is mirrored
  float water=.5-(h+.055)*1.6;
  // stains: rain runs, oil under the vans, slabs of another year, a few cast again
  float g=.5+.30*(fbm(q/8.+3.,5,83u)-.5)+.26*(fbm(p/1.5,3,89u)-.5)+(a.y-.5)*.12; if(h2(si,97u).x>.955) g+=.10; if(h2(si,101u).x<.03) g-=.13;
  vec2 oc=floor(p/7.); for(int y=-1;y<=uOne;y++) for(int x=-1;x<=uOne;x++){ vec2 c=oc+vec2(x,y),k=h2(c,107u),z=h2(c,109u); if(z.x>.33) continue; float r=length(p-(c+k)*7.+.25*(vec2(n2(p*2.1,113u),n2(p*2.1+9.,113u))-.5))/(.12+.42*z.y); g-=.17*smoothstep(1.,.5,r); }
  g-=.21*t.x;
  // cracks, run full of tar: borders between uneven cells, only in some places
  vec2 cp=(p+1.6*(vec2(fbm(p/2.6,3,127u),fbm(p/2.6+5.,3,131u))-.5))/11.,ci=floor(cp),cf=cp-ci; float d1=9.,d2=9.; vec2 id=vec2(0); for(int y=-1;y<=uOne;y++) for(int x=-1;x<=uOne;x++){ vec2 c=vec2(x,y),k=c+h2(ci+c,137u)-cf; float d=length(k); if(d<d1){ d2=d1; d1=d; id=ci+c; } else if(d<d2) d2=d; }
  float crack=(d2-d1)*11.*.5; crack+=step(.55,n2(p/13.+4.,139u))<.5?1.:0.;
  float wear=fbm(p/2.2+13.,5,149u);
  o=vec4(clamp(water,0.,1.),clamp(g,0.,1.),clamp(crack*2.,0.,1.),clamp((wear-.5)*1.9+.5,0.,1.));
}`;

// The mirrored picture drawn out upright, as rough wet concrete shows it. Two steps: a short tail, then a long one with the short one in it.
const RUN_FS = `#version 300 es
precision highp float; in vec2 vUv; uniform sampler2D uT; uniform vec3 uStep; out vec4 o; // step sideways, upright, share of the sharp part kept
void main(){ vec3 c=vec3(0); float w=0.; for(int i=-5;i<=5;i++){ float g=exp(-float(i*i)*.11); vec3 a=texture(uT,vUv+vec2(uStep.x*(float(i&1)*2.-1.),uStep.y*float(i))).rgb; c+=g*a; w+=g; } c/=w; o=vec4(mix(c,texture(uT,vUv).rgb,uStep.z),1.); }`;

export async function createWet(gl, { hero = [0, 50], small = false, aniso = null } = {}) {
  const [pm, pr] = await Promise.all([program(gl, FULL_VS, MAP_FS, 'field map'), program(gl, FULL_VS, RUN_FS, 'field streaks upright')]);
  const S = small ? 1024 : 2048, map = gl.createTexture(), vao = gl.createVertexArray(), fbo = gl.createFramebuffer(), was = gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, map); gl.texStorage2D(gl.TEXTURE_2D, small ? 11 : 12, gl.RGBA8, S, S);
  for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, small ? 4 : 8);
  gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.bindVertexArray(vao); gl.useProgram(pm.p); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, map, 0); gl.viewport(0, 0, S, S);
  gl.uniform1i(pm.u.uOne, 1); gl.uniform2f(pm.u.uHero, hero[0], hero[1]); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindFramebuffer(gl.FRAMEBUFFER, was); gl.bindVertexArray(null); gl.generateMipmap(gl.TEXTURE_2D); gl.deleteFramebuffer(fbo); gl.deleteProgram(pm.p);

  let T = null; const drop = () => { T?.forEach((t) => t.dispose()); T = null; }, view = new Float32Array(16);
  const api = {
    map, tex: null, run: null, top: 1,
    // The evening as the field's water sees it: city, sky, the city's lamps, the swarm. Same lens as the main picture, turned over at the height of the field, so the field reads it at its own pixel.
    // Only the rows the field covers are drawn. level (engine.js) takes away size first, then the city.
    mirror(f, night, lights, level = 0) {
      api.tex = null; const Y = FIELD_Y; if (f.eye[1] <= Y + 0.02) return;
      const V = f.viewProj; let top = -1; for (const x of [AREA[0], AREA[0] + AREA[2]]) { const w = V[3] * x + V[7] * Y + V[11] * AREA[1] + V[15]; if (w < 0.1) { top = 1; break; } top = Math.max(top, (V[1] * x + V[5] * Y + V[9] * AREA[1] + V[13]) / w); }
      top = Math.min(1, (top + 1) / 2 + 0.065); /* more rows than are read: the blur reaches past them */ if (top <= 0.02) return;
      const k = level > 2 ? 0.4 : 0.5, w = Math.max(8, Math.round(f.w * k)), h = Math.max(8, Math.round(f.h * k)), F = gl.R11F_G11F_B10F, prev = gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING);
      if (!T || T[0].w !== w || T[0].h !== h) { drop(); T = [target(gl, w, h, { depth: true, format: F }), target(gl, w >> 1, h >> 1, { format: F }), target(gl, w >> 1, h >> 2, { format: F })]; }
      view.set(f.view); for (let r = 0; r < 4; r++) { view[12 + r] += view[4 + r] * 2 * Y; view[4 + r] = -view[4 + r]; }
      const m = { ...f, view, viewProj: m4.mul(f.proj, view), eye: [f.eye[0], 2 * Y - f.eye[1], f.eye[2]], w, h, mirrored: true, part: 1, lightGain: 2.1 / 2.4 }; // a lamp's own light is cut off by the picture long before its size is; this gives some of it back
      const cut = (t) => gl.scissor(0, 0, t.w, Math.min(t.h, Math.ceil(t.h * top))); gl.enable(gl.SCISSOR_TEST);
      T[0].bind(); cut(T[0]); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND); gl.clear(gl.DEPTH_BUFFER_BIT); if (level < 4) night.city(m); night.sky(m); night.lights(m); lights(m);
      gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.useProgram(pr.p); gl.bindVertexArray(vao); gl.activeTexture(gl.TEXTURE0); gl.uniform1i(pr.u.uT, 0);
      const run = (from, to, x, y, keep) => { to.bind(); cut(to); gl.bindTexture(gl.TEXTURE_2D, from.tex); gl.uniform3f(pr.u.uStep, x / f.w, y / 1080, keep); gl.drawArrays(gl.TRIANGLES, 0, 3); }; // steps upright are shares of the picture, whatever its size
      run(T[0], T[1], 0.6, 2.4, 0); run(T[1], T[2], 1.2, 7, 0.3);
      gl.disable(gl.SCISSOR_TEST); gl.enable(gl.DEPTH_TEST); gl.bindVertexArray(null); gl.bindFramebuffer(gl.FRAMEBUFFER, prev); gl.viewport(0, 0, f.w, f.h); api.tex = T[0].tex; api.run = T[2].tex; api.top = top < 1 ? top - 0.045 : 1;
    },
    dispose() { drop(); gl.deleteTexture(map); gl.deleteProgram(pr.p); gl.deleteVertexArray(vao); },
  };
  return api;
}

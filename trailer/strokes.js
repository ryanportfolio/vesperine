// Brush strokes along the ways the machines really fly: water thrown up, seeds torn off, wind made visible. One machine in
// several carries a stroke; it starts thin behind the machine, swells, and ends at its lamp.
import { program, target } from '/site/js/parts/gl.js';
import { STRIDE } from './site.js';
const SEG = 14;
const VS = (NOISE) => `#version 300 es
layout(location=0) in vec4 aPos; layout(location=2) in vec4 aCol; layout(location=3) in vec4 aVel; layout(location=1) in vec2 aT;
uniform mat4 uVP; uniform vec3 uEye; uniform vec2 uRes; uniform float uPull,uWide,uEvery,uSeed,uBend,uHero,uMin,uEdge,uLoft; out vec2 vT; flat out vec4 vC; flat out float vW; ${NOISE}
float r(float n){ return fract(sin(n*12.9898+4.1)*43758.5453); }
vec4 at(float t,float id){ vec3 v=aVel.xyz; float s=length(v)+1e-4, b=t*t*uPull*uPull; vec3 p=aPos.xyz-v*uPull*t; // back along the way, sagging as thrown water does, swaying as wind does
  vec3 side=normalize(cross(v,vec3(0.,1.,0.))+vec3(1e-4)); p.y-=uLoft*b; p+=side*uBend*s*uPull*sin(t*3.1416*(1.+r(id+2.)))*(r(id+7.)-.5); return uVP*vec4(p,1.); }
void main(){ float id=aVel.w; bool star=abs(id-uHero)<.5; float a=star?0.:smoothstep(.04,.3,aPos.w); if(r(id)*uEvery>1.||a<=0.){ gl_Position=vec4(2.); return; }
  float t=aT.x; vec4 p=at(t,id), q=at(t+.02,id); if(p.w<1.||q.w<1.){ gl_Position=vec4(2.); return; } vec2 s=p.xy/p.w*uRes*.5, d=q.xy/q.w*uRes*.5-s; float L=length(d)*50.; vec2 n=L>1e-3?normalize(vec2(-d.y,d.x)):vec2(0.);
  float u=uRes.y*.001, w=(uWide*u*(.45+1.1*r(id+11.))+uEdge*u)*pow(sin(3.1416*pow(clamp(1.-t,0.,1.),.62)),.8)*smoothstep(uMin*u,uMin*3.*u,L);
  vT=aT; vC=vec4(aCol.rgb/max(.3,max(aCol.r,max(aCol.g,aCol.b))),a); vW=r(id+5.); gl_Position=vec4((s+n*aT.y*w)/uRes*2.,0.,1.); }`;
const FS = (NOISE) => `#version 300 es
precision highp float; in vec2 vT; flat in vec4 vC; flat in float vW; uniform vec3 uInk; uniform float uOwn,uK,uSeed,uDry; out vec4 o; ${NOISE}
void main(){ float e=1.-smoothstep(1.-fwidth(vT.y)*1.6,1.,abs(vT.y)); float dry=vn(vec2(vT.x*5.+vW*40.,vT.y*3.5+vW*90.)); float a=e*vC.a*smoothstep(-.1,.1,dry-uDry*vT.x-.05)*smoothstep(0.,.18,uK*1.3-vT.x*.9-vW*.25); if(a<=.003) discard; o=vec4(mix(uInk,vC.rgb,uOwn)*a,a); }`;
export async function create(gl, { w, h, site, noise }) {
  const p = await program(gl, VS(noise), FS(noise), 'strokes'), inst = gl.createBuffer(), strip = gl.createBuffer(), vao = gl.createVertexArray(), t = []; for (let i = 0; i <= SEG; i++) t.push(i / SEG, -1, i / SEG, 1);
  const own = target(gl, w, h, { format: gl.RGBA8, samples: 4 }), over = await program(gl, `#version 300 es\nout vec2 u;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);u=p;gl_Position=vec4(p*2.-1.,0.,1.);}`, `#version 300 es\nprecision highp float;in vec2 u;uniform sampler2D uT;out vec4 o;void main(){o=texture(uT,u);}`, 'strokes over'), empty = gl.createVertexArray();
  gl.bindBuffer(gl.ARRAY_BUFFER, inst); gl.bufferData(gl.ARRAY_BUFFER, site.n * STRIDE * 4, gl.DYNAMIC_DRAW); gl.bindBuffer(gl.ARRAY_BUFFER, strip); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(t), gl.STATIC_DRAW);
  gl.bindVertexArray(vao); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ARRAY_BUFFER, inst); for (const i of [0, 2, 3]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, STRIDE * 4, i * 16); gl.vertexAttribDivisor(i, 1); } gl.bindVertexArray(null);
  const hex = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16) / 255);
  // passes: [ink, wide, share of the lamp's own colour], under to upper
  return ({ k = 1, seed = 0, to = null, pull = 0.6, wide = 2.4, every = 4, bend = 0, loft = 0, min = 6, dry = 0.55, passes = [['#0b2a6b', 1.6, 0], ['#d9efff', 0, 0.35]] }) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, inst); gl.bufferSubData(gl.ARRAY_BUFFER, 0, site.inst); own.bind(); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.useProgram(p.p); gl.bindVertexArray(vao); const U = p.u;
    gl.uniformMatrix4fv(U.uVP, false, site.f.viewProj); gl.uniform2f(U.uRes, w, h); for (const [n, v] of Object.entries({ uPull: pull, uWide: wide, uEvery: every, uSeed: seed, uBend: bend, uHero: site.hero, uMin: min, uLoft: loft, uK: k, uDry: dry })) if (U[n]) gl.uniform1f(U[n], v);
    for (const [ink, edge, mine] of passes) { gl.uniform3fv(U.uInk, hex(ink)); gl.uniform1f(U.uEdge, edge); gl.uniform1f(U.uOwn, mine); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (SEG + 1) * 2, site.n); }
    own.resolve(); gl.bindFramebuffer(gl.FRAMEBUFFER, to); gl.viewport(0, 0, w, h); gl.useProgram(over.p); gl.bindVertexArray(empty); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, own.tex); gl.uniform1i(over.u.uT, 0); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.BLEND); gl.bindVertexArray(null);
  };
}

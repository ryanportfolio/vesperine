// Seven greylag geese, drawn on the anatomy the site poses its drones on. Every feather is its own mesh in the wing's flat
// plane (s out along the wing, x forward, h up) and is bent by the site's own wing stations, so it beats as the drones do.
// Lines and hatching live in each feather's own coordinates; the outer line of the body is a shell behind it.
import { expose } from './expose.js';
import { program, target, FULL_VS } from '/site/js/parts/gl.js';
import { unpack, FILM, SPAN } from '/site/js/show.js';
const K = 32, RINGS = 26, { sin, cos, PI, max, min, abs, sqrt, hypot, floor } = Math;
const clamp = (x, a = 0, b = 1) => max(a, min(b, x)), mix = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const PRIMARY = 0, SECONDARY = 1, GREATER = 2, HAND = 3, MEDIAN = 4, ARM = 5, ALULA = 6, TAIL = 7;

// half width of a feather along its length, the same here and in the shader
const width = (t, P, narrow) => mix(1, narrow, ss(.42, .74, t)) * sqrt(max(0, 1 - t ** P)) * mix(.55, 1, ss(0, .22, t));
const WIDTH = `float wide(float t,vec4 f){ return f.x*mix(1.,f.z,smoothstep(.42,.74,t))*sqrt(max(0.,1.-pow(clamp(t,0.,1.),f.y)))*mix(.55,1.,smoothstep(0.,.22,t)); }`;

function wingMesh({ LEAD, TRAIL, PRIM, SEC, line }) {
  const lead = (s) => { let a = 0; for (let i = -2; i <= 2; i++) a += line(LEAD, max(0, s + i * .012)); return a / 5; }, V = [], I = [], cover = (s) => mix(.112, .078, clamp(s / .47));
  const rows = [];
  // primaries: the site's own curve through base and tip
  const curve = (o) => { const [bs, bx] = o.b, [ts, tx] = o.t, cx = mix(bx, tx, .5) + .018 * (o.i / 9), cs = mix(bs, ts, .5) + .012; return (j) => [bs * (1 - j) ** 2 + 2 * cs * j * (1 - j) + ts * j * j, bx * (1 - j) ** 2 + 2 * cx * j * (1 - j) + tx * j * j]; };
  const seg = (b, t, bow = 0) => (j) => [mix(b[0], t[0], j) + bow * 4 * j * (1 - j), mix(b[1], t[1], j)];
  const flight = [];
  for (let i = 0; i < 3; i++) { const s = .004 + i * .014; flight.push({ at: seg([s, .05], [s - .004, line(TRAIL, 0) + .030 - i * .012]), W: .019, P: 9, narrow: 1, asym: .9, kind: SECONDARY }); }
  // secondaries, laid by hand in four bundles: shift at the root and at the tip, longer or shorter, width, weight of the line, tone, how deep the shade of the bundle above falls on it
  const LAY = [[-2, -10, 3, 1.1, 1.9, -.10, 0], [-1, -9, -5, .92, .45, -.04, 0], [3, -3, -12, .84, .4, .0, 1.6], [-4, -8, 2, 1.16, 2.2, -.05, 0], [-3, -8, 8, 1.04, .4, .05, 0], [1, -6, 3, .94, .55, .02, 0], [6, 0, -8, .80, .4, .06, 2.0], [-5, -7, 0, 1.18, 2.1, .02, 0], [-2, -5, 10, 1.05, .5, .10, 0], [4, 1, -4, .84, .4, .05, 2.2], [-4, -4, 1, 1.14, 1.9, .07, 0], [-1, -2, 9, 1.0, .45, .13, 0], [3, 3, 3, .92, .4, .06, 2.6]];
  SEC.forEach((o, i) => { const [r, t, len, w, wt, tn, cast] = LAY[i], b = [o.b[0] + r * .001, o.b[1]], e = [o.t[0] + t * .001, o.t[1] - .004 - len * .001], bow = mix(.004, .010, i / 12); flight.push({ at: (j) => [mix(b[0], e[0], j) + bow * 4 * j * (1 - j) - .006 * j ** 4, mix(b[1], e[1], j)], W: .0215 * w, P: 11 + (i * 5) % 6, narrow: 1, asym: .82, kind: SECONDARY, look: [wt, tn, cast] }); });
  for (const o of PRIM) flight.push({ at: curve(o), W: mix(.0245, .0225, o.i / 9) * [1.08, .95, .88, 1.1, .98, .92, 1.06, .97, 1.03, 1][o.i], P: mix(12, 9, o.i / 9), narrow: mix(.98, .56, ss(1, 7, o.i)), asym: mix(.8, .5, o.i / 9), kind: PRIMARY, look: [[1.9, .5, .45, 1.7, .5, .9, 1.5, .8, 1.2, 1.4][o.i], [-.10, .02, .06, -.03, .05, .08, .0, .08, .04, .1][o.i], [0, 0, 2.2, 0, 0, 1.6, 0, 1, 0, 0][o.i]], lift: ss(3, 8, o.i) * (.006 + .026 * (o.i - 4) / 5) * 1.78 });
  rows.push(flight.map((f) => ({ ...f, h: [0, 0], lay: 0, tilt: .0030 })));
  for (const lay of [1, -1]) {
    rows.push(Array.from({ length: 15 }, (_, i) => { const g = [0, 1, 2, 0, 1, 0, 1, 2, 3, 0, 1, 2, 0, 1, 2][i], s = mix(.0, .425, i / 14) + (g - 1) * .0035, l = lead(s), b = [mix(s, .38, .10), l - .025], e = [s - .004, l - cover(s) - .004 - [.002, .011, .004, -.004][g]]; return { at: (j) => [mix(b[0], e[0], j) + .012 * j * (1 - j) * 2, mix(b[1], e[1], j)], look: [g ? .5 : 1.8, [-.10, .06, .0, .08][g], [0, 0, 1.6, 1.6][g]], W: .0205 * [1.12, 1, .88, .84][g], P: 9, narrow: 1, asym: .85, kind: GREATER, h: [.0056 * lay, .0036 * lay], lay, tilt: .0016 }; })
      .concat(PRIM.map((o) => { const c = curve(o); return { at: (j) => c(j * mix(.40, .34, o.i / 9)), W: mix(.0185, .0125, o.i / 9), P: 6, narrow: .9, asym: .8, kind: HAND, h: [.007 * lay, .0040 * lay], lay, tilt: .0013, lift: 0 }; })));
    rows.push(Array.from({ length: 18 }, (_, i) => { const v = (i * 7) % 5, s = mix(-.004, .47, i / 17) + (v - 2) * .0018, l = lead(s); return { at: seg([mix(s, .38, .06), l - .012], [s - .001, l - .055 - .0028 * v]), look: [v === 0 ? 1.5 : .45, (v - 2) * .05, v === 3 ? 1.4 : 0], W: .0172 * mix(.86, 1.14, v / 4), P: 5, narrow: 1, asym: .9, kind: MEDIAN, h: [mix(.0062, .0030, ss(.36, .47, s)) * lay, .0066 * lay], lay, tilt: .0014 }; }));
  }
  rows.push([0, 1, 2].map((i) => ({ at: seg([.345 + i * .008, .139 + i * .004], [.440 + i * .026, .104 + i * .013], .006), look: [1.6 - i * .4, .08 + i * .05, 0], W: .0098, P: 4, narrow: .8, asym: .7, kind: ALULA, h: [.012, .0085], lay: 1, tilt: .002 })));
  for (const row of rows) row.forEach((f, n) => {
    const pts = (g) => g && (g.pts ||= Array.from({ length: 41 }, (_, i) => g.at(i / 40))), L = (() => { let l = 0; const p = pts(f); for (let i = 1; i < 41; i++) l += hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return l; })(), rand = (Math.sin((n + 1) * 91.7 + f.kind * 17.3) * 4375.85) % 1, from = V.length / 21;
    for (let r = 0; r <= RINGS; r++) {
      const t = 1 - (1 - r / RINGS) ** 1.9, c = f.at(t), a = f.at(max(0, t - .01)), b = f.at(min(1, t + .01)), l = hypot(b[0] - a[0], b[1] - a[1]) || 1, out = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l], w = f.W * width(t, f.P, f.narrow);
      // where the neighbour's edge crosses this feather: seen from above the inner one lies on top, from below the outer one
      const edge = (g, sd) => { const p = pts(g); if (!p) return sd * 1; let d = 1e9, k = 0; p.forEach((q, i) => { const e = hypot(q[0] - c[0], q[1] - c[1]); if (e < d) { d = e; k = i; } }); const q = (p[k][0] - c[0]) * out[0] + (p[k][1] - c[1]) * out[1], gw = g.W * width(min(.97, k / 40), g.P, g.narrow); return sd < 0 ? q + gw * g.asym : q - gw * (2 - g.asym); };
      const inner = edge(row[n - 1], -1), outer = edge(row[n + 1], 1), dl = lead(c[0]) - c[1];
      const under = f.kind === PRIMARY ? (t - .36) * L : f.kind === SECONDARY ? dl - cover(c[0]) : f.kind === GREATER ? dl - .060 : f.kind === HAND ? t * L + .02 : f.kind === MEDIAN ? dl - .038 : 1;
      for (const v of [1, 0, -1]) { const q = v * w * (v > 0 ? f.asym : 2 - f.asym), h = mix(f.h[0], f.h[1], t) + f.tilt * v * (f.kind === PRIMARY ? 1 - .5 * t : 1); V.push(c[0] + out[0] * q, c[1] + out[1] * q, h, (f.lift || 0) * max(0, t - .25) ** 2, q, t, inner, outer, f.W, f.P, f.narrow, f.asym, L, f.kind + (f.lay < 0 ? 16 : 0), abs(rand), under, ...(f.look || [1, 0, 0]), ...f.at(0)); }
      if (r) for (let k = 0; k < 2; k++) { const p = from + r * 3 + k; I.push(p, p + 1, p - 3, p - 3, p + 1, p - 2); }
    }
  });
  { // the arm: a thick rounded front edge that the coverts grow from. q = metres back from the front, above and below
    const from = V.length / 21, NS = 72, NC = 20;
    for (let i = 0; i <= NS; i++) for (let j = 0; j <= NC; j++) { const s = i / NS * .56, end = 1 - ss(.40, .56, s), a = j / NC * 2 - 1, w = mix(.012, .043, end), th = mix(.003, .0165, end) * (s < .02 ? .9 : 1), d = w * a * a, h = Math.sign(a) * th * sin(min(1, abs(a) * 1.5) * PI / 2) * mix(1, .70, ss(.6, 1, abs(a)));
      V.push(s, lead(s) + .003 - d, h, 0, d * Math.sign(a), s / .56, a, 0, w, 1, 1, 1, .56, ARM, .5, 1, 1, 0, 0, s, lead(s)); if (i && j) { const p = from + i * (NC + 1) + j, q = p - NC - 1; I.push(p, p - 1, q, q, p - 1, q - 1); } }
  }
  return { V: new Float32Array(V), I: new Uint16Array(I) };
}
function tailMesh() { // a flat fan, in the bird's own frame: s = side, x = forward, h = up
  const V = [], I = []; for (let n = 0; n < 13; n++) {
    const e = (n - 6) / 6, b = [e * .024, -.205], t = [e * .082, -.409 + .024 * e * e], L = hypot(t[0] - b[0], t[1] - b[1]), d = [(t[0] - b[0]) / L, (t[1] - b[1]) / L], out = [-d[1], d[0]], from = V.length / 21;
    for (let r = 0; r <= RINGS; r++) { const q0 = 1 - (1 - r / RINGS) ** 1.9, w = .0145 * width(q0, 9, 1), sp = mix(.004, .0139, q0); for (const v of [1, 0, -1]) V.push(b[0] + d[0] * L * q0 + out[0] * v * w, b[1] + d[1] * L * q0 + out[1] * v * w, .021 + .0022 * v - .004 * e * e, 0, v * w, q0, w - sp, sp - w, .0145, 9, 1, 1, L, TAIL, abs(sin(n * 7.7)), 1, n % 4 === 1 ? 1.5 : .6, (n % 3 - 1) * .05, 0, ...b); if (r) for (let k = 0; k < 2; k++) { const p = from + r * 3 + k; I.push(p, p + 1, p - 3, p - 3, p + 1, p - 2); } }
  } return { V: new Float32Array(V), I: new Uint16Array(I) };
}
const TIPX = .500, form = (body) => (x) => { if (x < .436) { const a = body(x - .0035), b = body(x), c = body(min(.436, x + .0035)); return b.map((v, i) => (a[i] + 2 * v + c[i]) / 4); } const k = clamp((x - .436) / (TIPX - .436)); return [mix(.040, .0288, k ** 1.15), mix(.0232, .0088, k ** .72) * sqrt(max(0, 1 - k ** 9)), mix(.0180, .0108, k ** .8) * sqrt(max(0, 1 - k ** 7))]; };
function bodyMesh({ body }) { // place, normal, and x, angle round, part
  const at = form(body), skin = (x, a) => { const [c, h, w] = at(x); return [x, c + h * sin(a), w * cos(a)]; }, skinN = (x, a) => { const e = .0015, [c0, h0, w0] = at(x - e), [c1, h1, w1] = at(x + e), [, h, w] = at(x), S = sin(a), C = cos(a), n = [-((c1 - c0 + (h1 - h0) * S) / (2 * e)) * w * S - (w1 - w0) / (2 * e) * h * C * C, w * S, h * C], l = hypot(...n) || 1; return n.map((v) => v / l); };
  const V = [], I = [], NX = 250, NA = 72, grid = (nx, na, f) => { const from = V.length / 9; for (let i = 0; i <= nx; i++) for (let j = 0; j <= na; j++) { V.push(...f(i / nx, j / na)); if (i && j) { const p = from + i * (na + 1) + j, q = p - na - 1; I.push(p, p - 1, q, q, p - 1, q - 1); } } };
  grid(NX, NA, (i, j) => { const x = mix(-.345, TIPX, 1 - (1 - i) ** 1.35), a = -PI / 2 + j * 2 * PI; if (x < -.225) { const k = (x + .345) / .12, [c, hh, ww] = body(-.225), y = mix(.0205, c, k), b = max(.0004, hh * k ** .75), d = mix(.026, ww, sqrt(k)) * sqrt(min(1, k * 5 + .02)); return [x, y + b * sin(a), d * cos(a), -.18 * (1 - k * .5), sin(a), cos(a) * .5, x, a, 0]; } return [...skin(x, a), ...skinN(clamp(x, -.28, .4985), a), x, a, 0]; });
  return { V: new Float32Array(V), I: new Uint16Array(I) };
}

// ---------- shaders ----------
const PLACE = `uniform mat4 uVP; uniform vec3 uX,uY,uZ,uO,uEye,uDrift[10]; uniform vec4 uDive; uniform float uS,uSide,uHeave,uFold;
// the site's dive: the wing swings back about its shoulder, then the bird tips about its bill and falls
vec3 fold(vec3 p){ if(uFold<=0.) return p; float cf=cos(uFold),sf=sin(uFold),o=p.z-.05*uS,e=p.x-.1*uS,n=o*cf+e*sf; return vec3(.1*uS+e*cf-o*sf,p.y+2.2*sf*clamp(1.-n/4.,0.,1.),.05*uS+n+(sqrt(n*n+4.)-n)*.5*min(1.,uFold*4.)); }
vec3 turn(vec3 v){ vec3 d=uX*v.x+uY*v.y+uZ*v.z; vec2 h=normalize(uX.xz); float on=dot(d.xz,h),ct=cos(uDive.x),st=sin(uDive.x),by=on*ct+d.y*st-on; return vec3(d.x+h.x*by,d.y*ct-on*st,d.z+h.y*by); }
vec3 place(vec3 p,bool wing,float at){ p*=uS; if(wing) p=fold(p); p.z*=uSide; vec3 v=turn(p); v.y+=uDive.z-uDive.y; float g=clamp(at,0.,8.999); int i=int(g); return uO+v+mix(uDrift[i],uDrift[i+1],g-float(i)); }
vec4 lens(vec3 w){ vec4 c=uVP*vec4(w,1.); c.z=c.w*1.00334-4.00667; return c; }`; // near 2 m, far 1200 m: layers of feathers need the depth
// The painting. uP: on, local seconds, line front, tone front (metres along the bird). uHit: where the paint comes from in the flat bird (x, side), seconds per metre, and 1 for the bird it starts in.
const PAINT = `uniform vec4 uP,uHit; vec3 wetInk(float far){ return uHit.w>.5?mix(mix(vec3(1.,.50,.10),vec3(1.,.88,.62),smoothstep(.02,.34,far)),vec3(.62,.80,1.),smoothstep(.75,1.3,far)):mix(vec3(1.,.93,.76),vec3(.66,.82,1.),smoothstep(.1,.9,far)); }`;
const WING_VS = `#version 300 es
layout(location=0) in vec4 aP; layout(location=1) in vec4 aQ; layout(location=2) in vec4 aF; layout(location=3) in vec4 aM; layout(location=4) in vec3 aG; layout(location=5) in vec2 aB; ${PLACE} ${PAINT}
uniform vec3 uW[${K * 3}]; uniform float uLoad,uFlat,uNearSide; out vec3 vAt,vN; out vec4 vQ; out vec2 vS; out float vP; flat out vec4 vF; flat out vec3 vM,vG;
// when the paint reaches a feather, and how far it has opened: 0 shut, 1 open, a little too far in between
float reach(int kind){ if(uHit.w<.5) return length(vec2(aB.y,uFlat>.5?aB.x:uSide*(max(aB.x,0.)+.05))-uHit.xy)*uHit.z; float s=max(aB.x,0.); if(kind==7) return 1.30+abs(aB.x)*3.; float late=uSide*uNearSide<0.?.07:0.; return late+(kind==5?1.46+s*.80:kind==4?1.53+s*.72:kind==2?1.60+s*.70:kind==3?1.80+(s-.34)*1.4:kind==6?1.84:kind==1?1.66+s*.72:1.92+(s-.34)*1.72); }
void main(){ vec4 P=aP; vP=9.; if(uP.x>.5){ int kind=int(aM.y+.5); if(kind>15) kind-=16; vP=(uP.y-reach(kind))/(kind==5?.16:uHit.w>.5?.22:.17); if(kind!=5){ if(vP<=0.){ gl_Position=vec4(2.,2.,2.,1.); return; }
   float x=min(vP,1.)-1., snap=1.+2.9*x*x*x+1.9*x*x, shut=1.-snap, turn_=kind==0?.45+.65*(aB.x-.34)/.145:kind==7?.28*aB.x/.024:kind==1?.42:.30, c=cos(shut*turn_), k=sin(shut*turn_), len=mix(.45,1.,snap); vec2 v=(aP.xy-aB)*len; P.xy=aB+vec2(c*v.x+k*v.y,c*v.y-k*v.x); } }
 vec3 p,n; if(uFlat>.5){ p=vec3(P.y,P.z,P.x); n=vec3(0,1,0); }
 else { float f=clamp(P.x/.8,0.,1.)*${K - 1}.; int k=int(min(floor(f),${K - 2}.)); f-=float(k); k*=3; vec3 o=mix(uW[k],uW[k+3],f),c=mix(uW[k+1],uW[k+4],f); n=mix(uW[k+2],uW[k+5],f); p=o+(P.y-.1)*c+(P.z+P.w*uLoad)*n; if(P.x<0.) p.z+=P.x;
  if(aM.y==5.){ float a=aQ.z; n=normalize(n*sign(a)*min(1.,abs(a)*1.6)+c*(1.-min(1.,abs(a)*1.3))*1.1); } }
 float at=uFlat>.5?(p.x+.41)*9.89:P.x*11.25; vec3 w=place(p,uFlat<.5,at), w1=place(p+n*.002,uFlat<.5,at); vN=normalize(w1-w); vAt=w; vQ=aQ; vS=vec2(aP.x,aM.w); vF=aF; vM=aM.xyz; vG=aG; gl_Position=lens(w); }`;
const BODY_VS = `#version 300 es
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec3 aU; ${PLACE}
uniform vec2 uRes; uniform float uShell; uniform vec3 uSun; out vec3 vAt,vN,vL,vU; out float vLit; void main(){ vec3 p=aP; if(aU.z<.5){ float k=clamp((p.x-.06)/.24,0.,1.); p.y-=uHeave*k*k*(3.-2.*k)*.85; } vec3 w=place(p,false,(p.x+.41)*9.89); vN=normalize(turn(vec3(aN.xy,aN.z*uSide))); vAt=w; vL=aP; vU=aU; gl_Position=lens(w); vLit=dot(vN,uSun);
 if(uShell>0.){ vec4 b=uVP*vec4(w+vN*.2,1.); vec2 d=(b.xy/b.w-gl_Position.xy/gl_Position.w)*uRes; float l=length(d); float px=uShell*uRes.y*.001*mix(2.1,.75,smoothstep(-.5,.6,vLit))*(aU.z>.5?.6:1.)*smoothstep(.501,.496,aP.x); gl_Position.xy+=d/max(l,1e-4)*px*2./uRes*gl_Position.w; gl_Position.z+=.8*4.00667/gl_Position.w; } }`;
const INK = (NOISE) => `precision highp float; ${NOISE} uniform vec3 uSun,uEye; uniform float uSeed,uU,uDraw,uBird,uLeave; out vec4 o; const vec3 INKED=vec3(.010,.014,.042);
float px1(float g){ return max(g,1e-7); } float grad(float f){ return px1(length(vec2(dFdx(f),dFdy(f)))); }
float pen(float d,float w){ return smoothstep(w*.5+.6,w*.5-.6,abs(d))*min(1.,w); } // a line of w pixels, d pixels away; thinner than one pixel it goes pale
float strokes(float q,float g){ float f=abs(fract(q)-.5)*2.; return mix(f,.5,smoothstep(.16,.42,g)); } // 0 on the stroke, 1 between; grey when too fine to see
vec3 night(vec3 c,vec3 at){ float d=length(at-uEye); return mix(c,vec3(.030,.055,.135),smoothstep(60.,420.,d)*.35); }
vec3 tones(vec3 a,vec3 b,vec3 c,float t,float h,float g){ float e=.045+g*.2; vec3 r=mix(a,b,smoothstep(-e,e,t-.34-(h-.5)*.17)); return mix(r,c,smoothstep(-e,e,t-.70-(h-.5)*.17)); }
// scales, headward ones on top: x distance to the edge of the scale, y how far to its end, z which one; p.y runs to the tail
vec3 scales(vec2 p){ float r=floor(p.y); for(int j=-1;j<=1;j++){ float y=r+float(j), sh=.5*mod(y,2.), cx=floor(p.x-sh)+.5+sh; vec2 d=vec2(p.x-cx,(p.y-y)*.62); float l=length(d); if(p.y>=y&&l<.70) return vec3(.70-l,(p.y-y),h1(vec2(cx*2.+90.,y+50.))); } return vec3(0,0,.5); }`;
const WING_FS = (NOISE) => `#version 300 es
${INK(NOISE)} ${WIDTH} ${PAINT}
in vec3 vAt,vN; in vec4 vQ; in vec2 vS; in float vP; flat in vec4 vF; flat in vec3 vM,vG; uniform float uNear;
void main(){
 bool below=vM.y>15.5; int kind=int(vM.y+.5)-(below?16:0); vec3 V=normalize(uEye-vAt), N=normalize(vN); bool top=dot(V,N)>0.; if(kind==5) top=vQ.x>0.; vec3 n=dot(V,N)>0.?N:-N; float q=vQ.x,t=vQ.y,s=vS.x;
 float gq=grad(q), gt=px1(length(vec2(dFdx(t),dFdy(t)))*vM.x), wob=(vn(vec2(t*vM.x*130.+vM.z*50.,uSeed*5.+vM.z*31.))-.5); q+=wob*.5*uU*gq;
 float half_=vF.x*wide(.5,vec4(1.,vF.yzw)), fpx=vF.x/gq, fine=smoothstep(2.2,7.,fpx), line=0., pale=0., shade=0., tone=dot(n,uSun)*.42+.50, h=.5, hg=0.; vec3 a,b,c;
 bool covert=kind>=2&&kind<=4;
 if(top){ if(covert||kind==6){ a=vec3(.048,.062,.140); b=vec3(.135,.172,.300); c=vec3(.330,.405,.560); } else { a=vec3(.034,.046,.116); b=vec3(.088,.122,.250); c=vec3(.215,.290,.480); } }
 else { if(covert||kind==6){ a=vec3(.070,.092,.190); b=vec3(.200,.250,.400); c=vec3(.440,.520,.680); } else { a=vec3(.044,.062,.150); b=vec3(.112,.160,.318); c=vec3(.265,.360,.580); } }
 if(kind==5){ if(top){ a=vec3(.080,.100,.195); b=vec3(.225,.275,.410); c=vec3(.480,.555,.690); } else { a=vec3(.085,.105,.205); b=vec3(.255,.300,.440); c=vec3(.560,.620,.720); } }
 if(kind==7){ a=vec3(.060,.075,.150); b=top?vec3(.150,.175,.280):vec3(.330,.360,.460); c=vec3(.500,.540,.620); h=.5; }
 float ord, along=t, far_=1e3;
 if(kind==5){ // small feathers lie like scales over the front of the wing
  vec2 p=vec2(s/.0155,abs(q)/.0105-.35); vec3 z=scales(p); if(p.y-z.y>2.5||(z.x<=0.&&p.y>1.)) discard; float g=grad(p.x)+1e-5, e=z.x/g, fade=smoothstep(4.,13.,1./g); tone+=(z.z-.5)*.22*fade; float keep=step(.42,h1(vec2(z.z*917.,3.)));
  float w=min(1.25*uU,.09/g)*(.45+.9*smoothstep(.1,.8,z.y)); line=pen(e-w*.5,w)*fade*keep*smoothstep(.15,.7,p.y); h=strokes(s/.0046+vn(vec2(s*300.,abs(q)*200.))*.5,grad(s)/.0046); hg=grad(s)/.0046; { float cl=smoothstep(13.,30.,.0046/(grad(s)*uU)); h=mix(h,strokes(s/.00135+vn(vec2(s*700.,abs(q)*300.))*.8,grad(s)/.00135),cl); } tone+=.20*smoothstep(.012,.0,abs(q))-.16*smoothstep(.030,.043,abs(q)); along=.2; ord=s/.8; }
 else {
  float ww=wide(t,vF), W=ww*(q>0.?vF.w:2.-vF.w), w0=vF.x*mix(1.,vF.z,smoothstep(.42,.74,t))*mix(.55,1.,smoothstep(0.,.22,t)), qa=q/(w0*vF.w), qb=q/(w0*(2.-vF.w)), tp=pow(clamp(t,0.,1.),vF.y)-1., eA=-(qa*qa+tp), eB=-(qb*qb+tp), gA=grad(eA), gB=grad(eB), d=q>0.?eA/gA:eB/gB; /* one smooth curve round the tip */ float thin=min(uU*(q>0.?.55+.35*vG.x:1.45*vG.x)*(.62+.56*vn(vec2(t*9.,vM.z*70.)))*(.55+.75*sin(3.1416*min(1.,t*.92+.08))),fpx*.17*mix(.7,1.4,clamp(vG.x-.4,0.,1.))); line=pen(d-thin*.45,thin);
  // where the barbs have come apart: a nick from the edge in, along the barb
  far_=d; float barb=t*vM.x-abs(q)*1.15; { float at=mix(.42,.86,fract(vM.z*7.31))*vM.x, sd=fract(vM.z*13.7)>.35?-1.:1.; float dn=(barb-at)/grad(barb), in_=smoothstep(.50,.92,abs(q)/max(W,1e-5)); if(q*sd>0.&&kind<2) line=max(line,pen(dn,2.4*uU*in_)*in_*fine); }
  // the shaft
  float sh=q/gq, sw=min(uU*mix(1.7,.55,t),fpx*.13)*(covert?.55:1.)*smoothstep(1.,.90,t); pale=pen(sh,sw)*(covert?.45:.9)*mix(.35,1.,fine); line=max(line,pen(sh+(top?-1.:1.)*sw*.95,sw*.6)*.75*fine*(covert?0.:1.));
  // shade under the feather that lies on this one, and under the row in front
  float under=top?q-vQ.z:vQ.w-q; shade=smoothstep(.0052+.0040*vG.z,.0044+.0040*vG.z,under+(vn(vec2(t*vM.x*260.,vM.z*9.))-.5)*.0022)*(1.-smoothstep(.80,.97,t)*.7); float row=vS.y; shade=max(shade,smoothstep(.0135,.0120,row+(vn(vec2(q*110.,vM.z*40.))-.5)*.007)*step(-.03,row));
  float f=barb/(kind<2?.0062:.0048); f+=(vn(vec2(barb*70.,vM.z*33.))-.5)*1.3; hg=grad(barb)/(kind<2?.0062:.0048); h=strokes(f,hg);
  tone+=vG.y*1.5+(vM.z-.5)*.07+(q>0.?.10:-.05)+(kind<2?.10*(t-.5):.12*(t-.55)); if(kind==0) tone+=.10*smoothstep(.45,1.,t);
  // the wing's own large shapes: the inner half hollows away from the light, and behind the wrist the hand steps up from the arm
  if(kind==1){ float hollow=smoothstep(-.012,.012,row-(.018+.30*s)+(h-.5)*.022+.010*sin(s*60.)); tone-=.17*hollow*smoothstep(.36,.30,s); }
  if(kind<2) tone-=.20*smoothstep(.030,.016,abs(s-(.405+.10*t*float(kind==0)))+(h-.5)*.008)*float(kind==1||vG.x>1.8);
  tone-=shade*.36; if(!top&&kind!=7) tone+=.06; float fringe=(covert?1.:.55)*pen(d-thin-uU*1.3,min(uU*1.5,fpx*.12))*fine*smoothstep(.35,.9,t)*(1.-shade); pale=max(pale,fringe*.75);
  if(kind==7){ tone+=.40*smoothstep(.80,.84,t); if(!top) tone+=.12; } ord=kind==7?.75:max(0.,s)/.8; }
 float hq=h; if(uP.x>.5) h=mix(.5,h,smoothstep(.75,.80,vP-.5*fract(vM.z*31.7))); // the hatching strikes in after the tone
 vec3 col=tones(a,b,c,tone,h,hg);
 // loose strokes in the shade, along the barbs, breaking off before the edge
 float ht=smoothstep(.36,.18,h)*smoothstep(.40,.10,tone)*fine*(1.-smoothstep(.2,.4,hg)); float patch_=max(shade*.8,smoothstep(.50,.66,vn(vec2(t*4.5+vM.z*19.,vM.z*57.)))); col=mix(col,a*.55,ht*.6*patch_);
 float root=smoothstep(.20,.0,s)*float(kind!=7); col=mix(col,col*vec3(1.42,1.06,.78)+vec3(.018,.008,.0),root*.85); // the breast lamps warm the root of the wing
 col=mix(col,col*.62,smoothstep(.085,.03,s)*float(kind!=7)*.8);
 col=mix(col,c*1.05+.03,pale*(kind<2||kind==7?.72:.62)); col=mix(col,INKED,line*mix(.70,.95,fine));
 if(kind==5){ float r=1.-abs(dot(V,N)); float lit=smoothstep(-.1,.45,N.y); col=mix(col,vec3(.66,.80,.98),smoothstep(.60,.72,r)*lit*.85); }
 if(kind==0&&vF.w<.51){ float e=(wide(t,vF)*vF.w-q)/grad(q); col=mix(col,vec3(.66,.80,.98),pen(e-1.6*uU,min(2.*uU,fpx*.25))*smoothstep(.02,.3,t)*.8*step(0.,q)); }
 { float away=1.-uNear, wide_=float(covert||kind==5); vec3 flat_=mix(vec3(.050,.076,.170),vec3(.090,.122,.235),wide_)*(kind==5?1.15:1.)*(1.-.34*shade)*(1.+vG.y*1.2); float edge=0.; if(kind!=5) { float wd=min(2.4*uU,fpx*.55); float side_=(wide(t,vF)*vF.w-q)/gq; edge=smoothstep(wd+.8,max(0.,wd-.8),side_)*smoothstep(.05,.35,t); }
  flat_=mix(flat_,vec3(.36,.47,.70),edge*.80); flat_=mix(flat_,INKED,line*.85*(1.-edge)); if(kind==5) flat_=mix(flat_,vec3(.42,.54,.78),smoothstep(3.6*uU,1.8*uU,abs(q)/gq)*.75); if(kind!=7) col=mix(col,flat_,away); }
 col=night(col,vAt);
 float r=ord*.62+along*.30+.06*vM.z, ln=smoothstep(0.,.05,uDraw*1.9-r-.02), tk=clamp(uDraw*2.3-1.05-r*.2,0.,1.), hs=kind==5?hq:strokes((t*vM.x-abs(q)*1.15)/.0125+vM.z,hg*.5), tn=smoothstep(-.12,.12,tk*1.3-.14-hs); float al=max(max(line,pale)*ln,tn);
 if(uLeave>.5){ float go=1.-uDraw, first=(kind==7?.10:(1.-clamp(s/.8,0.,1.))*.50)+(covert?.05:0.)+.07*vM.z, along2=kind==5?clamp(s/.56,0.,1.):t; if(kind==5) first=.30; float len=kind==5?.36:.27, p=(go-first)/len;
  float back=1.08-1.2*p, tip=1.08-1.2*(p-.42); tn=smoothstep(-.05,.05,back-along2+(hs-.5)*.30); ln=smoothstep(-.012,.012,tip-along2); al=max(max(line,max(pale,kind==5?0.:pen(far_-1.*uU,min(1.5*uU,fpx*.25))*.8))*ln,tn); if(tn<.9){ vec3 pen_=mix(vec3(.40,.54,.82),vec3(.86,.93,1.),smoothstep(.16,.02,tip-along2)); col=mix(pen_,col,tn); } }
 if(uP.x>.5){ float run=vP*1.75, at=kind==5?abs(q)/.043*.55+.55*vn(vec2(q*420.,s*22.)):t, wet=run-.16-at+(hs-.5)*.10; ln=smoothstep(0.,.02,run-at); tn=smoothstep(-.02,.02,wet); al=max(max(line,max(pale,pen(far_-1.*uU,min(1.6*uU,fpx*.25))))*ln,tn);
  float gloss=1.-smoothstep(.9,2.4,vP), far=(uHit.w>.5?.62:.15)+s*.9; vec3 w=wetInk(far); col=mix(w,col,tn); col=mix(col,w,gloss*exp(-max(wet,0.)*7.)*.90); col=mix(col,vec3(1.,.98,.92),gloss*smoothstep(.10,.02,abs(run-.05-at))*.75); }
 if(al<.01) discard; o=vec4(col*al,al); }`;
const BODY_FS = (NOISE) => `#version 300 es
${INK(NOISE)} ${PAINT}
in vec3 vAt,vN,vL,vU; in float vLit; uniform float uShell; uniform vec4 uEyeAt; uniform float uHero,uFocal;
// short tapering strokes that lie along the feathers: 0 on a stroke, 1 between; the pale ones come only in deeper shade
float dashes(vec2 p,float k){ float g=grad(p.y),row=floor(p.y),c=p.x+h1(vec2(row,k))*7.,cell=floor(c),u=c-cell,r=h1(vec2(cell*1.7+3.,row+k)),w=.40*sin(3.1416*clamp((u-.05)/.88,0.,1.))*(.45+.75*r); return mix(mix(r*.62,1.,smoothstep(-g,g,abs(p.y-row-.5)-w)),.6,smoothstep(.3,.6,g)); }
void main(){ float x=vU.x, up=sin(vU.y), sd=cos(vU.y); vec3 n=normalize(vN),V=normalize(uEye-vAt); bool foot=vU.z>.5; float ord=foot?.75:abs(x-uEyeAt.x)/.78, ln=smoothstep(0.,.05,uDraw*1.9-ord*.9-.02), tip=uDraw; if(uLeave>.5) ln=smoothstep(0.,.02,tip-ord);
 // along: how far the brush has to run to get here. From the eye to the end of the bill and back over the bird, or from where the gust struck
 float along=uHit.w>.5?.999-uEyeAt.x-x:length(vec2(x,vL.z)-uHit.xy), ga=grad(along), rag=(vn(vec2(vU.y*4.,x*20.))-.5)*.085+(vn(vec2(vU.y*17.,x*60.))-.5)*.022, wet=uP.w-along+rag, eyeA=0., eyeL=0.; if(uP.x>.5) ln=smoothstep(-1.,1.,(uP.z-along)/ga);
 if(uShell>0.){ float rim=foot?0.:smoothstep(.12,.55,n.y); vec3 c=mix(INKED,vec3(.62,.76,.96),rim*.9); if(uLeave>.5) c=mix(c,vec3(.95,.84,.66),smoothstep(.0,.25,1.-uDraw)*smoothstep(.30,.02,tip-ord)); if(uP.x>.5) c=mix(c,wetInk(along),exp(-max(uP.z-along,0.)*9.)*step(uP.z,uHit.w>.5?1.2:1.6)); c=night(c,vAt); if(ln<.01) discard; o=vec4(c*ln,ln); return; }
 float gm=grad(vL.x)+grad(vL.y)*.5, line=0., pale=0., h=.5, hg=0., tone=dot(n,uSun)*.46+.47; vec3 a,b,c; float wb=(vn(vec2(x*90.,uSeed*7.))-.5)*.5*uU*gm;
 // the eye of every other bird: one dark round, sized in pixels so that it never breaks up; ring, lid and glint only when it is large enough
 vec2 ep=vL.xy-uEyeAt.xy; ep.y+=ep.x*.16; float eR=uEyeAt.z/max(grad(ep.x),grad(ep.y)), eD=length(ep*vec2(.92,1.12))/uEyeAt.z*eR, eBig=smoothstep(3.2,4.6,eR/uU), eRad=max(eR,1.35*uU), other=(1.-uHero)*smoothstep(.15,.30,abs(sd))*float(!foot), eDot=smoothstep(eRad+.8,eRad-.8,eD)*other, eClear=smoothstep(eRad*1.9,eRad*1.45,eD)*other;
 if(foot){ a=vec3(.085,.050,.090); b=vec3(.215,.115,.140); c=vec3(.420,.235,.215); float w=vU.y; h=.5; float toe=cos(w)*1.9, g=grad(toe); line=pen((abs(toe)-.55)/g,min(1.*uU,.25/g))*smoothstep(.45,.62,x); }
 else {
  float y=vL.y, base=.4395-.0115*exp(-pow((up+.16)/.42,2.)), bill=smoothstep(-.0009,.0009,x-base), near_=smoothstep(1300.,3600.,uFocal/(length(vAt-uEye)*uU)), kb=clamp((x-.436)/.064,0.,1.), bc_=mix(.040,.0288,pow(kb,1.15)), bh_=mix(.0232,.0088,pow(kb,.72));
  float back=smoothstep(.20,.42,up+.10*vn(vec2(x*60.,3.))-.25*smoothstep(-.05,-.25,x))*smoothstep(.20,.08,x), vent=smoothstep(-.09,-.135,x+.03*up)*(1.-back);
  a=mix(vec3(.105,.085,.140),vec3(.045,.058,.130),back); b=mix(vec3(.330,.275,.290),vec3(.125,.150,.255),back); c=mix(vec3(.690,.590,.500),vec3(.290,.345,.480),back);
  a=mix(a,vec3(.140,.145,.230),vent); b=mix(b,vec3(.350,.370,.470),vent); c=mix(c,vec3(.610,.625,.680),vent);
  float neck=smoothstep(.13,.20,x); a=mix(a,vec3(.100,.070,.105),neck); b=mix(b,vec3(.340,.250,.230),neck); c=mix(c,vec3(.720,.570,.430),neck);
  // feathers of breast, flank and back: short curved strokes, larger toward the tail
  { float sz=mix(.027,.013,smoothstep(-.14,.12,x)); vec2 p=vec2(vU.y*.068/sz,(.16-x)/sz); vec3 z=scales(p); float g=px1(max(grad(p.x),grad(p.y))), f=smoothstep(4.,14.,1./g)*smoothstep(.16,.11,x)*smoothstep(-.33,-.28,x)*(1.-vent*.35); tone+=(z.z-.5)*.07*f; float w=min(1.05*uU,.085/g)*smoothstep(.25,1.,z.y); line=max(line,pen(z.x/g-w*.6,w)*f*step(.34,fract(z.z*37.))*.62); pale=max(pale,pen(z.x/g-w*1.6-1.*uU,w*.9)*f*step(.55,fract(z.z*53.))*.40); }
  // the furrows a greylag has down its neck
  { float k=smoothstep(.13,.19,x)*smoothstep(.352,.31,x), f=vU.y*3.6+x*26.+sin(x*42.)*.5; float g=grad(f); float d=abs(fract(f)-.5), id=floor(f); float seg=smoothstep(.30,.48,vn(vec2(x*34.+id*7.3,id*3.1))); line=max(line,pen(d/g,min(1.25*uU,.13/g))*k*seg*smoothstep(3.,9.,1./g)*.62*smoothstep(.75,.3,up)); }
  float q=vU.y*.068*.8+x*.75; h=strokes(q/.0062+(vn(vec2(q*50.,x*30.))-.5),grad(q)/.0062); hg=grad(q)/.0062;
  { float hz=near_*smoothstep(.10,.17,x); if(hz>0.){ float flow=vU.y*.034+x*.30*sign(sd)*smoothstep(.40,.30,x); h=mix(h,dashes(vec2(x/.0150,flow/.00165),3.),hz); hg=mix(hg,.12,hz); } }
  // shade of the wing over the flank, and the turn of the belly
  float w=smoothstep(.115,.07,x)*smoothstep(-.165,-.09,x)*smoothstep(.62,.40,up)*smoothstep(-.22,.12,up+(h-.5)*.16); tone-=w*.24; tone-=.16*smoothstep(-.35,-.85,up);
  // cheek and chin
  { float hd=smoothstep(.335,.365,x)*(1.-bill), rough=(vn(vec2(x*150.,vU.y*9.))-.5)*.22+(h-.5)*.16;
   // a darker cap that runs down the nape, a pale cheek, shade before the eye and under the chin
   float cap=smoothstep(-.05,.05,up-.66+.30*smoothstep(.40,.44,x)-.10*smoothstep(.36,.25,x)+rough)*smoothstep(.14,.22,x)*(1.-bill); vec3 cool=vec3(.70,.70,.84); a=mix(a,a*cool,cap); b=mix(b,b*cool,cap*.85); c=mix(c,c*vec3(.76,.76,.86),cap*.85);
   float cheek=smoothstep(1.12,.88,length((vec2(x,y)-vec2(.374,.0375))/vec2(.026,.0185))+rough*.5)*hd; tone+=.13*cheek; tone-=.12*smoothstep(1.1,.7,length((vec2(x,y)-vec2(.4180,.0500))/vec2(.0145,.0060))+rough*.7)*hd; tone-=.13*hd*smoothstep(-.42,-.62,up+rough*.4);
   // where the cheek ends: one broken curve behind it, and the crease from the gape
   float rr=length((vec2(x,y)-vec2(.386,.0440))*vec2(1.,1.15)), gr2=grad(rr); line=max(line,pen((rr-.0335-.0012*sin(y*400.))/gr2,min(1.7*uU,.0012/gr2)*smoothstep(.024,.036,y)*smoothstep(.066,.050,y))*step(x,.372)*near_*.75);
   float cr=y-(.0318-(.4300-x)*.42), gc=grad(cr); line=max(line,pen(cr/gc,min(1.8*uU,.0013/gc)*smoothstep(.408,.426,x))*step(x,.4300)*near_*.8);
   // finer furrows between the drawn ones when we are close
   { float k=smoothstep(.13,.19,x)*smoothstep(.350,.31,x)*near_, f=vU.y*9.4+x*62.+sin(x*42.)*1.1, g=grad(f), id=floor(f), seg=smoothstep(.42,.60,vn(vec2(x*42.+id*5.1,id*2.7))); line=max(line,pen((abs(fract(f)-.5))/g,min(1.3*uU,.11/g)*seg)*k*.55*smoothstep(.85,.45,up)); } }
  float g=grad(vL.x)+1e-7, gy=grad(vL.y)+1e-7;
  if(x>.415){ float up2=(y-bc_)/max(bh_,1e-4), gap=bc_-bh_*.20+.0034*smoothstep(.452,.428,x)-.0008*sin(kb*3.1416), dg=(y-gap-wb)/gy;
   vec3 ba=vec3(.190,.062,.060),bb=vec3(.610,.225,.095),bc=vec3(.950,.500,.215); bb=mix(bb,vec3(.600,.255,.170),smoothstep(.40,.0,kb)); float under=smoothstep(1.,-1.,dg); tone=mix(tone,.56+.34*smoothstep(-.2,.75,up2)-.30*under-.12*smoothstep(.12,.0,kb)+.10*dot(n,uSun),bill);
   float hb=dashes(vec2((x+y*.4)/.0170,(y-gap)/.00105),9.); h=mix(h,mix(.5,hb,near_),bill); a=mix(a,ba,bill); b=mix(b,bb,bill); c=mix(c,bc,bill);
   float nx=.4865+.0035*(1.-up2)*(1.-up2)*.5, nail=smoothstep(-.0006,.0006,x-nx)*step(0.,dg); a=mix(a,vec3(.30,.25,.27),nail); b=mix(b,vec3(.63,.55,.50),nail); c=mix(c,vec3(.90,.84,.75),nail);
   line=max(line*(1.-bill),pen((x-base+wb)/g,min(1.8*uU,.0016/g))*.92); line=max(line,pen((x-nx)/g,min(1.1*uU,.0010/g))*step(0.,dg)*.8);
   // the gape: heavier at the corner of the mouth, thin under the nail, with the small teeth a goose has below it
   line=max(line,pen(dg,min(2.6*uU,.0019/gy)*mix(1.,.55,kb))*smoothstep(.4262,.4285,x)); { float tt=x/.0021, gt=grad(tt); line=max(line,pen((abs(fract(tt)-.5))/gt,min(1.*uU,.16/gt))*smoothstep(.0,-1.,dg)*smoothstep(-.0024/gy,-.0019/gy,dg)*near_*smoothstep(.0,.10,kb)*smoothstep(.72,.55,kb)*.7); }
   // the nostril: a slanting oval with a lit lower rim, set in a shallow groove
   { vec2 p=vec2(x-.4560,y-(bc_+bh_*.36)); p.y+=p.x*.22; float r=length(p/vec2(.0058,.0019)), gn=grad(r); float hole=smoothstep(gn,-gn,r-1.)*step(.15,abs(sd)); line=max(line,hole); pale=max(pale*(1.-bill),pen((r-1.45)/gn,min(1.2*uU,.35/gn))*step(p.y,0.)*near_*step(.15,abs(sd))*.8); line=max(line,pen((r-1.75)/gn,min(1.*uU,.3/gn))*step(0.,p.y)*smoothstep(.007,-.002,p.x)*near_*.5*step(.15,abs(sd))); }
  }
  // the eye. In one bird the amber drone is its light; round it only the lid and the orange ring are drawn
  { vec2 p=vec2(x,y)-uEyeAt.xy; float sz=uEyeAt.z; p.y+=p.x*.16; float r=length(p*vec2(.92,1.12))/sz, gr=min(grad(r),.12); if(uHero>.5&&abs(sd)>.25&&r<2.2){ float ring=smoothstep(1.+gr,1.-gr,r), in_=1.-smoothstep(.77-gr,.77+gr,r), pup=smoothstep(.47+gr,.47-gr,r);
    vec3 amber=vec3(.98,.46,.10), eye=mix(amber,mix(vec3(.22,.075,.030),mix(vec3(.86,.34,.06),vec3(.20,.055,.030),smoothstep(.22,.66,r+(h1(vec2(floor(atan(p.y,p.x)*8.)+40.,5.))-.5)*.34)),uHero),in_); eye=mix(eye,vec3(.040,.014,.022),uHero*in_*max(smoothstep(.16,.40,p.y/sz),smoothstep(.66,.74,r))); eye=mix(eye,vec3(.012,.010,.024),pup*(1.-uHero)); vec2 gl=(p-vec2(.24,.26)*sz)/sz; eye=mix(eye,vec3(1.,.95,.85),smoothstep(.17,.11,length(gl))*(1.-uHero));
    float lid=p.y-(.62*sz-.62*p.x*p.x/sz*.9); float cut=smoothstep(-gy,gy,lid); a=mix(a,eye,ring*(1.-cut)); b=mix(b,eye,ring*(1.-cut)); c=mix(c,eye,ring*(1.-cut));
    line=line*(1.-ring); line=max(line,pen(lid/gy,min(2.4*uU,.27*sz/gy))*smoothstep(1.35,.85,abs(p.x)/sz)); line=max(line,pen((r-1.05)/gr,min(1.1*uU,.13/gr))*step(p.y,.5*sz)); line=max(line,pen((lid-.55*sz)/gy,min(1.1*uU,.13*sz/gy))*smoothstep(1.05,.5,abs(p.x)/sz)*.45);
    // the eye opens first: the lid is pulled from back to front, the ring runs round after it
    if(uP.x>.5&&uHit.w>.5){ float go=clamp(uP.y/.34,0.,1.), lidR=smoothstep(-.1,.1,go*3.4-1.6-p.x/sz), turn=fract(atan(p.y,-p.x)/6.2832+.5), ringR=smoothstep(-.03,.03,go*1.5-.42-turn); float l1=pen(lid/gy,min(2.4*uU,.27*sz/gy))*smoothstep(1.35,.85,abs(p.x)/sz)*lidR, l2=pen((r-1.05)/gr,min(1.1*uU,.13/gr))*step(p.y,.5*sz)*ringR; eyeL=max(l1,l2); if(uP.w<.35) line=eyeL; eyeA=max(max(l1,l2),ring*(1.-cut)*ringR); } } }
 }
 float later=1.; if(uP.x>.5){ later=smoothstep(0.,.012,uP.w-.05-along+rag); h=mix(.5,h,step(along+.07+.14*h1(vec2(floor(vU.y*8.77+x*121.),7.)),uP.w)); line=max(line*mix(later,1.,step(.001,eyeA)),eyeL); pale*=later; }
 h=mix(h,.5,eClear); line=max(line*(1.-eClear),eDot); pale*=1.-eClear;
 vec3 col=tones(a,b,c,tone,mix(.5,h,.8),hg); float fine=1.-smoothstep(.18,.42,hg); col=mix(col,a*.5,smoothstep(.34,.16,h)*smoothstep(.42,.14,tone)*fine*.55);
 float fr=1.-max(dot(n,V),0.); col=mix(col,vec3(.70,.82,.98),smoothstep(.70,.76,fr+(h-.5)*.05)*smoothstep(.25,.55,n.y)*.8); // sky on the back
 col=mix(col,vec3(.46,.20,.22),smoothstep(.70,.80,fr)*smoothstep(-.30,-.62,n.y)*.38); // last red of the horizon under the belly
 col=mix(col,c*1.05,pale); col=mix(col,INKED,line);
 if(other>0.){ float up_=smoothstep(-.1,.35,ep.y/uEyeAt.z); col=mix(col,min(c*1.08,1.),pen(eD-eRad-.9*uU,1.2*uU)*eBig*other*.8); col=mix(col,INKED,pen(eD-eRad*1.30,1.1*uU)*up_*eBig*other*.8); col=mix(col,vec3(.026,.020,.040),eDot); vec2 g=ep/uEyeAt.z-vec2(.30,.36); col=mix(col,vec3(1.,.95,.86),smoothstep(.27*eR+.7,.27*eR-.7,length(g)*eR)*eBig*eDot); }
 col=night(col,vAt);
 float tk=clamp(uDraw*2.3-1.05-ord*.2,0.,1.), tn=uLeave>.5?smoothstep(-.05,.05,uDraw*1.3-.24-ord+(h-.5)*.22):smoothstep(-.12,.12,tk*1.3-.14-h), al=max(max(line,pale)*ln,tn);
 if(uP.x>.5){ tn=smoothstep(-1.,1.,wet/ga); al=max(max(max(line,pale)*ln,tn),eyeA); vec3 w=wetInk(along); float gloss=1.-smoothstep(uHit.w>.5?1.05:1.2,uHit.w>.5?1.35:1.7,uP.w); col=mix(col,w,tn*(1.-eyeA)*gloss*exp(-max(wet,0.)*20.)*.92); col=mix(col,vec3(1.,.97,.88),tn*(1.-eyeA)*gloss*smoothstep(5.*uU,1.5*uU,wet/ga)*.8); }
 o=vec4(col*al,al); }`; // where nothing is drawn yet the body still hides its shell, or that would be a filled shape instead of a line
const OVER = `#version 300 es
precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D uSheet,uAlone,uSink; void main(){ vec4 s=texture(uSheet,vUv); if(s.a<.002) discard; vec3 li=texture(uAlone,vUv).rgb*texture(uSink,vUv).r, c=s.rgb/s.a; c+=c*li*.9; c=1.-(1.-min(c,1.))*(1.-li); o=vec4(c*s.a,s.a); }`;

const DOT_VS = `#version 300 es
layout(location=0) in vec4 aP; uniform mat4 uVP; uniform float uH,uLens; out float vG; void main(){ gl_Position=uVP*vec4(aP.xyz,1.); vG=aP.w>4.?0.:abs(aP.w)-1.; gl_PointSize=aP.w>4.?uH*(aP.w-4.):uH*(aP.w<0.?max(.030,2.6*uLens/gl_Position.w):max(.013,.55*uLens/gl_Position.w)); }`;
const DOT_FS = `#version 300 es
precision highp float; in float vG; out vec4 o; void main(){ float r=length(gl_PointCoord-.5)*2.; o=vec4(vec3(vG),vG<=0.?smoothstep(1.,.45,r):vG<1.?smoothstep(1.,.10,r):smoothstep(1.,.05,r)); } // an eye is cut clean, lamps sink and rise softly`;
const STROKE_VS = `#version 300 es
layout(location=0) in vec4 aP; layout(location=1) in vec4 aC; out vec2 vT; out vec4 vC; void main(){ gl_Position=vec4(aP.xy,0.,1.); vT=aP.zw; vC=aC; }`;
const STROKE_FS = (NOISE) => `#version 300 es
precision highp float; ${NOISE} in vec2 vT; in vec4 vC; uniform sampler2D uSite,uRaw; uniform vec2 uRes; out vec4 o;
void main(){ if(vC.a<-.5){ float r=length(vT); float g=exp(-r*r*5.)-.0067; o=vec4(vC.rgb*max(g,0.),0.); return; } // light: added
 float v=abs(vT.y), a=smoothstep(0.,1.4,(1.-v)/max(length(vec2(dFdx(vT.y),dFdy(vT.y))),1e-5)), dry=1.-clamp(vC.a,0.,1.); a*=smoothstep(-.06,.06,vn(vec2(vT.y*4.5+vT.x*.11,vT.x*.9))-dry*.62+.10*(1.-v)); // full where it is wet, splitting into hairs where it runs dry
 vec3 li=max(texelFetch(uSite,ivec2(gl_FragCoord.xy),0).rgb-texelFetch(uRaw,ivec2(gl_FragCoord.xy),0).rgb,0.), c=mix(vC.rgb,vec3(1.,.98,.92),smoothstep(.72,1.,vC.a)*smoothstep(.95,.2,v)); c=mix(c*.62,c,smoothstep(1.,.55,vT.y)); o=vec4((1.-(1.-c)*(1.-li))*a,a); }`;
// the leaps: [bird painted, by which one, second the gust strikes, seconds to paint it, seconds the gust is under way]. Always the nearest bird still bare, from the nearest one done
const LEAPS = [[2, 1, 2.50, .70, .34], [0, 1, 2.74, .66, .36], [3, 2, 3.00, .61, .32], [4, 0, 3.22, .57, .31], [5, 4, 3.46, .53, .29], [6, 5, 3.68, .50, .28]];
const LEAVES = 180.6; // film second from which a falling k draws the birds back instead of sketching them in: k must be 1 there
const STOOP = { sink: 8.8, fold: 1.1, tip: [.22, .8], stagger: .35 }; // as in the site's show.js
export async function create(gl, { w, h, site, noise }) {
  const n = site.n, [mod, bin, pw, pb, po, pd, ps] = await Promise.all([
    expose('parts/geese.js', [['export const M = { arm', 'Object.assign(__peek, { LEAD, TRAIL, PRIM, SEC, line, skin, skinN, body }); export const M = { arm'], ["return { name: 'geese', count: n,", "return { A, name: 'geese', count: n,"]]), fetch(`/site/data/show-${n}.bin`).then((r) => r.arrayBuffer()),
    program(gl, WING_VS, WING_FS(noise), 'feathers'), program(gl, BODY_VS, BODY_FS(noise), 'goose'), program(gl, FULL_VS, OVER, 'geese over'), program(gl, DOT_VS, DOT_FS, 'sunk lamps'), program(gl, STROKE_VS, STROKE_FS(noise), 'geese strokes')]);
  const seat = unpack(bin, n).perms.geese, fig = mod.build(n, 1), B = fig.debug, P = new Float32Array(n * 3), G = new Float32Array(n), heroSeat = seat[site.hero], heroBird = fig.bird[heroSeat];
  const load = (m, sizes) => { const v = gl.createVertexArray(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, m.V, gl.STATIC_DRAW); const all = sizes.reduce((a, b) => a + b); let at = 0; sizes.forEach((s, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, s, gl.FLOAT, false, all * 4, at * 4); at += s; }); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.I, gl.STATIC_DRAW); gl.bindVertexArray(null); return { v, n: m.I.length }; };
  const wing = load(wingMesh(mod.peek), [4, 4, 4, 4, 3, 2]), tail = load(tailMesh(), [4, 4, 4, 4, 3, 2]), body = load(bodyMesh(mod.peek), [3, 3, 3]), empty = gl.createVertexArray();
  const sheet = target(gl, w, h, { format: gl.RGBA8, depth: true, samples: min(gl.getParameter(gl.MAX_SAMPLES), w > 2600 ? 4 : 8) });
  const sink = target(gl, w >> 1, h >> 1, { format: gl.RGBA8 }), dots = new Float32Array((n + B.length) * 4), dotBuf = gl.createBuffer(), dotVao = gl.createVertexArray(), facing = B.map(() => 0);
  gl.bindVertexArray(dotVao); gl.bindBuffer(gl.ARRAY_BUFFER, dotBuf); gl.bufferData(gl.ARRAY_BUFFER, dots.byteLength, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null);
  // the seat of the amber drone, in life-size metres: that is where a goose's eye goes
  fig.pose(0, .3, P, G); const hb = B[heroBird], hd = [0, 1, 2].map((c) => P[heroSeat * 3 + c] - hb.m[9 + c]), loc = [0, 3, 6].map((k) => (hd[0] * hb.m[k] + hd[1] * hb.m[k + 1] + hd[2] * hb.m[k + 2]) / hb.S); const shape = form(mod.peek.body), seatAt = [loc[0], loc[1] + hb.heave * ss(.06, .30, loc[0]) * .85, loc[2]], eyeAt = [.3925, .0560, .0086, 0];
  fig.pose(0, SPAN.geese[1], P, G); const top = max(...B.map((b) => b.m[10])), plan = B.map((b) => { const low = top - b.m[10]; return { at: .15 + low / STOOP.sink * STOOP.stagger, tip: mix(...STOOP.tip, clamp(low / 50)) }; });
  const l = hypot(-.42, .78, .46), sun = [-.42 / l, .78 / l, .46 / l], drift = B.map(() => [0, 1, 2].map(() => new Float32Array(30))), mass = new Float32Array(B.length * 30), A = fig.A, went = [0, 0, 0], dive = B.map(() => [0, 0, 0, 0]), err = { mean: 0, max: 0, lag: 0 }, q = [0, 0, 0];
  const otherEye = [.3925, .0550, .0088, 0], eyeZ = (() => { const [c, bh, bw] = shape(otherEye[0]); return bw * sqrt(max(0, 1 - ((otherEye[1] - c) / bh) ** 2)); })(), order = B.map((b, i) => i === heroBird ? 0 : .35 + .65 * ((i * 3) % 7) / 6);
  // one point of the figure through the site's dive, as show.js does it
  function through(b, k, wingLight, x, y, z) {
    const m = b.m, [tip, drop, ld, fold] = dive[k]; q[0] = x; q[1] = y; q[2] = z; if (!tip && !fold && !drop) return q;
    const dx = x - m[9], dy = y - m[10], dz = z - m[11]; let f = dx * m[0] + dy * m[1] + dz * m[2], u = dx * m[3] + dy * m[4] + dz * m[5], s = dx * m[6] + dy * m[7] + dz * m[8]; const ro = .05 * b.S, fr = .1 * b.S;
    if (fold && wingLight) { const g = s < 0 ? -1 : 1, cf = cos(fold), sf = sin(fold), o = s * g - ro, e = f - fr, i = o * cf + e * sf; f = fr + e * cf - o * sf; s = g * (ro + i + (sqrt(i * i + 4) - i) / 2 * min(1, fold * 4)); u += 2.2 * sf * clamp(1 - i / 4); }
    const X = m[0] * f + m[3] * u + m[6] * s, Y = m[1] * f + m[4] * u + m[7] * s, Z = m[2] * f + m[5] * u + m[8] * s, hl = hypot(m[0], m[2]), hx = m[0] / hl, hz = m[2] / hl, on = X * hx + Z * hz, ct = cos(tip), st = sin(tip), by = on * ct + Y * st - on;
    q[0] = m[9] + X + hx * by; q[1] = max(y - drop, m[10] + Y * ct - on * st - drop + ld); q[2] = m[11] + Z + hz * by; return q;
  }
  const place = (g) => clamp(fig.kind[g] ? A[g * 8 + 5] * 11.25 : (A[g * 8] + .41) * 9.89, 0, 8.999); // where along the drift table a light sits
  function fit(late = draw.late) { // pose the figure as the site does, then follow where its drones really are, bird by bird
    const f = site.now.clock, x = f - FILM.turn, u = mix(...SPAN.geese, clamp((f - FILM.geese) / (FILM.turn - FILM.geese))); fig.pose(site.now.idle - late, u, P, G, site.f.bank);
    let sum = 0, worst = 0; B.forEach((b, k) => { const s = x - late - plan[k].at, tip = plan[k].tip * ss(0, 1, s / 5), ta = STOOP.sink / 4, d = dive[k]; d[0] = x > 0 ? tip : 0; d[1] = s <= 0 ? 0 : s < ta ? 2 * s * s : STOOP.sink * (s - ta / 2); d[2] = .494 * b.S * hypot(b.m[0], b.m[2]) * sin(d[0]); d[3] = x > 0 ? STOOP.fold * ss(0, 1, s / 4.4) : 0; for (const r of drift[k]) r.fill(0); b.seen = 0; }); mass.fill(0);
    for (let i = 0; i < n; i++) { const g = seat[i], k = fig.bird[g], b = B[k]; if (g - b.from >= 540 || i === site.hero) continue; const p = through(b, k, fig.kind[g], P[g * 3], P[g * 3 + 1], P[g * 3 + 2]), o = i * 16; const kd = fig.kind[g], at = place(g), j = floor(at), e = at - j, r = drift[k][kd], M0 = k * 30 + kd * 10 + j; for (let c = 0; c < 3; c++) { const v = site.inst[o + c] - p[c]; r[j * 3 + c] += v * (1 - e); r[j * 3 + 3 + c] += v * e; } mass[M0] += 1 - e; mass[M0 + 1] += e; b.seen++; }
    B.forEach((b, k) => drift[k].forEach((r, kd) => { // bins with few drones take their neighbours' word
      const M0 = k * 30 + kd * 10; let W = 0; went.fill(0); for (let j = 0; j < 10; j++) { W += mass[M0 + j]; for (let c = 0; c < 3; c++) went[c] += r[j * 3 + c]; } for (let c = 0; c < 3; c++) went[c] /= W; for (let j = 0; j < 10; j++) for (let c = 0; c < 3; c++) r[j * 3 + c] = (r[j * 3 + c] + went[c] * 1.5) / (mass[M0 + j] + 1.5); }));
    if (draw.check) { const own = err.bird = B.map(() => [0, 0, 0]); for (let i = 0; i < n; i++) { const g = seat[i], k = fig.bird[g], b = B[k]; if (g - b.from >= 540) continue; const p = through(b, k, fig.kind[g], P[g * 3], P[g * 3 + 1], P[g * 3 + 2]), o = i * 16, at = place(g), j = floor(at), t = at - j, r = drift[k][fig.kind[g]], e = hypot(...[0, 1, 2].map((c) => site.inst[o + c] - p[c] - mix(r[j * 3 + c], r[j * 3 + 3 + c], t))); sum += e; worst = max(worst, e); const off = hypot(site.inst[o] - p[0], site.inst[o + 1] - p[1], site.inst[o + 2] - p[2]); own[k][0] += off / b.seen; own[k][1] = max(own[k][1], off); own[k][2] = b.w; if (i === site.hero) err.hero = off; } err.mean = sum / B.reduce((a, b) => a + b.seen, 0); err.max = worst; err.shift = drift.map((d) => +hypot(d[0][12], d[0][13], d[0][14]).toFixed(2)); }
  }
  // ---------- the painting ----------
  const inkBuf = gl.createBuffer(), inkVao = gl.createVertexArray(), INKS = 8 * 24000, inks = new Float32Array(INKS); let used = 0;
  gl.bindVertexArray(inkVao); gl.bindBuffer(gl.ARRAY_BUFFER, inkBuf); gl.bufferData(gl.ARRAY_BUFFER, inks.byteLength, gl.DYNAMIC_DRAW); for (const i of [0, 1]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16); } gl.bindVertexArray(null);
  const rnd = (i) => { const v = sin(i * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); }, CREAM = [1, .90, .68], AMBER = [1, .52, .12], BLUE = [.56, .75, 1], tint = (a, b, t) => a.map((v, i) => mix(v, b[i], clamp(t)));
  // a point of bird k in the world: x forward, y up, z to its right, life size; kd: 0 body, 1 or 2 wing, at: its place in the drift table
  const world = (k, kd, x, y, z, at) => { const b = B[k], m = b.m, S = b.S, j = min(8, floor(clamp(at, 0, 8.999))), t = clamp(at, 0, 9) - j, r = drift[k][kd]; return [0, 1, 2].map((c) => m[9 + c] + (m[c] * x + m[3 + c] * y + m[6 + c] * z) * S + mix(r[j * 3 + c], r[j * 3 + 3 + c], t)); };
  const onBody = (k, x, y, z) => world(k, 0, x, y - B[k].heave * ss(.06, .30, x) * .85, z, (x + .41) * 9.89);
  const onWing = (k, sg, s, x) => { const W = B[k].W, f = clamp(s / .8) * (K - 1), i = min(K - 2, floor(f)), e = f - i, a = i * 9, p = [0, 1, 2].map((c) => mix(W[a + c], W[a + 9 + c], e) + (x - .1) * mix(W[a + 3 + c], W[a + 12 + c], e)); return world(k, sg > 0 ? 1 : 2, p[0], p[1], p[2] * sg, s * 11.25); };
  // a stroke through points of the world: [place, half width in metres, colour, wetness], never thinner than lo nor thicker than hi thousandths of the picture
  const flat = [];
  function stroke(pts, lo, hi) {
    const V = site.f.viewProj, asp = w / h; flat.length = 0; for (const [p, r, c, wet, d] of pts) { const q = V[3] * p[0] + V[7] * p[1] + V[11] * p[2] + V[15]; if (q < 1.5) { if (flat.length > 1) break; flat.length = 0; continue; } flat.push([(V[0] * p[0] + V[4] * p[1] + V[8] * p[2] + V[12]) / q * asp, (V[1] * p[0] + V[5] * p[1] + V[9] * p[2] + V[13]) / q, r <= 0 ? 0 : clamp(r[0] * site.f.proj[5] / q, lo * .002, hi * .002) * r[1], c, wet, d]); }
    const N = flat.length; if (N < 2 || used + N * 48 > INKS) return; let prev = null;
    for (let i = 0; i < N; i++) { const a = flat[max(0, i - 1)], b = flat[min(N - 1, i + 1)], o = flat[i], dx = b[0] - a[0], dy = b[1] - a[1], l = hypot(dx, dy) || 1, nx = -dy / l * o[2], ny = dx / l * o[2], now = [[o[0] + nx, o[1] + ny, 1, o], [o[0] - nx, o[1] - ny, -1, o]]; if (prev) for (const [X, Y, v, q] of [prev[0], prev[1], now[0], now[0], prev[1], now[1]]) { inks[used++] = X / asp; inks[used++] = Y; inks[used++] = q[5]; inks[used++] = v; inks[used++] = q[3][0]; inks[used++] = q[3][1]; inks[used++] = q[3][2]; inks[used++] = q[4]; } prev = now; }
  }
  function glow(p, size, c) { const V = site.f.viewProj, q = V[3] * p[0] + V[7] * p[1] + V[11] * p[2] + V[15]; if (q < 1.5 || used + 48 > INKS) return; const X = (V[0] * p[0] + V[4] * p[1] + V[8] * p[2] + V[12]) / q, Y = (V[1] * p[0] + V[5] * p[1] + V[9] * p[2] + V[13]) / q, r = size * site.f.proj[5] / q; for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [-1, 1], [1, -1], [1, 1]]) { inks[used++] = X + a * r * h / w; inks[used++] = Y + b * r; inks[used++] = a; inks[used++] = b; inks[used++] = c[0]; inks[used++] = c[1]; inks[used++] = c[2]; inks[used++] = -1; } }
  // who is struck where: worked out once, on a still pose, so that it never changes its mind
  const TIPS = [[.04, .80], [.04, -.80], [.494, 0], [-.40, 0]], TIP = (k, i) => i < 2 ? onWing(k, i ? -1 : 1, .775, .035) : onBody(k, TIPS[i][0], .025, 0), leaps = new Map(); fig.pose(82, .1, P, G);
  for (const [k, from, at, D, fly] of LEAPS) { let best = null, dd = 1e9; for (const i of [0, 1]) for (const j of [0, 1, 2, 3]) { const a = TIP(from, i), b = TIP(k, j), d = hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) * (j > 1 ? 1.25 : 1); if (d < dd) { dd = d; best = [i, j]; } } const hit = TIPS[best[1]], reach = max(...[[.04, .85], [.04, -.85], [.494, 0], [-.40, 0]].map((p) => hypot(p[0] - hit[0], p[1] - hit[1]))); leaps.set(k, { k, from, at, D, fly, tip: best[0], hit, to: best[1], reach }); }
  const RUN = .605 + (TIPX - eyeAt[0]) + .24, lineAt = (t) => { const p = clamp((t - .40) / 1.06); return RUN * (.80 * p + .20 * p * p); }; // how far the brush has run, in metres
  const local = (i, t) => i === heroBird ? t : t - leaps.get(i).at, done = (i, t) => i === heroBird ? ss(1.65, 2.3, t) : ss(.25, .85, local(i, t) / leaps.get(i).D);
  function paintOf(U, i, t) { // the uniforms of one bird's painting
    const own = i === heroBird, l = leaps.get(i), x = local(i, t); if (own) { const f = lineAt(x) - (x < .4 ? 1 : 0); gl.uniform4f(U.uP, 1, x, f + max(0, x - 1.46) * 3, f - .07 + max(0, x - 1.46) * 3); gl.uniform4f(U.uHit, 0, 0, 0, 1); } else { const sp = (l.D - .17) / l.reach, f = x / sp; gl.uniform4f(U.uP, 1, x, f, f - .06); gl.uniform4f(U.uHit, l.hit[0], l.hit[1], sp, 0); }
  }
  // the brush itself: from the eye along the gape to the end of the bill, there it parts, over crown and back and under chin and belly to the tail
  function brush(t, near) {
    const F = lineAt(t); if (t < .4 || t > 1.72) return; const first = TIPX - eyeAt[0], b = B[heroBird], m = b.m, f = site.f, wide = 1 - ss(1.44, 1.70, t);
    for (const sd of [1, -1]) { const pts = [], from = max(0, F - .34), LB = max(.02, F - from); for (let i = 0; i <= 44; i++) { const d = mix(F, from, i / 44), back = F - d, x = d < first ? eyeAt[0] + d : TIPX - (d - first); if (x < -.402) continue; let p; if (d < first) { const [c, bh, bw] = shape(x), y = mix(eyeAt[1], .029, ss(0, first, d)), z = bw * sqrt(max(0, 1 - ((y - c) / (bh + 1e-4)) ** 2)) * near * 1.04; p = onBody(heroBird, x, y, z); } else { const xx = max(x, -.28), [c, bh, bw] = shape(xx), o = onBody(heroBird, xx, c, 0), e = [0, 1, 2].map((q) => f.eye[q] - o[q]), vy = e[0] * m[3] + e[1] * m[4] + e[2] * m[5], vz = e[0] * m[6] + e[1] * m[7] + e[2] * m[8]; const vx = e[0] * m[0] + e[1] * m[1] + e[2] * m[2], [c0, h0, w0] = shape(xx - .004), [c1, h1, w1] = shape(xx + .004), A1 = bw * (vy - vx * (c1 - c0) / .008), B1 = bh * vz, D1 = vx * ((h1 - h0) * bw + (w1 - w0) * bh) / .016, ph = Math.atan2(A1, B1), op = Math.acos(clamp(D1 / (hypot(A1, B1) + 1e-9), -1, 1)), a = (sin(ph + op) > sin(ph - op)) === (sd > 0) ? ph + op : ph - op; const k = ss(-.24, -.40, x); p = onBody(heroBird, x, mix(c + bh * sin(a), .021, k), mix(bw * cos(a), near * .055 * sd, k)); }
        const w = min(1, back / .016) ** .6 * max(0, 1 - back / LB) ** 1.2 * wide; pts.push([p, [.36, w], tint(AMBER, CREAM, d / .34), clamp(1.05 - back * 3.4), back * 60]); } if (pts.length > 2) stroke(pts, 2.8, 9); }
  }
  // the eye takes light: a short flare and a few ticks of the pen thrown outward
  function ignite(t, near) {
    if (t > .75) return; const [c, bh, bw] = shape(eyeAt[0]), z = near * bw * sqrt(max(0, 1 - ((eyeAt[1] - c) / bh) ** 2)), S = B[heroBird].S, p = onBody(heroBird, eyeAt[0], eyeAt[1], z), fl = ss(.02, .13, t) * (1 - ss(.16, .55, t)); if (fl > 0) { glow(p, mix(1.3, 3.0, ss(0, .3, t)), [.72 * fl, .33 * fl, .07 * fl]); glow(p, .7, [.6 * fl, .46 * fl, .24 * fl]); }
    [[2.15, 1, 0], [1.25, .72, .035], [2.95, .62, .06], [.45, .5, .085], [3.75, .42, .10]].forEach(([a, l, wait]) => { const q = clamp((t - .11 - wait) / .34); if (q <= 0 || q >= 1) return; const head = 1 - (1 - q) ** 3, tail = ss(.25, 1, q), pts = []; for (let i = 0; i <= 10; i++) { const u = mix(head, tail, i / 10), r = .0150 + .036 * l * u, bend = a + .10 * u; pts.push([onBody(heroBird, eyeAt[0] + r * cos(bend), eyeAt[1] + r * sin(bend), z * 1.15), [.070, sin(PI * min(1, .12 + .88 * (i / 10)))], tint(CREAM, AMBER, i / 10), .7, i * .3]); } stroke(pts, 1.2, 5); });
  }
  // drops and flecks off the wing: they leave the feather that has just opened and go the way the wing really moves
  const swing = (sg) => { const a = [0, 0, 0, 0], b = [0, 0, 0, 0]; for (let i = 0; i < n; i++) { const g = seat[i], kd = fig.kind[g]; if (fig.bird[g] !== heroBird) continue; const t = kd === 0 ? b : kd === (sg > 0 ? 1 : 2) && A[g * 8 + 5] > .55 ? a : null; if (t) { for (let c = 0; c < 3; c++) t[c] += site.inst[i * 16 + 12 + c]; t[3]++; } } return [0, 1, 2].map((c) => a[c] / a[3] - b[c] / b[3]); }, FLECKS = Array.from({ length: 54 }, (_, i) => { const a = rnd(i), far = rnd(i + 200) < .36, prim = rnd(i + 400) < .68, j = floor(a * (prim ? 10 : 13)); return { sg: far ? -1 : 1, s: prim ? mod.peek.PRIM[j].t[0] : mod.peek.SEC[j].t[0], x: prim ? mod.peek.PRIM[j].t[1] : mod.peek.SEC[j].t[1], at: (prim ? 2.02 + j * .028 : 1.80 + j * .022) + rnd(i + 600) * .22, go: mix(18, 46, rnd(i + 800) ** 1.5), out: mix(.7, 1.5, rnd(i + 900)), life: mix(.32, .5, rnd(i + 1000)), size: mix(.16, .62, rnd(i + 1100) ** 2.4), long: rnd(i + 1200) < .55 ? 1 : .32, side: rnd(i + 1300) - .5 }; });
  function flecks(t) {
    if (t < 1.75 || t > 3.1) return; const swings = { 1: swing(1), [-1]: swing(-1) };
    for (const e of FLECKS) { const a = t - e.at; if (a <= 0 || a >= e.life) continue; const p = onWing(heroBird, e.sg, e.s, e.x), root = onWing(heroBird, e.sg, e.s * .72, e.x + .10), v = swings[e.sg], o = [0, 1, 2].map((c) => p[c] - root[c]), vl = hypot(...v) || 1, ol = hypot(...o) || 1, dir = [0, 1, 2].map((c) => v[c] / vl * 1.0 + o[c] / ol * e.out), up = B[heroBird].m, pos = (u) => { const g = e.go * (1 - Math.exp(-4.2 * u)) / 4.2; return [0, 1, 2].map((c) => p[c] + dir[c] * g + up[c] * e.side * g * .5 - (c === 1 ? 5 * u * u : 0)); };
      const u = a / e.life, len = (.075 * e.long + .012) * (1 - u * .6), r = e.size * (1 - u ** 2.2), pts = []; for (let i = 0; i <= 7; i++) { const z = i / 7; pts.push([pos(max(0, a - len * z)), [r, sqrt(max(0, 1 - (1 - min(1, z * 4)) ** 2)) * (1 - z) ** .7], tint(CREAM, BLUE, .25 + z * .9), .74, z]); } stroke(pts, .8, 6); }
  }
  // the gust that carries the paint to the next bird
  function gust(l, t) {
    const lead = .16, x = (t - (l.at - l.fly - lead)) / (l.fly + lead); if (x <= 0 || x > 2) return; const sg = l.tip ? -1 : 1, a = TIP(l.from, l.tip), z = TIP(l.k, l.to), d = [0, 1, 2].map((c) => z[c] - a[c]), L = hypot(...d), m = B[l.from].m, out = m.slice(6, 9).map((v) => v * sg), into = onBody(l.k, .05, .03, 0);
    const c2 = [0, 1, 2].map((c) => a[c] + d[c] * .80 - m[c] * L * .10 + (c === 1 ? L * .20 : 0)), way = [onWing(l.from, sg, .16, .02), onWing(l.from, sg, .45, .06), a, [0, 1, 2].map((c) => a[c] + d[c] * .30 + out[c] * L * .20 + (c === 1 ? L * .20 : 0)), c2, z, [0, 1, 2].map((c) => mix(z[c], into[c], .6))], N = way.length - 1;
    const at = (u) => { const g = clamp(u) * N, i = min(N - 1, floor(g)), k = g - i, p0 = way[max(0, i - 1)], p1 = way[i], p2 = way[i + 1], p3 = way[min(N, i + 2)]; return [0, 1, 2].map((c) => .5 * (2 * p1[c] + (p2[c] - p0[c]) * k + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * k * k + (3 * p1[c] - p0[c] - 3 * p2[c] + p3[c]) * k * k * k)); }, run = (q) => clamp(q * .857); // it strikes at x = 1, 5/6 of the way along
    [[0, 1, 0, .62], [.05, .36, 1.7, .5], [.02, .26, -2.1, .55], [.12, .30, 3.3, .42], [.09, .20, -3.7, .45], [.17, .16, 5., .36]].forEach(([wait, thick, off, long], n) => { const head = run(x - wait), tail = run((x - wait - long) * 1.45); if (head <= tail + .004) return; const pts = []; for (let i = 0; i <= 48; i++) { const q = i / 48, u = mix(head, tail, q), p = at(u), w = sin(PI * u) ** 1.5 * off * (1 + .4 * sin(u * 8 + n * 2)) * clamp(L / 40, .6, 1.6); for (let c = 0; c < 3; c++) p[c] += (m[3 + c] * .9 - m[c] * .4) * w; pts.push([p, [.72 * thick, min(1, q * 11) ** .6 * (1 - q) ** .7], tint(CREAM, BLUE, q * 1.7 + n * .07), clamp((n ? .74 : 1.03) - q * .92), u * L * .35]); } stroke(pts, n ? 1.1 : 3.0, n ? 3.2 : 8.5); });
    const q = clamp((t - l.at) / .22); if (q > 0 && q < 1) for (let i = 0; i < 7; i++) { const w = (rnd(i + l.k * 31) - .5) * 2.6, r = (1 - (1 - q) ** 2) * mix(4, 10, rnd(i + l.k * 57)), r0 = r * ss(0, 1, q), dir = [0, 1, 2].map((c) => (z[c] - c2[c]) / hypot(...[0, 1, 2].map((e) => z[e] - c2[e])) * cos(w) + m[3 + c] * sin(w)), pts = []; for (let j = 0; j <= 6; j++) pts.push([[0, 1, 2].map((c) => z[c] + dir[c] * mix(r, r0, j / 6)), [.17, sin(PI * (j + .4) / 6.8)], CREAM, .8, j]); stroke(pts, .7, 3); } // where it strikes, it bursts
  }
  const tex = (k, t, at) => { gl.activeTexture(gl.TEXTURE0 + k); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(at, k); };
  function draw({ k, seed = 0, raw, to = null, paint }) {
    if (k <= 0 || paint < 0) return; const painting = paint !== undefined && paint < 5; used = 0;
    fit(); const f = site.f, leaving = !painting && site.now.clock > LEAVES, kk = leaving ? .5 - sin(Math.asin(clamp(1 - 2 * k, -1, 1)) / 3) : k, share = (i) => leaving ? clamp(kk * (1 + .3 * order[i]) - .3 * order[i]) : clamp(k * 1.35 - .35 * order[i]);
    // kk: the film eases k in and out; undone here, so that the pens draw back at one speed
    B.forEach((b, i) => { const m = b.m, a = [0, 1, 2].map((c) => f.eye[c] - m[9 + c]), d = hypot(...a); facing[i] = (a[0] * m[6] + a[1] * m[7] + a[2] * m[8]) / d; b.sunk = ss(170, 90, d) * (painting ? (i === heroBird ? ss(.42, .6, paint) : done(i, paint)) : ss(.25, .8, share(i))); });
    let lo = 0, hi = n; for (let i = 0; i < n; i++) { const g = seat[i], j = fig.bird[g], kd = fig.kind[g], far = kd ? 1 - ss(-.15, .15, facing[j] * (kd === 1 ? 1 : -1)) : 0, o = i * 16, low = far > .02 && B[j].sunk > .01, at = (low ? lo++ : --hi) * 4; for (let c = 0; c < 3; c++) dots[at + c] = site.inst[o + c]; dots[at + 3] = low ? -(1 + mix(1, .10, far * B[j].sunk)) : 2; } // the far ones first, then whoever stands before them gets his light back
    let eyes = 0; B.forEach((b, i) => { // no lamp shines through an eye that is drawn; the amber one is its own light
      const on = painting ? (i === heroBird ? 0 : done(i, paint)) : leaving ? ss(.15, .35, share(i)) : ss(.45, .8, share(i)); if (i === heroBird || on < .02) return; const m = b.m, x = otherEye[0] * b.S, y = (otherEye[1] - b.heave * .85) * b.S, z = eyeZ * b.S * (facing[i] < 0 ? -1 : 1), p = through(b, i, false, m[9] + m[0] * x + m[3] * y + m[6] * z, m[10] + m[1] * x + m[4] * y + m[7] * z, m[11] + m[2] * x + m[5] * y + m[8] * z), r = drift[i][0], g = (otherEye[0] + .41) * 9.89, j = floor(g), V = f.viewProj, at = (n + eyes) * 4;
      for (let c = 0; c < 3; c++) dots[at + c] = p[c] + mix(r[j * 3 + c], r[j * 3 + 3 + c], g - j); const far = V[3] * dots[at] + V[7] * dots[at + 1] + V[11] * dots[at + 2] + V[15]; if (far < 2) return; dots[at + 3] = 4 + on * max(.0050, 2.1 * otherEye[2] * b.S * f.proj[5] / far); eyes++; });
    sink.bind(); gl.disable(gl.DEPTH_TEST); gl.clearColor(1, 1, 1, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE); gl.useProgram(pd.p); gl.uniformMatrix4fv(pd.u.uVP, false, f.viewProj); gl.uniform1f(pd.u.uH, h >> 1); gl.uniform1f(pd.u.uLens, f.proj[5] / 2); gl.bindBuffer(gl.ARRAY_BUFFER, dotBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, dots); gl.bindVertexArray(dotVao); if (lo) gl.drawArrays(gl.POINTS, 0, n); if (eyes) gl.drawArrays(gl.POINTS, n, eyes); gl.bindBuffer(gl.ARRAY_BUFFER, null);
    sheet.bind(); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const common = (U) => { gl.uniformMatrix4fv(U.uVP, false, f.viewProj); gl.uniform3fv(U.uEye, f.eye); gl.uniform3fv(U.uSun, sun); gl.uniform1f(U.uSeed, seed % 97); gl.uniform1f(U.uU, h * .001); };
    const bird = (U, b, i, side, flat) => { const m = b.m; gl.uniform3f(U.uX, m[0], m[1], m[2]); gl.uniform3f(U.uY, m[3], m[4], m[5]); gl.uniform3f(U.uZ, m[6], m[7], m[8]); gl.uniform3f(U.uO, m[9], m[10], m[11]); gl.uniform3fv(U.uDrift, drift[i][U === pb.u || flat ? 0 : side > 0 ? 1 : 2]); gl.uniform4fv(U.uDive, dive[i]); gl.uniform1f(U.uFold, dive[i][3]); gl.uniform1f(U.uS, b.S); gl.uniform1f(U.uSide, side); gl.uniform1f(U.uHeave, b.heave); gl.uniform1f(U.uDraw, share(i)); gl.uniform1f(U.uLeave, leaving ? 1 : 0); gl.uniform1f(U.uBird, i); if (painting) paintOf(U, i, paint); else gl.uniform4f(U.uP, 0, 0, 0, 0); }, bare = (i) => painting && local(i, paint) <= 0;
    gl.useProgram(pb.p); common(pb.u); gl.uniform2f(pb.u.uRes, w, h); gl.uniform4fv(pb.u.uEyeAt, eyeAt); gl.bindVertexArray(body.v);
    B.forEach((b, i) => { if (bare(i)) return; bird(pb.u, b, i, 1); gl.uniform1f(pb.u.uHero, i === heroBird ? 1 : 0); gl.uniform1f(pb.u.uFocal, f.proj[5] * h * .5 * b.S); gl.uniform4fv(pb.u.uEyeAt, i === heroBird ? eyeAt : otherEye); for (const shell of [0, 1]) { gl.uniform1f(pb.u.uShell, shell); gl.drawElements(gl.TRIANGLES, body.n, gl.UNSIGNED_SHORT, 0); } });
    gl.useProgram(pw.p); common(pw.u);
    B.forEach((b, i) => { if (bare(i)) return; gl.uniform1f(pw.u.uNearSide, facing[i] < 0 ? -1 : 1); gl.uniform3fv(pw.u.uW, b.W); gl.uniform1f(pw.u.uLoad, b.load); const side = facing[i]; gl.bindVertexArray(wing.v); gl.uniform1f(pw.u.uFlat, 0); for (const sd of [1, -1]) { bird(pw.u, b, i, sd); gl.uniform1f(pw.u.uNear, ss(-.15, .15, side * sd)); gl.drawElements(gl.TRIANGLES, wing.n, gl.UNSIGNED_SHORT, 0); }
      gl.bindVertexArray(tail.v); bird(pw.u, b, i, 1, true); gl.uniform1f(pw.u.uNear, 1); gl.uniform1f(pw.u.uFlat, 1); gl.drawElements(gl.TRIANGLES, tail.n, gl.UNSIGNED_SHORT, 0); });
    sheet.resolve(); const alone = site.alone(); // the lamps by themselves: measured as picture less evening, houses and windows behind would show through the paint
    gl.disable(gl.DEPTH_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, to); gl.viewport(0, 0, w, h); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.bindVertexArray(empty); gl.useProgram(po.p); tex(0, sheet.tex, po.u.uSheet); tex(1, alone, po.u.uAlone); tex(3, sink.tex, po.u.uSink); gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (painting) { const near = facing[heroBird] < 0 ? -1 : 1; brush(paint, near); ignite(paint, near); flecks(paint); leaps.forEach((l) => gust(l, paint)); if (used) { gl.useProgram(ps.p); tex(0, site.tex, ps.u.uSite); tex(1, raw, ps.u.uRaw); gl.bindVertexArray(inkVao); gl.bindBuffer(gl.ARRAY_BUFFER, inkBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, inks, 0, used); gl.drawArrays(gl.TRIANGLES, 0, used / 8); gl.bindBuffer(gl.ARRAY_BUFFER, null); } }
    gl.disable(gl.BLEND); gl.bindVertexArray(null); gl.activeTexture(gl.TEXTURE0);
  }
  // Before the site draws its lamps: the amber one is lifted from its seat, low on the cheek, to the eye of the drawn head. Up between film 158 and 166, back between 183 and 186
  let lifted = null; const home = [0, 0, 0];
  draw.before = () => { const f = site.now.clock, e = ss(158, 166, f) * (1 - ss(183, 186, f)); if (e <= 0) return; const I = site.inst, o = site.hero * 16; if (lifted !== I) { lifted = I; for (let c = 0; c < 3; c++) home[c] = I[o + c]; } for (let c = 0; c < 3; c++) I[o + c] = home[c];
    fit(); const b = B[heroBird], m = b.m, at = (p, dy) => { const x = p[0] * b.S, y = (p[1] + dy) * b.S, z = p[2] * b.S; return [...through(b, heroBird, false, m[9] + m[0] * x + m[3] * y + m[6] * z, m[10] + m[1] * x + m[4] * y + m[7] * z, m[11] + m[2] * x + m[5] * y + m[8] * z)]; }, dy = -b.heave * .85, s = at(seatAt, dy), t = at([eyeAt[0], eyeAt[1], eyeZ * 1.03], dy); for (let c = 0; c < 3; c++) I[o + c] = home[c] + (t[c] - s[c]) * e; };
  // The beat of the bird with the amber eye. From idle on: when its next downstroke begins and ends, in the site's idle seconds
  draw.downstroke = (idle, i = heroBird) => { const b = B[i], T = 13.8, w = (t) => { const a = 2 * PI * (t / T - b.phase) + .10 * sin(2 * PI * t / (T * 6) + b.w1); return a - .12 * (1 - cos(a)); }, turn = (t) => ((w(t) % (2 * PI)) + 2 * PI) % (2 * PI); let t = idle; const inside = turn(t) < PI; if (inside) while (turn(t) < PI) t -= .02; else while (turn(t) >= PI) t += .02; const begin = t; t += .04; while (turn(t) < PI) t += .02; return { begin, end: t }; };
  draw.head = () => { fit(); return { at: onBody(heroBird, .40, .03, 0), m: Array.from(B[heroBird].m) }; };
  draw.late = 0; draw.check = false; draw.err = err; draw.fit = fit; draw.eyeAt = eyeAt; draw.hero = [heroSeat, heroBird, loc]; return draw;
}

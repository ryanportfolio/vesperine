// fullbuild.ai, as its homepage does it. The film opens on the homepage's own print: liquid gold, halftone marble, then
// the wordmark in melted ink, which breaks into the site's 29 rows of dots. Night opens behind the dots, they light up,
// and they are drones: they fly together into the one amber lamp. At the end lamps come up and set the wordmark in the
// sky, and it melts into solid ink again. Times are seconds since the moment came (s).
import { createLivePress, layout } from './brand/press.js';
import { HOUSE } from './brand/house.js';
import { program, target, FULL_VS } from '/site/js/parts/gl.js';
const clamp = (x) => Math.max(0, Math.min(1, x)), io = (x) => { x = clamp(x); return x * x * (3 - 2 * x); }, io5 = (x) => { x = clamp(x); return x * x * x * (x * (6 * x - 15) + 10); }, mix = (a, b, k) => a + (b - a) * k;
const rnd = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const BAYER = [0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36, 14, 46, 6, 38, 60, 28, 52, 20, 62, 30, 54, 22, 3, 35, 11, 43, 1, 33, 9, 41, 51, 19, 59, 27, 49, 17, 57, 25, 15, 47, 7, 39, 13, 45, 5, 37, 63, 31, 55, 23, 61, 29, 53, 21];
const WORD = 'fullbuild.ai', ROWS = 29;
export const OPEN = { print: [0, 2.45], paper: [2.05, 2.85], word: [2.25, 2.95], dots: [3.35, 3.95], night: [4.15, 5.05], fly: [4.75, 5.95] };
export const CLOSE = { rise: [0, 1.7], melt: [2.1, 3.0] };

const PLATE = (NOISE) => `#version 300 es
precision highp float; in vec2 vUv; out vec4 o; ${NOISE}
uniform sampler2D uPress,uMask; uniform vec2 uRes,uFrom,uEye; uniform vec4 uBox; uniform vec3 uInk; uniform float uPaper,uNight,uWord,uBreak,uShow,uPrint,uLit,uTop; float u;
float dots(vec2 p,float s){ vec2 q=fract(p/(s*u))-.5; return clamp(length(q)*1.4142,0.,1.); }
void main(){ u=uRes.y*.001; vec2 px=vec2(vUv.x,1.-vUv.y)*uRes; vec3 col=vec3(0.); float al=0.;
  if(uShow>0.){ // the plate: print, then paper, then a hole into the night, each taking over in dots
    vec2 q=(px-uRes*.5)/uRes.y; col=texture(uPress,vUv).rgb; float g=dots(px,13.);
    float k=(uPaper*2.35-length(q*vec2(.72,1.)))/.42; vec3 paper=vec3(.933,.937,.992)*(1.-.035*dot(q,q)); col=mix(col,paper,smoothstep(-.06,.06,k*1.15-g)); al=1.;
    float n=(uNight*2.75-length((px-uFrom)/uRes.y))/.5; al=1.-smoothstep(-.06,.06,n*1.15-dots(px,19.)); }
  // melted ink: the letters are blurred and cut back low, so strokes swell, corners round and neighbours run together
  vec2 m=(px-uBox.xy)/uBox.zw; if(uWord>0.&&all(greaterThan(m,vec2(0.)))&&all(lessThan(m,vec2(1.)))){ float a=0.; { vec2 q=1.6/uBox.zw*(uRes.y/1080.)*step(uTop,m.y); for(int i=-2;i<=2;i++) for(int j=-2;j<=2;j++) a+=texture(uMask,m+vec2(i,j)*q).a*.04; } float wave=.03*sin(m.y*9.+uWord*6.), front=uWord*1.32-.12, soft=smoothstep(front,front-.16,m.x+wave);
    a*=mix(.35,1.,soft); float cut=mix(.52,.21,soft), w=clamp(length(vec2(dFdx(a),dFdy(a)))*.75,.007,.03); float ink=smoothstep(cut-w,cut+w,a)*step(.001,soft);
    float brk=smoothstep(-.05,.05,(uBreak*1.3-.1-m.x)/.10-dots(px-uBox.xy,uBox.w/u/29.)); ink*=1.-brk*step(.0001,uBreak);
    vec3 c=uInk; if(uLit>0.){ float up=clamp(m.y,0.,1.); c=mix(uInk,vec3(1.,.80,.50),up*up*.55*uLit); } col=mix(col*al,c,ink); al=max(al,ink); o=vec4(col*(ink>0.?1.:1.),al); if(ink<1.) o=vec4(mix(col,col,0.),al); return; }
  o=vec4(col*al,al); }`;
const DOT_VS = `#version 300 es
layout(location=0) in vec4 aD; layout(location=1) in vec4 aE; uniform vec2 uRes; uniform float uGlow; out vec2 q; flat out vec4 e; flat out float r;
void main(){ vec2 c=vec2(gl_VertexID&1,(gl_VertexID>>1)&1)*2.-1.; r=aD.z; e=aE; float R=mix(r+1.5,r*1.+uRes.y*.012+r*3.,aE.y*uGlow); if(r<=0.||aD.w<=0.){ gl_Position=vec4(2.); return; } q=c*R; e.w=aD.w; vec2 p=aD.xy+q; gl_Position=vec4(p.x/uRes.x*2.-1.,1.-p.y/uRes.y*2.,0.,1.); }`;
const DOT_FS = `#version 300 es
precision highp float; in vec2 q; flat in vec4 e; flat in float r; uniform vec3 uInk; uniform vec2 uRes; out vec4 o;
void main(){ float d=length(q), a=clamp(r-d+.5,0.,1.); vec3 lamp=mix(vec3(1.,.86,.62),vec3(1.,.42,.06),e.x); vec3 c=mix(mix(uInk,vec3(.93,.44,.05),e.x),mix(lamp,vec3(1.),.45*smoothstep(r,0.,d)),e.y); float h=e.y*exp(-d*d/(uRes.y*uRes.y*.0000135+r*r*2.2))*.42; vec3 g=lamp*h*(1.-a); o=vec4((c*a+g)*e.w,a*e.w); }`;

export async function create(gl, { w, h, noise }) {
  document.fonts.add(await new FontFace('Fullbuild Ink', `url(${new URL('/trailer/brand/roboto-serif-cond-600.woff2', location)})`).load());
  const DUSK = `#version 300 es
precision highp float; in vec2 vUv; uniform float uK; out vec4 o; void main(){ float y=1.-vUv.y, a=smoothstep(.17,.325,y)*smoothstep(.505,.395,y)*.86*uK; a+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.*step(.004,a); o=vec4(vec3(.010,.018,.052)*a,a); }`; // behind the closing words the evening sinks as a whole, from edge to edge: no patch
  const [pk, pp, pd] = await Promise.all([program(gl, FULL_VS, DUSK, 'closing dusk'), program(gl, FULL_VS, PLATE(noise), 'fullbuild plate'), program(gl, DOT_VS, DOT_FS, 'fullbuild dots')]), vao = gl.createVertexArray(), dv = gl.createVertexArray(), buf = gl.createBuffer(), S = w / 3840;
  // the homepage's print, on a canvas of its own at our size
  const film = Object.assign(document.createElement('canvas'), { width: w, height: h }), pgl = film.getContext('webgl2', { alpha: true, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: true }), press = createLivePress(film, pgl), g = layout({ clientWidth: 1600, clientHeight: 900 });
  while (!press.ready()) await new Promise((r) => setTimeout(r, 8));
  const tex = (tw, th, lin = gl.LINEAR) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, tw, th); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, lin], [gl.TEXTURE_MAG_FILTER, lin], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; };
  const pressTex = tex(w, h);
  // A lockup: the wordmark (and the house mark over it) as blurred ink, and as the dots the homepage makes of it.
  function lockup(wide, cx, cy, mark) {
    const c = document.createElement('canvas').getContext('2d'); c.font = '500 100px "Fullbuild Ink"'; const z = (wide / c.measureText(WORD).width) * 100, pad = Math.round(z * 0.16), hh = Math.round(z * 1.02), top = mark ? Math.round(z * mark) : 0, W = Math.round(wide) + pad * 2, H = hh + top + pad; c.canvas.width = W; c.canvas.height = H;
    const cell = (z * 1.02) / ROWS * 1.12, base = top + hh * 0.86; const word = () => { c.font = `500 ${z}px "Fullbuild Ink"`; c.textBaseline = 'alphabetic'; c.fillStyle = c.strokeStyle = '#000'; c.fillText(WORD, pad, base); }, house = () => { if (mark) { const m = (z * mark) / 56; c.save(); c.translate(W / 2 - 50 * m, base - z * 0.86 - 84 * m); c.scale(m, m); c.lineWidth = 2.6; c.lineJoin = 'round'; for (const l of HOUSE.lines) { c.beginPath(); l.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); } c.beginPath(); HOUSE.right.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.fill(); c.restore(); } };
    word(); const cols = Math.ceil(W / cell), rows = Math.ceil(H / cell), s = document.createElement('canvas').getContext('2d', { willReadFrequently: true }); s.canvas.width = cols; s.canvas.height = rows; s.imageSmoothingQuality = 'high'; s.drawImage(c.canvas, 0, 0, W, H, 0, 0, W / cell, H / cell); const A = s.getImageData(0, 0, cols, rows).data, x0 = cx - W / 2, y0 = cy - (base - z * 0.36), D = [];
    c.font = `500 ${z}px "Fullbuild Ink"`; const iAt = pad + c.measureText('fullbu').width + c.measureText('i').width / 2; // the dot of the first i: its lamps are amber
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) { const tone = (A[(y * cols + x) * 4 + 3] / 255) * 5; let l = Math.floor(tone); if (tone - l > (BAYER[(y & 7) * 8 + (x & 7)] + 0.5) / 64) l++; if (!l) continue; const X = (x + 0.5) * cell, Y = (y + 0.5) * cell; D.push({ x: x0 + X, y: y0 + Y, r: (cell * 0.44 * l) / 5, u: X / W, amber: Math.abs(X - iAt) < z * 0.13 && Y < base - z * 0.56 && Y > base - z * 0.86 ? 1 : 0, k: rnd(D.length) }); }
    c.clearRect(0, 0, W, H); c.filter = `blur(${z * 0.024 * 1.2}px)`; word(); c.filter = `blur(${2.2 * S}px)`; house(); c.filter = 'none'; const t = tex(W, H); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, c.canvas); return { t, D, box: [x0, y0, W, H], cell, top: (top + z * 0.03) / H };
  }
  const intro = lockup(3420 * S, 1920 * S, 1190 * S, 0.42), outro = lockup(1690 * S, 1920 * S, 502 * S, 0.40), most = Math.max(intro.D.length, outro.D.length), data = new Float32Array(most * 8);
  gl.bindVertexArray(dv); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW); for (const i of [0, 1]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16); gl.vertexAttribDivisor(i, 1); } gl.bindVertexArray(null);
  const INK = [0.161, 0.157, 0.141], CREAM = [1, 0.945, 0.84], part = (s, [a, b]) => clamp((s - a) / (b - a));

  function plate(L, o) {
    gl.useProgram(pp.p); gl.bindVertexArray(vao); const U = pp.u; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, pressTex); gl.uniform1i(U.uPress, 0); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, L.t); gl.uniform1i(U.uMask, 1); gl.uniform2f(U.uRes, w, h); gl.uniform4f(U.uBox, ...L.box); gl.uniform2f(U.uFrom, ...(o.from || [0, 0])); gl.uniform3fv(U.uInk, o.ink);
    for (const [n, v] of Object.entries({ uPaper: o.paper || 0, uNight: o.night || 0, uWord: o.word || 0, uBreak: o.brk || 0, uShow: o.show ? 1 : 0, uTop: L.top, uLit: o.lit || 0 })) if (U[n]) gl.uniform1f(U[n], v); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function lamps(n, ink) { if (!n) return; gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, n * 8); gl.useProgram(pd.p); gl.bindVertexArray(dv); gl.uniform2f(pd.u.uRes, w, h); gl.uniform1f(pd.u.uGlow, 1); gl.uniform3fv(pd.u.uInk, ink); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); }

  // dot: where the amber lamp is on screen, in pixels from the upper left
  return ({ s, mode = 'open', dot = [w / 2, h / 3], to = null }) => {
    const open = mode === 'open', L = open ? intro : outro; let n = 0; const put = (x, y, r, a, amber, lit) => { const j = n++ * 8; data[j] = x; data[j + 1] = y; data[j + 2] = r; data[j + 3] = a; data[j + 4] = amber; data[j + 5] = lit; };
    if (open && s < OPEN.paper[1]) { press(g, 0.25 + s * 1.36, w / (1600 * Math.min(devicePixelRatio, 2))); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, pressTex); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, film); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); }
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.bindFramebuffer(gl.FRAMEBUFFER, to); gl.viewport(0, 0, w, h);
    if (open) {
      const night = io(part(s, OPEN.night)), brk = io(part(s, OPEN.dots)), from = L.D.find((d) => d.amber) || L.D[0];
      for (const d of L.D) { const on = clamp((brk * 1.3 - 0.1 - d.u) / 0.10); if (on <= 0) continue; const far = Math.hypot(d.x - from.x, d.y - from.y) / h, lit = io((night * 2.75 - far) / 0.4), f = io5((s - OPEN.fly[0] - 0.42 * d.k * clamp(far / 1.2)) / 0.85), a = Math.atan2(d.y - dot[1], d.x - dot[0]) + f * f * (1.6 + d.k), R = Math.hypot(d.x - dot[0], d.y - dot[1]) * (1 - f);
        const x = dot[0] + Math.cos(a) * R, y = dot[1] + Math.sin(a) * R; put(x, y, mix(d.r * (0.6 + 0.4 * io(on)), 2.6 * S, f * 0.9 + 0.55 * lit * 0) * (1 - 0.35 * lit), f >= 1 ? 0 : 1 - clamp((f - 0.9) * 10), Math.max(d.amber * io((s - OPEN.dots[1] + 0.1) / 0.25), 0.8 * f), lit); }
      if (s < OPEN.night[1] + 0.05 || brk < 1) plate(L, { show: s < OPEN.night[1] + 0.3, paper: io(part(s, OPEN.paper)), night, from: [from.x, from.y], word: io(part(s, OPEN.word)) * (brk < 1 ? 1 : 0), brk, ink: INK });
      lamps(n, INK);
    } else {
      const melt = io(part(s, CLOSE.melt)), dusk = io((s - 1.2) / 1.8); if (dusk > 0) { gl.useProgram(pk.p); gl.bindVertexArray(vao); gl.uniform1f(pk.u.uK, dusk); gl.drawArrays(gl.TRIANGLES, 0, 3); }
      for (const d of L.D) { const f = io5((s - CLOSE.rise[0] - 0.75 * (0.35 * d.k + 0.65 * d.u)) / 1.05); if (f <= 0) continue; const ax = d.x + (d.k - 0.5) * 620 * S, ay = 905 * S + 60 * S * rnd(d.x), m = Math.sin(f * Math.PI) * (d.k - 0.5) * 240 * S; put(mix(ax, d.x, f) + m, mix(ay, d.y, f), mix(2.2 * S, d.r * 0.86, f), clamp(f * 5) * (1 - clamp((melt * 1.42 - 0.27 - d.u) / 0.10)), d.amber, 1); }
      if (melt > 0) plate(L, { word: melt, ink: CREAM, lit: 1 }); lamps(n, CREAM);
    }
    gl.disable(gl.BLEND); gl.bindVertexArray(null);
  };
}

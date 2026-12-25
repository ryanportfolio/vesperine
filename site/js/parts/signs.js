// Signs: buttons edged by small flights of lights. Canvas 2D, no dependency.
//   flyButton(element, options)  lights parked around a button's edge (or under a text link) that lift on a press
//   drive('page') + tick(now)    run every sign from the page's own frame loop; drive('own') is the default
// Every light is a small aircraft: thrust limit, top speed, braking distance, attitude lag. Nothing is eased.

/* ------------------------------------------------------------------ flight
   Position control is the square-root controller used by multirotor autopilots: far away the wanted speed is the one
   that can still be braked in the distance left, close in it falls off linearly. Thrust is limited and lags.     */
const POS = 8, VEL = 26, LAG = .03, BRAKE = .7, STEP = 1 / 120;
class Flight {
  constructor(n) { this.n = n; for (const k of ['x', 'y', 'z', 'vx', 'vy', 'vz', 'ax', 'ay', 'az', 'tx', 'ty', 'gx', 'gy', 'glow', 'spin', 't0', 'p1', 'p2', 'wx', 'wy']) this[k] = new Float32Array(n); this.phase = new Uint8Array(n); }
  steer(i, tx, ty, tz, vmax, amax, h) {
    const ex = tx - this.x[i], ey = ty - this.y[i], ez = tz - this.z[i], d = Math.sqrt(ex * ex + ey * ey + ez * ez), lin = amax * BRAKE / (POS * POS);
    let s = d > lin ? Math.sqrt(2 * amax * BRAKE * (d - lin / 2)) : d * POS; if (s > vmax) s = vmax;
    const q = d > 1e-6 ? s / d : 0;
    let ax = (ex * q - this.vx[i]) * VEL, ay = (ey * q - this.vy[i]) * VEL, az = (ez * q - this.vz[i]) * VEL;
    const m = Math.sqrt(ax * ax + ay * ay + az * az); if (m > amax) { const k = amax / m; ax *= k; ay *= k; az *= k; }
    this.ax[i] += (ax - this.ax[i]) * LAGK; this.ay[i] += (ay - this.ay[i]) * LAGK; this.az[i] += (az - this.az[i]) * LAGK;
    this.vx[i] += (this.ax[i] + this.wx[i]) * h; this.vy[i] += (this.ay[i] + this.wy[i]) * h; this.vz[i] += this.az[i] * h;
    this.x[i] += this.vx[i] * h; this.y[i] += this.vy[i] * h; this.z[i] += this.vz[i] * h;
    return d;
  }
  still(i) { this.vx[i] = this.vy[i] = this.vz[i] = this.ax[i] = this.ay[i] = this.az[i] = 0; }
}
const LAGK = 1 - Math.exp(-STEP / LAG);

/* ------------------------------------------------------------------ light sprites */
const paint = document.createElement('canvas').getContext('2d');
const rgb = c => { paint.fillStyle = '#000'; paint.fillStyle = c; const s = paint.fillStyle; if (s[0] === '#') return [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)); return s.match(/[\d.]+/g).slice(0, 3).map(Number); };
const ink = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
const HALO = 4.6, sprites = new Map();
function lamp(r, core, edge, dpr) {
  const key = [r.toFixed(2), core, edge, dpr].join('|'); if (sprites.has(key)) return sprites.get(key);
  const h = Math.ceil(r * HALO * dpr) + 1, c = document.createElement('canvas'); c.width = c.height = h * 2;
  const g = c.getContext('2d'), k = r * dpr / h, C = rgb(core), E = rgb(edge), W = C.map(v => Math.round(v + (255 - v) * .42)), f = g.createRadialGradient(h, h, 0, h, h, h);
  for (const [s, col, a] of [[0, W, 1], [k * .55, W, 1], [k * .9, C, .82], [k * 1.2, C, .36], [k * 1.6, E, .15], [k * 2.6, E, .055], [k * 3.6, E, .018], [1, E, 0]]) f.addColorStop(Math.min(1, s), ink(col, a));
  g.fillStyle = f; g.fillRect(0, 0, h * 2, h * 2);
  const out = { c, h }; sprites.set(key, out); return out;
}
function pool(color, dpr) { // light falling on a button's face
  const key = 'pool' + color + dpr; if (sprites.has(key)) return sprites.get(key);
  const h = 32, c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), C = rgb(color), f = g.createRadialGradient(h, h, 0, h, h, h);
  for (let i = 0; i <= 8; i++) { const t = i / 8; f.addColorStop(t, ink(C, Math.pow(1 - t * t, 2))); } g.fillStyle = f; g.fillRect(0, 0, 64, 64);
  const out = { c, h }; sprites.set(key, out); return out;
}

function rotors(color, dpr) { // four rotor discs, drawn for a machine at height 46 and scaled from there
  const key = 'rotors' + color + dpr; if (sprites.has(key)) return sprites.get(key);
  const h = Math.ceil(6 * dpr), c = document.createElement('canvas'); c.width = c.height = h * 2; const g = c.getContext('2d'); g.fillStyle = color;
  for (let k = 0; k < 4; k++) { g.beginPath(); g.arc(h + (k & 1 ? 4.05 : -4.05) * dpr, h + (k & 2 ? 3.3 : -3.3) * dpr, .72 * dpr, 0, 7); g.fill(); }
  const out = { c, h }; sprites.set(key, out); return out;
}

/* ------------------------------------------------------------------ one driver for every sign */
const signs = new Set(), still = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false }, forced = typeof matchMedia === 'function' ? matchMedia('(forced-colors: active)') : { matches: false };
let mode = 'own', onWake = null, raf = 0, timer = 0, last = -1, styled = false, seer = null, sizer = null;
const byEl = new Map();
export const stats = { ms: 0, frames: 0, drawn: 0 };

/** 'own' (default): signs run themselves and sleep when nothing moves. 'page': call tick(now) from the page's frame loop. */
export function drive(m, wakeCb = null) { mode = m; onWake = wakeCb; cancelAnimationFrame(raf); clearTimeout(timer); raf = timer = 0; if (m === 'own') wake(); }
/** Advance and draw every sign that has something to do. now in ms (requestAnimationFrame clock). Returns ms until the next frame is needed. */
export function tick(now) {
  const dt = last < 0 ? 1 / 60 : Math.max(0, (now - last) / 1000); last = now;
  const t0 = performance.now(); let next = Infinity, drawn = 0;
  for (const s of signs) { s.wait -= dt * 1000; if (s.wait <= 12) { s.wait = s.frame(now / 1000); drawn++; } if (s.wait < next) next = s.wait; }
  stats.ms = performance.now() - t0; stats.frames++; stats.drawn = drawn;
  return next;
}
function loop(now) {
  raf = 0;
  if (now - last < 15) { raf = requestAnimationFrame(loop); return; } // never above 60 a second, evenly spaced on faster displays
  rest(tick(now));
}
function rest(next) {
  if (mode !== 'own' || raf) return;
  clearTimeout(timer); timer = 0;
  if (next <= 20) raf = requestAnimationFrame(loop); else if (next < 1e8) timer = setTimeout(() => { timer = 0; if (!raf) raf = requestAnimationFrame(loop); }, next - 12);
}
function wake() { if (mode !== 'own') { onWake?.(); return; } if (!raf) { clearTimeout(timer); timer = 0; if (performance.now() - last > 200) last = -1; raf = requestAnimationFrame(loop); } }
const poke = s => { s.wait = 0; wake(); };

const refit = () => { for (const s of signs) s.layout(); };
const calmChange = () => { for (const s of [...signs]) s.restart(); };
function shared(on) {
  const f = on ? 'addEventListener' : 'removeEventListener';
  window[f]('resize', refit); document.fonts?.[f]('loadingdone', refit); still[f]?.('change', calmChange);
  if (on) {
    seer = new IntersectionObserver(list => { for (const e of list) byEl.get(e.target)?.forEach(s => s.view(e)); }, { threshold: [0, .12, .3, .6, .95] });
    sizer = new ResizeObserver(list => { for (const e of list) byEl.get(e.target)?.forEach(s => s.layout()); });
  } else { seer.disconnect(); sizer.disconnect(); cancelAnimationFrame(raf); clearTimeout(timer); raf = timer = 0; last = -1; }
}
function dress() {
  if (styled) return; styled = true; const st = document.createElement('style'); st.dataset.signs = ''; st.textContent = `
.sign-canvas{position:absolute;left:0;top:0;display:block;max-width:none;max-height:none;margin:0;pointer-events:none;user-select:none}
.sign-button{isolation:isolate}.sign-button>.sign-canvas{z-index:-1}
:where(.sign-button:focus-visible){outline:1.5px solid currentColor;outline-offset:7px}
@media print{.sign-canvas{display:none}}`; document.head.append(st);
}
function join(s) { if (!signs.size) shared(true); signs.add(s); const l = byEl.get(s.el) || []; l.push(s); byEl.set(s.el, l); seer.observe(s.el); sizer.observe(s.el); }
function leave(s) { signs.delete(s); byEl.delete(s.el); seer?.unobserve(s.el); sizer?.unobserve(s.el); if (!signs.size) shared(false); }
export function destroyAll() { for (const s of [...signs]) s.destroy(); }

class Sign {
  constructor(el, o) {
    dress(); this.el = el; this.o = o; this.wait = 0; this.seen = false; this.clock = 0; this.prev = -1; this.f = null;
    this.canvas = document.createElement('canvas'); this.canvas.className = 'sign-canvas'; this.canvas.setAttribute('aria-hidden', 'true');
    this.c = this.canvas.getContext('2d');
    if (getComputedStyle(el).position === 'static') { el.style.position = 'relative'; this.madeRelative = true; }
  }
  // put the canvas over a box given in client pixels, never wider than the page, so it cannot add a scroll bar
  place(l, t, r, b) {
    const cv = this.canvas; cv.style.left = cv.style.top = '0px'; cv.style.width = cv.style.height = '1px';
    const at = cv.getBoundingClientRect(), page = document.documentElement.clientWidth; // reads the element's own origin, whatever its display
    l = Math.floor(Math.max(l, 0)); r = Math.ceil(Math.min(r, page)); t = Math.floor(t); b = Math.ceil(b);
    if (!(r > l && b > t)) { r = l + 1; b = t + 1; }
    const d = this.dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.style.left = l - at.left + 'px'; cv.style.top = t - at.top + 'px'; cv.style.width = r - l + 'px'; cv.style.height = b - t + 'px';
    const w = Math.round((r - l) * d), h = Math.round((b - t) * d); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    this.left = l; this.top = t; this.w = r - l; this.h = b - t;
  }
  delta(now) { const dt = this.prev < 0 ? 1 / 60 : Math.min(.07, Math.max(0, now - this.prev)); this.prev = now; this.clock += dt; return dt; }
  unmount() { leave(this); this.canvas.remove(); if (this.madeRelative) this.el.style.position = ''; }
}

/* ------------------------------------------------------------------ buttons */
class Button extends Sign {
  constructor(el, o) {
    super(el, { edge: 'auto', color: '#ffe6c4', cool: '#b9ccff', glow: '#ffbd80', rest: .42, pitch: 7, radius: 1.15, lift: 46, beat: .32, strip: true, ...o });
    this.awake = false; this.hover = this.focus = this.down = false; this.air = 0; this.key = ''; this.pressAt = null;
    el.classList.add('sign-button'); el.append(this.canvas);
    this.on = { pointerenter: e => { if (e.pointerType !== 'touch') { this.hover = true; this.at(e); this.rouse(); } }, pointerleave: e => { this.hover = this.down = false; this.at(e); this.rouse(); },
      pointerdown: e => { this.at(e); this.pressAt = [e.clientX, e.clientY]; this.down = true; this.rouse(); }, pointerup: () => { this.down = false; this.rouse(); }, pointercancel: () => { this.down = false; this.rouse(); },
      focus: () => { let v = true; try { v = el.matches(':focus-visible'); } catch {} if (!v) return; this.focus = true; if (!this.hover) this.from = 0; this.rouse(); }, blur: () => { this.focus = false; this.rouse(); },
      click: e => { if (e.detail && (e.clientX || e.clientY)) this.at(e); this.press(); } };
    for (const k in this.on) el.addEventListener(k, this.on[k], { passive: true });
    this.from = 0; this.layout(); join(this);
  }
  at(e) { const b = this.canvas.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top, f = this.f; let best = 1e9; if (f) for (let i = 0; i < f.n; i++) { const q = (f.gx[i] - x) ** 2 + (f.gy[i] - y) ** 2; if (q < best) { best = q; this.from = i; } } }
  layout() {
    const el = this.el, cs = getComputedStyle(el), box = el.getBoundingClientRect(); if (!box.width) return;
    const bare = cs.display === 'inline' || (parseFloat(cs.paddingTop) < 4 && parseFloat(cs.borderTopWidth) === 0 && /, 0\)$|transparent/.test(cs.backgroundColor)), under = this.o.edge === 'underline' || (this.o.edge === 'auto' && bare), d = Math.min(2, window.devicePixelRatio || 1);
    const key = [box.width.toFixed(1), box.height.toFixed(1), box.left.toFixed(0), cs.borderTopLeftRadius, d, document.documentElement.clientWidth, el.textContent].join('|'); if (key === this.key) return; this.key = key;
    const L = this.o.lift, r = this.o.radius; this.under = under; const pts = [];
    if (under) {
      let rects = []; const rg = document.createRange(); rg.selectNodeContents(el); if (this.canvas.parentNode === el) rg.setEndBefore(this.canvas); for (const q of rg.getClientRects()) if (q.width > 2 && q.height > 4 && !rects.some(p => Math.abs(p.bottom - q.bottom) < 4 && Math.abs(p.left - q.left) < 4)) rects.push(q);
      if (!rects.length) rects = [box]; const size = parseFloat(cs.fontSize), P = Math.min(this.o.pitch, 6);
      this.place(box.left - 26, box.top - 30, box.right + 26, box.bottom + 30); this.lines = [];
      for (const q of rects) { const n = Math.max(3, Math.round(q.width / P)), y = q.bottom - (q.height - size) * .5 + size * .16; this.lines.push([q.left - this.left, y - this.top, q.width]); for (let i = 0; i <= n; i++) pts.push([q.left + q.width * i / n - this.left, y - this.top, 0, .55, i * q.width / n]); }
      this.ring = 0;
    } else {
      const eye = Math.max(230, box.width * 1.5), open = eye / (eye - L * 1.12) - 1, spread = box.width / 2 * open + 28; this.place(box.left - spread, box.top - box.height / 2 * open - L * .47 - 26, box.right + spread, box.bottom + 22);
      const x = box.left - this.left, y = box.top - this.top, w = box.width, h = box.height, R = Math.max(0, Math.min(parseFloat(cs.borderTopLeftRadius) * (cs.borderTopLeftRadius.includes('%') ? Math.min(w, h) / 100 : 1) || 0, h / 2, w / 2));
      const sw = w - 2 * R, sh = h - 2 * R, q = Math.PI * R / 2, per = 2 * (sw + sh) + 4 * q; let n = Math.max(16, Math.min(150, Math.round(per / this.o.pitch)));
      const seg = [[sw, u => [x + R + u, y, 0, -1]], [q, u => arc(x + w - R, y + R, -Math.PI / 2 + u / (R || 1))], [sh, u => [x + w, y + R + u, 1, 0]], [q, u => arc(x + w - R, y + h - R, u / (R || 1))], [sw, u => [x + w - R - u, y + h, 0, 1]], [q, u => arc(x + R, y + h - R, Math.PI / 2 + u / (R || 1))], [sh, u => [x, y + h - R - u, -1, 0]], [q, u => arc(x + R, y + R, Math.PI + u / (R || 1))]];
      function arc(cx, cy, a) { return [cx + R * Math.cos(a), cy + R * Math.sin(a), Math.cos(a), Math.sin(a)]; }
      const put = (u) => { for (const [l, g] of seg) { if (u < l) return g(u); u -= l; } return seg[0][1](0); };
      if (R < 3) { let u = 0; for (let k = 0; k < 8; k += 2) { const l = seg[k][0] + 2 * seg[k + 1][0] * 0, m = Math.max(2, Math.round(l / this.o.pitch)); for (let i = 0; i < m; i++) pts.push([...put(u + l * i / m), u + l * i / m]); u += seg[k][0] + seg[k + 1][0]; } }
      else { n = 2 * Math.round(n / 2); const o = sw / 2; for (let i = 0; i < n; i++) pts.push([...put((o + per * i / n) % per), per * i / n]); } // starts at the top centre, so both halves match
      this.ring = per; this.box = [x, y, w, h, R];
    }
    const n = pts.length, f = this.f = new Flight(n); this.arc = new Float32Array(n); this.nx = new Float32Array(n); this.ny = new Float32Array(n); this.order = new Float32Array(n); this.goal = new Uint8Array(n); this.from = Math.min(this.from, n - 1);
    for (let i = 0; i < n; i++) { const p = pts[i]; f.x[i] = f.gx[i] = p[0]; f.y[i] = f.gy[i] = p[1]; this.nx[i] = p[2]; this.ny[i] = p[3]; this.arc[i] = p[4]; const a = Math.sin(i * 91.7 + 2) * 43758.5453, b = Math.sin(i * 47.3 + 5) * 24634.6345; f.p1[i] = a - Math.floor(a); f.p2[i] = b - Math.floor(b); }
    this.span = under ? pts[n - 1][4] || 1 : this.ring; this.cx = box.left + box.width / 2 - this.left; this.cy = box.top + box.height / 2 - this.top; this.eye = Math.max(230, box.width * 1.5); this.air = 0;
    this.awake = !this.wanted(); this.rouse(true); poke(this);
  }
  wanted() { return this.hover || this.focus || this.down; }
  far(i) { const a = Math.abs(this.arc[i] - this.arc[this.from]); return this.ring ? Math.min(a, this.ring - a) : a; }
  rouse(force) { const w = this.wanted(); if (w === this.awake && !force) return; this.awake = w; const f = this.f; if (!f) return; const run = Math.max(900, this.span * 1.9); for (let i = 0; i < f.n; i++) if (f.phase[i] === 0) f.t0[i] = this.clock + (still.matches ? 0 : this.far(i) / run); poke(this); }
  /** Send the lights up. Called by the element's click; safe to call at any time, also while they are flying. */
  press() {
    const f = this.f; if (!f) return; if (still.matches) { poke(this); return; }
    const n = f.n; for (let i = 0; i < n; i++) { f.t0[i] = this.clock + this.far(i) / 2600 + f.p1[i] * .03; if (f.phase[i] !== 2) f.phase[i] = 1; }
    this.top0 = this.clock + .44 + this.o.beat; const gap = Math.min(.011, .62 / n); // then one after another, both ways round from where it was pressed
    const by = [...Array(n).keys()].sort((a, b) => this.far(a) - this.far(b)); by.forEach((i, k) => (this.order[i] = this.top0 + k * gap)); poke(this);
  }
  view(e) { this.seen = e.isIntersecting; if (this.seen) poke(this); }
  frame(now) {
    if (!this.f) return 1e9; const f = this.f, dt = this.delta(now), t = this.clock, rest = this.o.rest, L = this.o.lift * (this.under ? .62 : 1), amax = 900, steps = Math.max(1, Math.round(dt / STEP)), h = Math.min(dt / steps, 1 / 60); let busy = 0, air = 0;
    for (let i = 0; i < f.n; i++) {
      if (f.phase[i] === 1 && t >= f.t0[i]) f.phase[i] = 2;
      if (f.phase[i] === 2 && t >= this.order[i]) f.phase[i] = 3;
      const p = f.phase[i];
      if (p < 2) {
        const want = p === 1 || this.awake ? 1 : 0, go = t >= f.t0[i] || p === 1, rate = want ? .16 : .55;
        if (go) f.spin[i] = want ? Math.min(1, f.spin[i] + dt / rate) : Math.max(0, f.spin[i] - dt / rate); if (f.spin[i] !== want) busy++;
        const g = rest + (1 - rest) * f.spin[i]; f.glow[i] += (g - f.glow[i]) * Math.min(1, dt * 14); if (still.matches) { f.glow[i] = g; } else if (Math.abs(g - f.glow[i]) > .01) busy++;
        if (p === 1) busy++; continue;
      }
      busy++; air++; f.spin[i] = 1; f.glow[i] += (1.25 - f.glow[i]) * Math.min(1, dt * 9);
      const tier = i & 1, out = 2 + 8 * tier, z = L * (tier ? 1.08 : .84), dx = this.nx[i] * out + Math.sin(t * 2.1 + f.p1[i] * 6) * .7, dy = this.ny[i] * out * .8 + Math.sin(t * 1.7 + f.p2[i] * 6) * .7; // neighbours part: every other one flies higher and wider
      for (let k = 0; k < steps; k++) {
        if (p === 2) f.steer(i, f.gx[i] + dx, f.gy[i] + dy, z, 420, amax, h);
        else { const d = f.steer(i, f.gx[i], f.gy[i], Math.max(0, f.z[i] > 9 ? f.z[i] - 30 : 0), f.z[i] > 12 ? 190 : 62, amax, h); if (f.z[i] < .5 && d < .6) { f.x[i] = f.gx[i]; f.y[i] = f.gy[i]; f.z[i] = 0; f.still(i); f.phase[i] = 0; f.glow[i] = 1.5; f.t0[i] = t + .12; break; } }
      }
    }
    this.air = air; this.draw(); if (!busy || (!this.seen && !air)) { this.prev = -1; return 1e9; } return 0;
  }
  face(c, d) { const [x, y, w, h, R] = this.box; c.beginPath(); c.moveTo((x + R) * d, y * d); c.arcTo((x + w) * d, y * d, (x + w) * d, (y + h) * d, R * d); c.arcTo((x + w) * d, (y + h) * d, x * d, (y + h) * d, R * d); c.arcTo(x * d, (y + h) * d, x * d, y * d, R * d); c.arcTo(x * d, y * d, (x + w) * d, y * d, R * d); c.closePath(); }
  draw() {
    const f = this.f, c = this.c, d = this.dpr, n = f.n, o = this.o, s = lamp(o.radius, o.color, o.cool, d), big = lamp(o.radius * 1.5, o.color, o.cool, d), po = pool(o.glow, d), tilt = this.under ? 0 : .42;
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; c.clearRect(0, 0, c.canvas.width, c.canvas.height);
    if (!this.under) { // light on the face: tight and bright under a parked lamp, wide and faint under one that has climbed
      c.save(); this.face(c, d); c.clip(); c.globalCompositeOperation = 'lighter';
      for (let i = 0; i < n; i++) { const z = f.z[i], R = (9 + z * .62) * d, a = f.glow[i] * f.glow[i] * .17 / (1 + z * z / 260); if (a < .012) continue; c.globalAlpha = Math.min(1, a); c.drawImage(po.c, f.x[i] * d - R, f.y[i] * d - R, R * 2, R * 2); }
      c.restore();
    }
    if (o.strip) { c.globalAlpha = .3; c.lineWidth = Math.max(1, Math.round(d * .75)); if (this.under) { c.fillStyle = o.cool; for (const [x, y, w] of this.lines) c.fillRect(x * d, Math.round(y * d), w * d, c.lineWidth); } else { c.strokeStyle = o.cool; this.face(c, d); c.stroke(); } }
    c.globalCompositeOperation = 'lighter'; const E = this.eye; let frames = false;
    for (let i = 0; i < n; i++) {
      const z = f.z[i];
      if (z < .3) { c.globalAlpha = Math.min(1, f.glow[i]); c.drawImage(s.c, f.x[i] * d - s.h, f.y[i] * d - s.h); if (f.glow[i] > 1.02) { c.globalAlpha = f.glow[i] - 1; c.drawImage(big.c, f.x[i] * d - big.h, f.y[i] * d - big.h); } continue; }
      const k = E / (E - z), x = this.cx + (f.x[i] - this.cx) * k, y = this.cy + (f.y[i] - this.cy) * k - z * tilt, m = s.h * (1 + z * .0075); f.wx[i] = x; f.wy[i] = y; frames = true; c.globalAlpha = Math.min(1, f.glow[i]); c.drawImage(s.c, x * d - m, y * d - m, m * 2, m * 2);
    }
    if (frames) { const ro = rotors(o.cool, d); c.globalAlpha = .62; // four rotors come into view around the lamp as the machine nears the eye
      for (let i = 0; i < n; i++) { const z = f.z[i]; if (z < 5) continue; const m = ro.h * (.37 + z * .0136); c.drawImage(ro.c, (f.wx[i] + f.ax[i] * .0012) * d - m, f.wy[i] * d - m, m * 2, m * 2); }
      f.wx.fill(0); f.wy.fill(0); }
  }
  update() { this.key = ''; this.layout(); }
  restart() { this.update(); }
  destroy() { if (!signs.has(this)) return; for (const k in this.on) this.el.removeEventListener(k, this.on[k]); this.unmount(); this.el.classList.remove('sign-button'); }
}

const able = () => typeof document !== 'undefined' && !forced.matches && typeof IntersectionObserver === 'function' && typeof ResizeObserver === 'function' && !!paint;
const none = el => ({ el, canvas: null, count: 0, takeOff() {}, land() {}, press() {}, update() {}, destroy() {} });
/** Park lights on the edge of a button, or under an inline link. Returns { el, canvas, press(), update(), destroy() }. */
export function flyButton(el, options = {}) { return able() ? new Button(el, options) : none(el); }

// Page side: text at once, then the evening. The show plays by itself once the visitor has begun to scroll, and the page's scroll position follows it.
import { spring } from './scroll.js';
import { FILM as F } from './show.js';
import { RIDERS } from './camera.js';
import { createRoute, SCENES, HOME } from './route.js';
import { createEntry } from './entry.js';
import { flyButton, drive, tick as flySigns } from './parts/signs.js';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const q = new URLSearchParams(location.search), root = document.documentElement, canvas = $('#sky');
const reduceQ = matchMedia('(prefers-reduced-motion: reduce)'), touch = matchMedia('(hover: none)').matches, small = Math.min(innerWidth, innerHeight) < 600;
const n = q.has('n') ? +q.get('n') : small || (touch && innerWidth < 1100) ? 1792 : 4096;
const fmt = (x) => Math.round(x).toLocaleString('en-US'), smooth = (x) => { x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); };
let E = null, dead = false, still = reduceQ.matches, userPlay = false; // dead: the show stopped for good, the still picture stands in. still: pictures only, one per section (reduced motion, or paused)
const asPictures = () => still && !userPlay;
const entry = createEntry({ ask: !still && !location.hash && !q.has('open') && !q.has('nogl') && 'WebGL2RenderingContext' in window, say: (s) => say(s) }); // ?open: straight to the opening

// --- scenes on the page and in the film: route.js knows where each one begins
// Words belong to the picture, not to the scroll position: the film seconds between which a scene's words stand, for everyone who flies by.
const SHOW = { hero: [-1, F.home + 3], one: [F.one - 2, F.lift - 0.6], takeoff: [F.lift + 0.8, F.lift + 19], geese: [F.geese - 4, F.turn + 1], whale: [F.whale + 4.5, F.away + 1], wind: [F.seed - 3, F.down - 1], landing: [F.down + 39.5, F.end + 1] }; // the landing words leave by `alone`, below
const scenes = $$('[data-scene]').map((el) => ({ el, id: el.dataset.scene, pin: $('.pin', el), top: 0, h: 0, in: 0, want: el.dataset.scene === 'hero', here: false, off: 0 })), route = createRoute();
const shadeEls = $$('[data-shade]').map((el) => ({ el, k: +el.dataset.shade, x: 0, y: 0, w: 0, h: 0, pin: el.closest('.pin'), scene: scenes.find((s) => s.el === el.closest('[data-scene]')) || { el: el.closest('section'), top: 0, plain: true } }));
let vh = innerHeight, maxY = 1, scrolled = 0;
let sizeTall = 0, headBoxes = [], headH = 80, sizeW = innerWidth, sizeH = innerHeight, anchor = null; const layer = () => $('[data-scroll-layer]');
function measure() {
  vh = innerHeight; headH = $('.top').offsetHeight; const L = layer(), base = L ? L.getBoundingClientRect().top : -scrollY, tops = {};
  for (const s of scenes) { const r = s.el.getBoundingClientRect(); s.top = tops[s.id] = r.top - base; s.h = r.height; s.span = Math.max(0, s.h - (s.pin?.offsetHeight || vh)); }
  headBoxes = ['.mark', '.top nav', '.pause i'].map((q) => $(q).getBoundingClientRect()).flatMap((r) => [r.left + r.width / 2, r.top + r.height / 2, r.width / 2 + 4, Math.min(12, r.height / 2 + 2)]);
  maxY = Math.max(1, scenes.at(-1).top + scenes.at(-1).h - vh); tops.end = maxY; route.layout(tops); seen = ours = scrollY;
  for (const e of shadeEls) { if (e.scene.plain) e.scene.top = e.scene.el.getBoundingClientRect().top - base; const r = e.el.getBoundingClientRect(), host = (e.pin || e.scene.el).getBoundingClientRect(); e.x = r.left + r.width / 2; e.y = r.top - host.top + r.height / 2; e.w = r.width / 2; e.h = r.height / 2; }
  // a phone that turns keeps its place in the show, not its pixel
  const tall = scenes[0].h, turned = innerWidth !== sizeW || (sizeTall && Math.abs(tall - sizeTall) > 1); sizeTall = tall; sizeW = innerWidth; sizeH = innerHeight; if (turned && anchor && (!E || asPictures())) { const y = place(anchor); jumpTo(y); setTimeout(() => { if (Math.abs(scrollY - y) > 2 && performance.now() - inputAt > 400) jumpTo(place(anchor)); }, 260); return; }
  ready = true; update(scrolled);
}
let inputAt = 0;
const marks = () => scenes.flatMap((s) => (s.id === 'end' ? [maxY] : [s.top, s.top + s.span])), jumpTo = (y) => { seen = ours = y = Math.round(y); scrollTo({ top: y, behavior: 'instant' }); window.smoothScroll?.y.jump(-y); update(y); };
function place([i, k]) { const m = marks(); return m[i] + (m[Math.min(i + 1, m.length - 1)] - m[i]) * k; }
function pin(y) { const m = marks(); let i = 0; while (i < m.length - 2 && y >= m[i + 1]) i++; return [i, Math.min(1, Math.max(0, (y - m[i]) / Math.max(1, m[i + 1] - m[i])))]; }
const smoothOn = () => 'smoothScroll' in root.dataset;
let current = '', movedAt = 0, ready = false;

// --- the visitor's hand. Forward starts the show, back holds it; how fast and how far makes no difference, so nobody can miss a part.
// The browser's own scrolling stays for reduced motion, without WebGL, and when the show is slow to load.
let eager = false, ours = 0, strayAt = 0, deafTill = 0, seen = 0, landed = 0, push = 0, pushAt = 0, calm = false, finger = null; // eager: asked to start before the show was there. ours: where the show put the page. seen: where it is. calm: what is left of a swing of the wheel counts for nothing after a pause or a jump. strayAt: something else moved the page (scroll bar, Back, focus, find)
const live = () => !dead && !(asPictures() && reduceQ.matches) && (!!E || (performance.now() < 6000 && 'WebGL2RenderingContext' in window && !q.has('nogl')));
function forward() { if (entry.open) entry.choose(false); /* a scroll on the first screen means: go on, without sound, and start the show after the opening */ callOff(); eager = true; if (!E || dead) return; if (E.paused) play(true); if (route.next == null) route.play(); button(); }
function back() { callOff(); eager = false; if (!E || route.next != null || route.waiting || route.held || E.clock > F.end - 2) return; if (E.clock < HOME + 0.05) route.rest(0); /* also in a pause: a start asked for is taken back */ else if (E.paused) return; else route.hold(E.clock, E.now.v); button(); }
function jump(film) { if (!E || dead) return; if (entry.open && film <= HOME) return entry.choose(false); if (entry.open || E.prelude) { if (film <= HOME) { eager = false; route.rest(0); return; } entry.shut(); } /* also while the strings still fade: they go in the dark of the cut */ callOff(); eager = false; calm = true; strayAt = 0; route.go(film); }
function steer(dy) { const t = performance.now(); if (t - pushAt > 300) { push = 0; calm = false; } else if (push * dy < 0) push = 0; pushAt = t; if (calm) return; push += dy; if (push >= 4) forward(); else if (push <= -30) back(); } // a slip of the finger does not hold the show
const land = () => { const to = route.land(); landed = to.v < 0 ? HOME : to.film; if (route.waiting && eager) route.play(); /* asked for on the way home */ jumpTo(route.yAt(landed)); button(); return to; }; // in the dark
addEventListener('wheel', (e) => { inputAt = performance.now(); if (e.ctrlKey || !live() || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return; e.preventDefault(); steer(e.deltaY * (e.deltaMode === 1 ? 30 : e.deltaMode === 2 ? vh : 1)); }, { passive: false });
for (const type of ['touchstart', 'touchend', 'touchcancel']) addEventListener(type, (e) => { const t = e.touches[0]; finger = e.touches.length === 1 ? { x: t.clientX, y: t.clientY, way: 0 } : null; }, { passive: true }); // way: 1 along the page, 2 across it, settled by the first 8 px
addEventListener('touchmove', (e) => {
  inputAt = performance.now(); if (finger == null || e.touches.length > 1 || !live() || (window.visualViewport?.scale || 1) > 1.01) return;
  const { clientX: x, clientY: y } = e.touches[0]; if (!finger.way) { const a = Math.abs(x - finger.x), b = Math.abs(y - finger.y); if (Math.max(a, b) >= 8) finger.way = a > b ? 2 : 1; } const dy = finger.way === 1 ? finger.y - y : 0; if (finger.way) finger.y = y; if (entry.open) { if (e.cancelable) e.preventDefault(); return; } /* a finger on the first screen plays on the strings */ if (e.cancelable) e.preventDefault(); else deafTill = performance.now() + 2000; /* the browser scrolls on by itself: put right below, not taken for a jump */ if (dy) steer(dy * 1.5);
}, { passive: false });
addEventListener('keydown', (e) => {
  inputAt = performance.now(); if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || !live() || (e.key === ' ' && e.target.closest?.('button'))) return;
  const way = { ArrowDown: 1, PageDown: 1, ' ': e.shiftKey ? -1 : 1, ArrowUp: -1, PageUp: -1 }[e.key]; if (way) { e.preventDefault(); way > 0 ? forward() : back(); }
  else if ((e.key === 'Home' || e.key === 'End') && E && !asPictures()) { e.preventDefault(); jump(route.begin(e.key === 'Home' ? 'hero' : 'end')); }
});
addEventListener('scroll', () => { seen = scrollY; if (E && live() && !asPictures() && Math.abs(scrollY - ours) > 3 && performance.now() > deafTill) strayAt = performance.now(); }, { passive: true });
addEventListener('popstate', () => { setTimeout(() => { if (route.next != null && E && !asPictures()) route.go(placeAt(scrollY)); }, 50); }); // Back before a jump was made: the page has not moved yet, so nothing else would tell
const placeAt = (y) => (y < scenes[1].top * 0.5 ? HOME : route.filmAt(y + 1)); // where the bar was let go, not the beginning of that scene
addEventListener('resize', () => { deafTill = performance.now() + 600; });
const opening = () => E.clock < F.home && E.now.come < 1; // the drones introduce the company by themselves, up to the name. A scroll during it counts, and the show goes on from the name
// Once a frame: where the show is heading, and the page after it.
function aimFilm(now) {
  if (route.next != null) { E.cut(land); return; } if (E.dark) return;
  E.film = opening() ? HOME : route.film; const y = route.waiting ? 0 : Math.min(maxY, route.yAt(E.clock));
  if (strayAt) { if (now - strayAt < 280) return; strayAt = 0; seen = ours = scrollY; if (Math.abs(seen - y) > vh * 0.2) return jump(placeAt(seen)); } // a nudge is put right, a real move is a jump
  if (Math.abs(y - seen) >= 1) scrollTo({ top: (seen = ours = Math.round(y)), behavior: 'instant' });
}
function update(y) {
  if (Math.abs(y - scrolled) > 0.5) movedAt = performance.now(); scrolled = y; if (innerWidth === sizeW && (innerHeight === sizeH || touch) && ready) anchor = pin(y); if (E && !dead && asPictures() && E.follow < 0) stillAt();
  for (const s of scenes) {
    if (!s.pin) continue; const q = y - s.top, o = Math.min(s.span, Math.max(0, q)), last = (s.id === 'landing' ? 1.3 : s.id === 'wind' ? 0.95 : 0.32) * vh, hold = s.here ? q : Math.min(s.span + last, Math.max(s.id === 'hero' ? 0 : -vh * 0.32, q)); // the panel stands still while its words come and go; with the picture live it goes wherever the reader is
    if (hold !== s.off) { s.off = hold; const t = smoothOn() ? hold : hold - o; s.pin.style.transform = t ? `translate3d(0,${t}px,0)` : ''; }
    s.want = q > -vh * 0.24 && q < s.span + vh * 0.16; // for pictures only: words by scroll position
  }
  if (blind()) mark(scenes.filter((s) => y >= s.top - vh * 0.5).pop()?.id || 'hero');
  if (root.dataset.follow == null) shade(); // the readings of a ride do not scroll
  uiWake();
}
const LAST = [...SCENES].reverse();
function mark(at) {
  const id = at === 'whale' || at === 'geese' ? 'formations' : at; if (id !== current) { current = id; $$('.top nav a').forEach((a) => (a.hash === '#' + id ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'))); }
}
// Words fade by time once they may stand, so a page at rest never shows them half gone.
let alone = 0, was = 0, endIn = 1, endLate = 0; const endEl = $('.end'); // alone: seconds with one lamp left. endIn: how far the footer has come up. It waits for the last picture and for the last number to go
let posed = false; const blind = () => !E || dead || (asPictures() && posed); // posed: a still of the scene at this scroll position stands, not the frozen picture of a show that was paused on its way
function words(dt) {
  let moved = false; const f = E ? E.clock : 0, dumb = blind(); if (f - was > 15) alone = 2; was = f; if (f < F.end - 6) alone = 0; else if (alone > 1.4 || E.now.lit < 2) alone += dt; endLate = !dumb && scrolled > maxY - vh * 0.6 ? endLate + dt : 0;
  { const to = dumb ? 1 : (f > F.end - 5 && !scenes[6].in && !E.dark) || endLate > 14 ? 1 : 0; if (to !== endIn) { endIn = to ? Math.min(1, endIn + dt / 0.5) : Math.max(0, endIn - dt / 0.2); endEl.style.setProperty('--in', smooth(endIn).toFixed(3)); endEl.classList.toggle('wait', endIn < 0.5); moved = true; } }
  for (const s of scenes) {
    if (!s.pin) continue; const [a, b] = SHOW[s.id], open = s.id === 'hero' && (!E || dead) ? false : dumb ? s.want : f >= a && f <= b && !E.dark && (s.id !== 'landing' || alone < 1.4) && (s.id !== 'hero' || !opening()), to = open ? 1 : 0, here = !dumb && (open || s.in > 0); if (here !== s.here) { s.here = here; update(scrolled); }
    if (to === s.in) continue;
    const wasIn = s.in; s.in = to ? Math.min(1, s.in + dt / 0.4) : Math.max(0, s.in - dt / 0.26); if (!wasIn && s.in > 0) nextRead = nextSlow = 0; s.pin.style.setProperty('--in', smooth(s.in).toFixed(3)); s.pin.classList.toggle('out', s.in === 0); moved = true;
  }
  if (!dumb) for (const [id, from] of LAST) if (f >= from) { mark(id); break; }
  if (moved) shade();
  const waiting = !dumb && ((f >= F.end - 6 && E.now.lit < 2 && alone < 1.4) || (scrolled > maxY - vh * 0.6 && endLate <= 14 && endIn < 1));
  return moved || waiting || (endIn > 0 && endIn < 1) || scenes.some((s) => s.in > 0 && s.in < 1);
}
// Soft shades behind the text blocks on screen, in canvas pixels. At most four.
function shade() {
  if (!E) return; const { box, k } = E.shades, d = E.dots; let i = 0; k.fill(0, 0, 4); E.shades.head = headH * d; for (let j = 0; j < 12; j++) E.shades.top[j] = (headBoxes[j] || 0) * d; if (root.dataset.follow != null) { for (const el of ride.querySelectorAll('h2,dd,.x')) { const r = el.getBoundingClientRect(); if (r.width && i < 4) { box.set([(r.left + r.width / 2) * d, (r.top + r.height / 2) * d, (r.width / 2) * d, (r.height / 2) * d], i * 4); k[i++] = 0.8; } } E.redraw(); return; }
  for (const e of shadeEls) { const s = e.scene, y = s.top - scrolled + (e.pin ? s.off || 0 : 0) + e.y, a = e.pin ? smooth(s.in) : s.id === 'end' ? smooth(endIn) : 1; if (a <= 0.02 || y + e.h < -vh * 0.3 || y - e.h > vh * 1.3 || i > 3) continue; box.set([e.x * d, y * d, e.w * d, e.h * d], i * 4); k[i++] = e.k * a; }
  E.redraw();
}
function bindScroll() { const s = window.smoothScroll; if (s) { s.y.on('change', (y) => update(-y)); update(-s.y.get()); } else { addEventListener('scroll', () => update(scrollY), { passive: true }); addEventListener('smoothscroll:ready', () => { measure(); bindScroll(); }, { once: true }); update(scrollY); } }

// --- live readings, straight from the simulation
const reads = Object.fromEntries($$('[data-r]').map((el) => [el.dataset.r, el])), readScene = Object.fromEntries(Object.entries(reads).map(([k, el]) => [k, scenes.find((s) => s.el.contains(el))])), put = (k, v) => { const el = reads[k], sc = readScene[k]; if (!el || el.textContent === v || (sc && !sc.in && !sc.want && !E?.paused)) return; const n = el.textContent.length; el.textContent = v; if (v.length !== n) { const e = shadeEls.find((x) => x.el.contains(el)); if (e) { const r = e.el.getBoundingClientRect(); e.x = r.left + r.width / 2; e.w = r.width / 2; shade(); } } }; // the shade grows with its number
let nextRead = 0, nextSlow = 0;
function readings(time) {
  const s = E.now; if (E.paused) nextRead = nextSlow = 0; if (time < nextRead) return; nextRead = time + 0.12; put('air', fmt(s.air)); put('lit', fmt(s.lit)); put('height1', Math.max(0, s.heroUp).toFixed(2) + ' m');
  if (time >= nextSlow) { nextSlow = time + 0.24; put('wind', s.felt.toFixed(1)); } // the wind that bends the figure at this moment
}

// --- the plumb line under the one drone: a hairline from a real machine to its number
const calls = $('.calls'), plumb = $('[data-lead]'), up = $('b', calls), spot = [0, 0, 0];
function callouts() {
  const s = scenes[1]; let on = s.in > 0.5 && E.follow < 0 && E.now.heroUp > 0.1 && E.clock > F.one && E.clock < F.lift - 1;
  if (on) {
    E.project(E.hero, spot); const [x, y, w] = spot, H = innerHeight, px = H / 2 / Math.tan((E.view.fov * Math.PI) / 360) / Math.max(0.3, w), top = y + 0.15 * px, foot = Math.min(H - (innerWidth < 900 && H > innerWidth ? 96 : 18), y + (E.now.heroUp + 0.04) * px); on = foot - top > 14 && x > 0 && x < innerWidth;
    if (on) { plumb.setAttribute('d', `M${x.toFixed(1)} ${top.toFixed(1)}V${foot.toFixed(1)}m-7 0h14`); up.style.transform = `translate(${(x + 16).toFixed(1)}px,${((top + foot) / 2).toFixed(1)}px) translateY(-50%)`; }
  }
  calls.classList.toggle('on', on);
}
const T =Object.fromEntries($$('[data-t]').map((el) => [el.dataset.t, el])), set = (k, v) => { if (T[k].textContent !== v) T[k].textContent = v; };
const facts = (i) => { const f = E.facts(i); return { h: f.up.toFixed(1), v: f.speed.toFixed(1) }; };
let nextFact = 0; // Machines carry no label under the pointer: only the one being followed shows its readings.
function riding(dt, time) {
  const p = E.pointer; p.vx *= Math.exp(-dt * 9); p.vy *= Math.exp(-dt * 9);
  if (E.follow >= 0 && time > nextFact) { nextFact = time + 0.1; const f = facts(E.follow); set('rh', f.h + ' m'); set('rs', f.v + ' m/s'); }
}
// a thin ring keeps the followed machine findable once the camera has swung out to its figure
const ring = $('[data-ring]');
function ringed() { const k = E.follow >= 0 ? smooth((E.swing - 0.35) / 0.4) * smooth((E.followW - 0.8) / 0.15) : 0; if (ring.hidden !== k < 0.02) ring.hidden = k < 0.02; if (k < 0.02) return; E.project(E.follow, spot); ring.style.opacity = k.toFixed(2); ring.style.transform = `translate(${spot[0].toFixed(1)}px,${spot[1].toFixed(1)}px)`; }
const say = (t) => { $('[data-say]').textContent = t; }, ride = $('[data-ride]'); let backTo = null; new ResizeObserver(() => { if (E?.follow >= 0) shade(); }).observe(ride);
function follow(i, from) {
  if (!E || dead || i < 0) return; callOff(); if (still && !userPlay) play(true); if (E.paused) play(true);
  E.follow = E.lastFollow = i; root.dataset.follow = ''; ride.hidden = false; set('ridename', 'Drone ' + fmt(i + 1)); backTo = from || null; nextFact = 0; shade();
  say(`Following drone ${fmt(i + 1)}. Press Escape to go back.`); if (from) $('[data-act=leave]').focus({ preventScroll: true });
}
function quietly(el) { const hush = (e) => e.stopPropagation(); addEventListener('focusin', hush, { capture: true }); el.focus({ preventScroll: true }); removeEventListener('focusin', hush, { capture: true }); } // focus without the scroll layer going there
function leave() { if (!E || E.follow < 0) return; E.follow = -1; delete root.dataset.follow; ride.hidden = true; shade(); say('Back to the show.'); if (asPictures()) update(scrolled); let to = backTo; backTo = null; if (to) { const r = to.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight || to.closest('.out')) to = $('.top nav a[aria-current]') || $('.pause'); } // the button has scrolled away: the lamp of this section, always in view, so the next Tab or Space does not throw the reader across the page
  if (to) requestAnimationFrame(() => requestAnimationFrame(() => { quietly(to); })); }
// a lit machine near the middle of the view, not one behind the text
function anyDrone() { const w = E.w, h = E.h; let near = -1, best = 1e9; for (const i of RIDERS[n] || []) { E.project(i, spot); if (spot[2] < 1 || spot[0] < 0 || spot[0] > w || spot[1] < 0 || spot[1] > h) continue; const d = Math.hypot(spot[0] - w * 0.5, spot[1] - h * 0.35); if (d < best) { best = d; near = i; } } if (near >= 0) return near; if (RIDERS[n]) return RIDERS[n][RIDERS[n].length >> 1]; for (const [x, y] of [[0.5, 0.36], [0.4, 0.4], [0.6, 0.4], [0.5, 0.55], [0.3, 0.3], [0.7, 0.3]]) { const i = E.pick(w * x, h * y, Math.min(w, h) * 0.3); if (i >= 0 && E.inst[i * 16 + 3] > 0.05) return i; } return E.hero; }

// --- pause, reduced motion
const pauseBtn = $('[data-act=pause]'), note = $('[data-note]');
// paused: this picture stays (with its lamps on, if they were not yet), and every other section shows its own still
const button = () => { const off = E.paused || route.held; pauseBtn.classList.toggle('off', off); pauseBtn.setAttribute('aria-label', off ? 'Play the show' : 'Pause the show'); };
function play(on) {
  if (!E) return; if (!on && (entry.open || E.prelude)) entry.clear(); if (!on) { callOff(); calm = true; }
  if (on && posed) { const f = STILLS[stillFor]; ours = scrollY; if (Math.abs(E.clock - f) > 0.5) route.go(f); else route.rest(f); } // from the still that stands there
  let f = 0, place = false; if (!on) { // the page stands where the picture stands, or where a jump that is under way was going
    f = route.next ?? (E.dark ? landed : E.clock); place = route.next != null || E.dark; if (route.next != null) { route.next = null; if (f <= F.home) route.rest(0); else route.play(); } jumpTo(route.waiting ? 0 : route.yAt(f));
  }
  userPlay = on; E.paused = !on; posed = false; if (on) { still = false; clearTimeout(stillTimer); canvas.classList.add('on'); } else { still = true; stillFor = stillScene().id; if (place || !E.shown || (E.clock < F.home && E.now.age < 3)) E.place(Math.max(f, STILLS.hero)).then(() => { E.redraw(); canvas.classList.add('on'); }); } button(); E.redraw(); uiWake(); }
let stillFor = '', stillTimer = 0, liveAt = 0;
const STILLS = { hero: 3, one: F.one + 13, takeoff: F.lift + 49, geese: F.geese + 8, whale: F.whale + 24, wind: F.seed + 14, landing: F.dark + 2, end: F.end - 1 }, stillScene = () => scenes.filter((x) => scrolled >= x.top - vh * 0.5).pop() || scenes[0];
function stillAt() { const s = stillScene(), f = STILLS[s.id]; if (s.id === stillFor) return; const first = !stillFor; stillFor = s.id; posed = true; clearTimeout(stillTimer); const go = () => E.place(f).then(() => { E.redraw(); canvas.classList.add('on'); }); if (first) go(); else { canvas.classList.remove('on'); stillTimer = setTimeout(go, 520); } }

// --- input
function pointer() {
  const p = E.pointer; let lt = 0; const move = (e) => { const x = e.clientX / E.w, y = e.clientY / E.h, t = e.timeStamp, d = Math.max(5, Math.min(60, t - lt)) / 1000; if (p.on && lt) { p.vx += ((x - p.x) * (E.w / E.h) / d - p.vx) * 0.5; p.vy += ((y - p.y) / d - p.vy) * 0.5; } p.x = x; p.y = y; p.on = true; p.free = !e.target.closest?.('a,button,.top,.ride'); lt = t; };
  addEventListener('pointermove', move, { passive: true }); document.addEventListener('pointerleave', () => { p.on = false; }); addEventListener('blur', () => { p.on = false; });
  let sx = 0, sy = 0; addEventListener('pointerdown', (e) => { sx = e.clientX; sy = e.clientY; lt = 0; p.on = false; move(e); }, { passive: true }); for (const type of ['pointerup', 'pointercancel']) addEventListener(type, (e) => { if (e.pointerType !== 'mouse') p.on = false; });
  addEventListener('click', (e) => {
    if (E.prelude || e.detail === 0 || e.target.closest('a,button,.top') || Math.hypot(e.clientX - sx, e.clientY - sy) > 8 || String(getSelection())) return;
    if (E.follow >= 0) { if (!e.target.closest('.ride')) leave(); return; }
    follow(E.pick(e.clientX, e.clientY, touch ? 22 : 12)); // on a machine, not merely near one
  });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') leave(); });
}
const again = $('.end .btn'); let lighting = 0;
// the visitor's own scroll, pause or ride goes before the way back while the field lights up
function callOff() { if (lighting) { clearTimeout(lighting); lighting = 0; E.flare = -1; } } addEventListener('keydown', (e) => { if (e.key === 'Escape') callOff(); });
function visit(a) { const el = $(a.hash), s = scenes.find((x) => x.el === el); history.pushState({ landed: true }, '', a.hash); if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '-1'); quietly(el); jump(route.begin(s ? s.id : 'hero')); }
// links inside the page, before the scroll layer hears of them: with the show running they move the show, and the page comes along
document.addEventListener('click', (e) => {
  if (e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return; const a = e.target.closest?.('a[href^="#"]'); if (!a) return; if (a === again && lighting) { e.preventDefault(); return; } callOff();
  if (E?.follow >= 0 && a.closest('.top')) { backTo = null; leave(); } if (!E || dead || asPictures()) return; e.preventDefault();
  if (a === again && E.now.name === 'dark') { E.flare = true; lighting = setTimeout(() => { lighting = 0; visit(a); }, 1050); } else visit(a);
}, true);
document.addEventListener('click', (e) => { const act = e.target.closest('[data-act]')?.dataset.act; if (!act || !E) return; if (act === 'pause') { if (E.paused && route.waiting && !posed && opening()) play(true); /* paused in the opening: it goes on and still waits for the first scroll */ else if (E.paused || route.held) forward(); else play(false); } if (act === 'follow') { if (E.follow >= 0) leave(); else follow(anyDrone(), e.detail === 0 ? e.target.closest('[data-act]') : null); } if (act === 'leave') leave(); });

// --- start
let uiRaf = 0, uiBefore = 0, signsReady = false;
function uiStep(now) {
  const dt = uiBefore ? Math.min(0.1, Math.max(0, (now - uiBefore) / 1000)) : 1 / 60; uiBefore = Math.max(uiBefore, now);
  const wBusy = words(dt), sNext = signsReady ? flySigns(now) : 1e9;
  return wBusy || sNext < 1e8;
}
function uiLoop() {
  uiRaf = 0; if (document.hidden) { uiBefore = 0; return; }
  if (uiStep(performance.now())) uiWake();
  if (!uiRaf) uiBefore = 0;
}
function uiWake() {
  if (document.hidden || uiRaf) return;
  if (E && !dead && !E.paused) return; // driven by E.listeners while the show plays
  uiRaf = requestAnimationFrame(uiLoop);
}
function noScene(err) { if (dead) return; dead = true; entry.clear(); entry.music.off(); if (E) { E.stop(); E.follow = -1; } delete root.dataset.follow; ride.hidden = ring.hidden = true; if ('plays' in root.dataset) { const at = anchor; delete root.dataset.plays; if (smoothOn()) { spring.destroy(); for (const s of scenes) s.off = NaN; addEventListener('scroll', () => update(scrollY), { passive: true }); } measure(); if (at && scrollY > 5) jumpTo(place(at)); } /* the page is shorter now and scrolls by itself: stay in the same section */ root.classList.add('still'); const pic = new Image(); pic.className = 'still-pic'; pic.alt = ''; pic.src = innerWidth < innerHeight * 0.9 ? 'img/still-tall.webp' : 'img/still.webp'; document.body.prepend(pic); $$('[data-act]').forEach((b) => { b.hidden = true; }); if (String(err?.message) !== 'no-webgl2') console.error(err); note.textContent = String(err?.message) === 'no-webgl2' ? 'The live show needs WebGL2' : 'The live show has stopped. Reload to start it again'; note.hidden = false; update(scrolled); uiWake(); }
reduceQ.addEventListener('change', () => { if (!reduceQ.matches) return; if (!E || dead) { still = true; entry.clear(); return; } play(false); if (E.follow < 0) { stillFor = ''; stillAt(); } }); // asked for while the show runs: the same as Pause
document.addEventListener('visibilitychange', () => { if (document.hidden) { E?.stop(); cancelAnimationFrame(uiRaf); uiRaf = 0; uiBefore = 0; } else { if (E && !dead) E.start(); uiWake(); } });
document.fonts.ready.then(() => { drive('page', uiWake); $$('[data-lights]').forEach((el) => flyButton(el, { edge: el.classList.contains('quiet') ? 'underline' : 'outline', rest: 0.6 })); signsReady = true; uiWake(); });
for (const s of scenes) if (s.pin) { s.pin.style.setProperty('--in', s.in); s.pin.classList.toggle('out', !s.in); }
measure(); bindScroll(); new ResizeObserver(measure).observe(document.body); document.fonts.ready.then(measure);
(async () => {
  canvas.addEventListener('webglcontextlost', () => { if (!E) noScene(new Error('context lost')); }); // while it is still being built; later losses are handled below
  let begin, from; try {
    if (q.has('nogl')) throw new Error('no-webgl2');
    const { createEngine } = await import('./engine.js');
    E = await createEngine({ canvas, n, mobile: n < 3000, perf: q.has('perf'), prelude: entry.prelude, start: (measure(), (from = scrollY), (begin = placeAt(scrolled)), begin > F.home && entry.clear(), begin) });
    if (dead) return E.stop(); E.broken.catch(noScene); entry.bind(E);
    seen = ours = scrollY; if (begin > F.home) { still ? route.rest(begin) : route.play(); } else if (eager && !still) route.play(); if (Math.abs(scrollY - from) > 3) strayAt = 1; /* the page was moved while the show was loading */ // a page opened in the middle goes on from there
  } catch (err) { noScene(err); return; }
  let gone = 0; const ro = new ResizeObserver(() => { E.resize(); measure(); }); ro.observe(canvas);
  E.before = () => { if (!still || userPlay) aimFilm(performance.now()); }; E.listeners.add((dt, t) => { if (!liveAt && E.ready && (E.now.air || E.now.lit)) { liveAt = performance.now(); root.dataset.live = ''; } if (uiRaf) { cancelAnimationFrame(uiRaf); uiRaf = 0; } if (uiStep(performance.now()) && E.paused) uiWake(); readings(t); callouts(); riding(dt, t); ringed(); });
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); E.stop(); clearTimeout(gone); gone = setTimeout(() => noScene(new Error('context lost')), 4000); }); canvas.addEventListener('webglcontextrestored', async () => { clearTimeout(gone); if (root.classList.contains('still')) return location.reload(); try { await E.rebuild(); E.start(); } catch (err) { noScene(err); } });
  pointer(); measure();
  if (still) { E.paused = true; pauseBtn.classList.add('off'); pauseBtn.setAttribute('aria-label', 'Play the show'); stillAt(); }
  const lightUp = () => { if (E.shown) { canvas.classList.add('on'); E.listeners.delete(lightUp); } }; if (!still) E.listeners.add(lightUp); E.start();
  const api = { n, entry, seek(x) { const f = typeof x === 'string' ? route.begin(x) : route.filmAt(x * maxY); jump(f); return route.yAt(f); }, forward, back, route, follow, leave, engine: E, get frames() { return E.frames; }, get scale() { return E.scale; }, get gpuMs() { return +E.gpuMs.toFixed(2); }, get simMs() { return +E.simMs.toFixed(2); }, get clock() { return E.clock; } };
  window.vesperine = api;
})();

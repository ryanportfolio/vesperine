// Worker: flies the evening. Gets one message per drawn frame, sends back one buffer of machines plus the live readings.
import { createFlight } from './flight.js';
import { createShow, fieldGrid, unpack, word, COME, STAGE, smooth, FILM, SPAN, tempoAt, tripAt, filmOf, hushAt } from './show.js';
import { buildSteps as geeseSteps } from './parts/geese.js';
import { buildSteps as whaleSteps, SECONDS as BREACH, LANDS } from './parts/whale.js';
import { buildSteps as seedSteps, windAt, feltAt, WIND, SECONDS } from './parts/seedhead.js';
import { STRIDE } from './layout.js';

let n = 0, flight, show, pads, lamp, hue, slip, stand, sway, slipK = 0, beat = 0, eye = [0, 3, 8], stat = { lean: 0, drift: 0, fast: 0 }, tick = 0, placed = false, warmTimer = 0;

self.onmessage = ({ data: m }) => {
  if (m.kind === 'init') {
    clearTimeout(warmTimer); n = m.n; pads = fieldGrid(n); flight = createFlight(n, { leg: 0.038 }); const bin = unpack(m.bin, n);
    // Build only the opening word right away so ready arrives in ~15 ms; the other three figures warm up in short slices between frames, or finish on demand if jumped to first.
    const lazy = { geese: { it: null, v: null, mk: () => geeseSteps(n, 1) }, whale: { it: null, v: null, mk: () => whaleSteps(n, 1) }, seedhead: { it: null, v: null, mk: () => seedSteps(n, 1) } };
    const finish = (k) => { const e = lazy[k]; if (e.v) return e.v; const it = (e.it ||= e.mk()); let r = it.next(); while (!r.done) r = it.next(); e.it = null; return (e.v = r.value); };
    const figures = { name: word(bin, n), get geese() { return finish('geese'); }, get whale() { return finish('whale'); }, get seedhead() { return finish('seedhead'); } }; figures.name.make?.();
    show = createShow(n, flight, { figures, perms: bin.perms, delays: bin.delays, pads }); lamp = new Float32Array(n); hue = new Float32Array(n * 3); slip = new Float32Array(n * 3); stand = new Float32Array(n * 3); sway = new Float32Array(n * 3); // stand: lean x, z and heading as they are drawn, sway: their speed
    if (m.opening) { placed = false; show.settle(0); show.clock = m.start; } else { placed = true; place(m.start); }
    self.postMessage({ kind: 'ready', hero: pads.hero });
    const order = ['geese', 'whale', 'seedhead'];
    const scheduleWarm = (ms) => { warmTimer = setTimeout(warm, ms); warmTimer?.unref?.(); };
    const warm = () => {
      for (const k of order) {
        const e = lazy[k]; if (e.v) continue;
        const r = (e.it ||= e.mk()).next();
        if (r.done) { e.v = r.value; e.it = null; }
        scheduleWarm(14); return;
      }
    };
    if (typeof setTimeout === 'function') scheduleWarm(60);
    return;
  }
  if (m.kind === 'place') { eye = m.eye || eye; placed = true; place(m.film, undefined, m.run); const inst = new Float32Array(n * STRIDE); pack(inst, 0); self.postMessage({ kind: 'frame', inst, now: now(), still: true }, [inst.buffer]); return; }
  // The page has drawn the opening so far. Get everyone up to speed for the moment born, a little ahead; slip: what wind and weight have moved them off the page's picture by then, let go within a second.
  if (m.kind === 'born') { eye = m.eye; placed = true; show.idle = m.born - 40 / 60 / COME.rate; place(show.clock, m.born * COME.rate - 40 / 60); show.rate = beat = COME.rate; flight.yaw[pads.hero] = 0; poise(0); for (let i = 0; i < n * 3; i++) slip[i] = flight.T[i] - flight.P[i]; slipK = 1; self.postMessage({ kind: 'born' }); return; }
  if (m.kind === 'step') {
    if (!placed) { placed = true; place(show.clock); }
    const a = performance.now(); eye = m.eye; still += m.dt; show.back = still > 0.3 ? 1.2 * smooth(blown / 0.6) : 0; const life = show.tick(m.dt, come() < 1 ? Math.min(m.want, FILM.home - 1) : m.want); // nothing leaves before the name can be read
    if (m.dt > 1e-4) { const r = life / m.dt; if (beat && show.name === 'name' && Math.abs(r / beat - 1) > 1e-3) flight.scale(beat / r); beat = r; } // the clock of the flight changes its speed, the picture does not
    air(); gust(m); show.goals(show.clock, eye); wake(m); flight.aim(life); fly(life, m.dt);
    if (m.near > 0.02) dim(m.beside, m.near); if (m.near > 0.02 && !flight.landed[m.beside]) show.gain[m.beside] = Math.max(show.gain[m.beside], 0.85 * m.near); if (m.ride >= 0) { dim(m.ride, m.close); company(m.ride, m.close * (1 - alone(show.clock))); } // the machine the camera flies beside keeps its lamp on, as the followed one does
    pack(m.inst, m.dt); if (tick++ % 5 === 0) survey(); self.postMessage({ kind: 'frame', inst: m.inst, now: now(performance.now() - a) }, [m.inst.buffer]);
  }
};

// The amber lamp is brighter the farther away the path's camera is (show.js); beside the lens it is a lamp like any other.
const dim = (who, k) => { const g = show.gain; if (who === pads.hero && g[who] > 1) g[who] += (1 - g[who]) * k; };
const fly = (life, seen) => flight.fly(life, show.rate > 9 ? 1 / 14 : show.rate > 2.2 ? 1 / 20 : show.name === 'name' && show.rate > 1.3 ? 1 / 30 : 1 / 60, seen);
// In the blackout nobody else shines, not even round a followed machine.
const alone = (f) => smooth((f - FILM.down + 0.5) / 1.5) * (1 - smooth((f - FILM.down - 13) / 2));
// The machine someone rides with keeps its lamp on wherever it is, and so do the ones around it while the camera is close.
function company(who, close) { const g = show.gain, P = flight.P, w = who * 3, x = P[w], y = P[w + 1], z = P[w + 2]; g[who] = Math.max(g[who], 0.9); if (close < 0.02 || flight.landed[who]) return; for (let i = 0, j = 0; i < n; i++, j += 3) { const d = (P[j] - x) ** 2 + (P[j + 1] - y) ** 2 + (P[j + 2] - z) ** 2; if (d < 400) g[i] = Math.max(g[i], 0.6 * (1 - d / 400) * close); } }
// seconds since the whale met the water, in film time: the ring of light runs out from there and the flash dies away
const since = () => show.clock - FILM.whale + SPAN.whale[0] * BREACH - LANDS[2];
const come = () => (show.clock < FILM.home ? Math.min(1, show.figures.name.age / COME.read) : 1); // how far the opening is
function now(ms = 0) { const h = pads.hero * 3, fell = since(), hit = fell > 0 && fell < 22; return { come: come(), age: show.figures.name.age, felt: (show.name === 'seed' ? feltAt(show.u) : flight.meanWind) * (1 - hushAt(show.clock)) + blown, ring: hit ? fell * 23 : 0, ringK: hit ? smooth(fell / 2) * (1 - smooth((fell - 8) / 7)) : 0, flash: hit ? smooth((fell - 0.5) / 3) * (1 - smooth((fell - 6) / 14)) : 0, ms, clock: show.clock, idle: show.idle, rate: show.rate, u: show.u, name: show.name, v: show.v, air: flight.airborne, lit, top: flight.top, wind: flight.meanWind, speed: flight.meanSpeed, ...stat, heroSpin: flight.spin[pads.hero], heroUp: flight.P[h + 1] - flight.rest, heroLamp: lamp[pads.hero], front: show.name === 'seed' ? WIND.speed * (show.u * SECONDS - 0.35 * SECONDS) : -1e4, blown, gust: show.name === 'seed' ? smooth((show.u - 0.12) / 0.1) * (1 - smooth((show.u - 0.62) / 0.2)) : 0 }; }
// Put the show at a film second. age: the name is still on its way. run: { to, v }, it arrives there at cruising speed, after a short flight that nobody sees; without it every machine is on station, already leaning into the wind of the moment.
function place(film, age, run) {
  slipK = 0;
  show.settle(age); show.v = show.pull = run ? run.v : 0; const named = !run && film < FILM.home, slow = named ? (age != null ? COME.rate : STAGE) : 1; show.rate = run ? tempoAt(film) : named ? STAGE : 1; beat = named ? STAGE : 0; show.pace = named ? 1 : 1.6; show.clock = run ? filmOf(tripAt(film) - run.v * 0.8) : film; show.goals(show.clock, eye); flight.place(); air();
  for (let k = 0; k < 40; k++) { let life = 1 / 60; if (run) life = show.tick(0.02, run.to); else { show.idle += life / slow; show.figures.name.age += life; } show.goals(show.clock, eye); flight.aim(life, k < 1); if (k === 1) { P0(); flight.match(); } fly(life); } lamp.set(show.gain); hue.set(show.tone); poise(0); survey();
}
const P0 = () => flight.P.set(flight.T);
// The evening's wind: a light breeze, and in the Wind section the same gust the seedhead feels.
function air() {
  const w = flight.wind, t = show.idle, k = show.name === 'seed' ? smooth(Math.min(show.u, 1 - show.u) * 14) : 0; w.x = 1.7 + 0.5 * Math.sin(t * 0.09); w.z = 0.5 + 0.4 * Math.sin(t * 0.07 + 1); w.gust = 0.35; w.amp = 0;
  if (k > 0) { const v = windAt(show.u, t); w.x += (v * WIND.dir[0] - w.x) * k; w.z += (v * WIND.dir[2] - w.z) * k; w.gust = 0.35 - 0.2 * k; }
  const h = 1 - 0.9 * hushAt(show.clock); w.x *= h; w.z *= h; // the evening holds its breath for the one lamp
}
// Wind from the pointer: a stroke is a gust along the whole line the pointer drew since the last frame. It throws machines
// aside and along; each loses its place, spills, brakes and flies back. Air speed grows with distance, so a stroke opens the
// same gap on screen in a figure 300 m away as in one close by.
// Behind the hand the air rolls up in swirls that turn left and right by turns, as behind anything that is pulled through air: neighbours go the same way, so the tear has a shape.
const SWIRL = 21; // radians per screen height along the stroke
const BLAST = { near: 3.5, far: 0.31, top: 120 }; // m/s of air at the lens, per metre of distance, at most
let lastX = 0, lastY = 0, lastOn = false, blown = 0, still = 9, pushHot = 0; // blown: the visitor's own gust, as mean wind over the whole figure; a reading that falls back slowly, like an anemometer's
function gust({ dt, p, vp, right, up, asp }) {
  const { push, shock, P, landed } = flight, fade = Math.exp(-dt * 11); blown *= Math.exp(-dt * 0.9);
  if (pushHot > 1e-4) { pushHot *= fade; if (pushHot <= 1e-4) { push.fill(0); pushHot = 0; } else for (let i = 0; i < n * 3; i++) push[i] *= fade; }
  if (!p) { lastOn = false; return; }
  const px = lastOn ? lastX : p.x, py = lastOn ? lastY : p.y; lastX = p.x; lastY = p.y; lastOn = true;
  const sp = Math.hypot(p.vx, p.vy); if (sp < 0.16) return; const reach = p.reach || (asp < 1 ? 0.075 : 0.135), k = smooth((sp - 0.16) / 1.05) * (p.soft || 1), ux = p.vx / sp, uy = -p.vy / sp, V = vp;
  const ax = (px * 2 - 1) * asp * 0.5, ay = (1 - py * 2) * 0.5, bx = (p.x * 2 - 1) * asp * 0.5 - ax, by = (1 - p.y * 2) * 0.5 - ay, bb = bx * bx + by * by + 1e-9;
  let sum = 0; for (let i = 0, j = 0; i < n; i++, j += 3) {
    if (landed[i]) continue; const x = P[j], y = P[j + 1], z = P[j + 2], c = V[3] * x + V[7] * y + V[11] * z + V[15]; if (c < 1) continue;
    const sx = ((V[0] * x + V[4] * y + V[8] * z + V[12]) / c) * asp * 0.5 - ax, sy = ((V[1] * x + V[5] * y + V[9] * z + V[13]) / c) * 0.5 - ay, on = Math.max(0, Math.min(1, (sx * bx + sy * by) / bb)), dx = sx - bx * on, dy = sy - by * on, r1 = ((i * 7919) % 101) / 101, wide = reach * (0.82 + 0.28 * r1), d2 = (dx * dx + dy * dy) / (wide * wide); if (d2 > 1) continue;
    const g = (1 - d2) * (1 - d2 * 0.35) * k, r2 = ((i * 3571) % 89) / 89 - 0.5, a = Math.min(BLAST.top, BLAST.near + c * BLAST.far) * (asp < 1 ? 0.6 : 1) * g * (0.8 + 0.4 * r1), side = (dy * ux - dx * uy) / wide, s = ((sx + ax) * ux + (sy + ay) * uy) * SWIRL * (asp < 1 ? 1.8 : 1); // side: how far off the stroke it is, and on which side
    const go = 0.95 + 0.5 * Math.sin(s) * side + 0.25 * Math.sin(s * 0.5 + 1), out = 0.95 * Math.cos(s) + 0.45 * side + r2 * 0.3, ox = ux * go - uy * out, oy = uy * go + ux * out;
    if (g > shock[i] * 0.8) { push[j] = (right[0] * ox + up[0] * oy) * a; push[j + 1] = (right[1] * ox + up[1] * oy) * a; push[j + 2] = (right[2] * ox + up[2] * oy) * a + r2 * a * 0.5; if (a > pushHot) pushHot = a; } shock[i] = Math.max(shock[i], Math.min(1, g * 1.6)); sum += a;
  }
  blown = Math.max(blown, sum / n); if (sum > n * 0.05) still = 0; // seconds since the last stroke that moved anything: after 0.3 the flock flies back at up to 2.2 times life
}
// At the end the field is dark and asleep. A stroke wakes the machines along its line, and each touch runs on through the rows as a ring that dies away.
// Left alone, a slow ring runs out from the one lamp that stays on. flare: "Back to the start" lights the whole field before the flight back.
const RINGS = 7, rings = Array.from({ length: RINGS }, () => ({ x: 0, z: 0, age: 1e9, k: 0, v: 12, life: 2.4 })); let ringAt = 0, touchX = 9, touchY = 9, calm = 0, flare = -1, greeted = false;
const ripple = (i, k, v, life) => { const r = rings[ringAt = (ringAt + 1) % RINGS]; r.x = flight.P[i * 3]; r.z = flight.P[i * 3 + 2]; r.age = 0; r.k = k; r.v = v; r.life = life; };
function wake({ dt, p, vp: V, asp, flare: go }) {
  if (show.name !== 'dark') { for (const r of rings) r.age = 1e9; calm = 0; flare = -1; touchX = 9; greeted = false; return; } const P = flight.P, g = show.gain, hero = show.last; if (go === -1) flare = -1; else if (go) flare = 0;
  if (p && flare < 0) {
    const nx = (p.x * 2 - 1) * asp * 0.5, ny = 0.5 - p.y, far = Math.hypot(nx - touchX, ny - touchY); let best = -1, near = 0.012;
    if (far > 0.045) { for (let i = 0, j = 0; i < n; i++, j += 3) { const x = P[j], y = P[j + 1], z = P[j + 2], c = V[3] * x + V[7] * y + V[11] * z + V[15]; if (c < 1) continue; const dx = ((V[0] * x + V[4] * y + V[8] * z + V[12]) / c) * asp * 0.5 - nx, dy = ((V[1] * x + V[5] * y + V[9] * z + V[13]) / c) * 0.5 - ny, d = dx * dx * 0.4 + dy * dy; if (d < near) { near = d; best = i; } } touchX = nx; touchY = ny; if (best >= 0) { ripple(best, 1, 13, 2.6); calm = 0; } }
  }
  if (show.clock > FILM.end - 4 && (calm += dt) > 7.5) { calm = 0; ripple(hero, 0.8, 11, 5.5); } else if (show.clock > FILM.end - 4 && !greeted) { greeted = true; calm = 4.6; }
  let any = flare >= 0; for (const r of rings) { r.age += dt; if (r.age < r.life) any = true; } if (!any) return; const hx = P[hero * 3], hz = P[hero * 3 + 2]; if (flare >= 0) flare += dt;
  for (let i = 0, j = 0; i < n; i++, j += 3) {
    if (i === hero) continue; let k = 0; const x = P[j], z = P[j + 2];
    for (const r of rings) { if (r.age >= r.life) continue; const d = Math.hypot(x - r.x, z - r.z) - r.age * r.v; if (d > 1.8 || d < -6) continue; const w = d > 0 ? 1 - d / 1.8 : Math.exp(d / 2.1); // a narrow band: every lit pad next to a pixel costs that pixel
      k = Math.max(k, w * r.k * (1 - r.age / r.life)); }
    if (flare >= 0) k = Math.max(k, smooth((flare * 95 - Math.hypot(x - hx, z - hz)) / 14));
    if (k > 0.07) { g[i] = Math.max(g[i], k * 0.85); if (k > 0.25) flight.arm[i] = 1; }
  }
}
const SPIN_LUT = new Float32Array(257); for (let i = 0; i <= 256; i++) SPIN_LUT[i] = 36 * Math.pow(i / 256, 0.8);
// How a machine is seen to stand in the air. The film runs up to nine times faster than life, and an airframe that keeps up with that twitches like a toy.
// So lean and heading follow the flight model with the weight of a machine of this size, on the watcher's clock: they start slowly, settle slowly and never overshoot. Whoever comes in to land levels out over the last metres and stands flat.
const WEIGHT = 5, SIT = 20, NEAR = 6, FOOT = 0.2; // radians per second in the air and at touchdown, metres, metres from the middle to a foot
function poise(dt) {
  const { A, P, T, yaw, landed, rest } = flight, e1 = Math.exp(-WEIGHT * dt), e2 = Math.exp(-SIT * dt);
  for (let i = 0, j = 0; i < n; i++, j += 3) {
    const ax = A[j], ay = A[j + 1] + 9.81, az = A[j + 2], h = landed[i] ? 0 : T[j + 1] < rest + 0.03 && T[j + 2] > 6 ? Math.max(0, Math.min(1, (P[j + 1] - rest) / NEAR)) : 1, l = h / Math.sqrt(ax * ax + ay * ay + az * az), x = ax * l, z = az * l, y = yaw[i];
    if (dt === 0) { stand[j] = x; stand[j + 1] = z; stand[j + 2] = y; sway[j] = sway[j + 1] = sway[j + 2] = 0; continue; }
    const w = SIT + (WEIGHT - SIT) * h, e = h === 1 ? e1 : h === 0 ? e2 : Math.exp(-w * dt), a = stand[j] - x, b = stand[j + 1] - z, c = stand[j + 2] - y, p = (sway[j] + w * a) * dt, q = (sway[j + 1] + w * b) * dt, r = (sway[j + 2] + w * c) * dt;
    stand[j] = x + (a + p) * e; stand[j + 1] = z + (b + q) * e; stand[j + 2] = y + (c + r) * e; sway[j] = (sway[j] - w * p) * e; sway[j + 1] = (sway[j + 1] - w * q) * e; sway[j + 2] = (sway[j + 2] - w * r) * e;
  }
}
let lit = 0;
function pack(o, dt) {
  if (dt > 0) poise(dt); const { P, V, spin, phase, shock } = flight, { gain, tone } = show, kl = dt > 0 ? 1 - Math.exp(-dt / 0.11) : 0, kc = dt > 0 ? 1 - Math.exp(-dt / (show.name === 'lift' ? 0.07 : 0.3)) : 0, first = show.name === 'name' && show.figures.name.age < COME.end; lit = 0; slipK = slipK < 0.002 ? 0 : slipK * Math.exp(-dt / 0.35); // first: in the opening colour and light follow at once
  const hasSlip = slipK > 0, sole = flight.rest + FOOT;
  for (let i = 0, j = 0, q = 0; i < n; i++, j += 3, q += STRIDE) {
    if (first) { lamp[i] = gain[i]; hue[j] = tone[j]; hue[j + 1] = tone[j + 1]; hue[j + 2] = tone[j + 2]; } else { lamp[i] += (gain[i] - lamp[i]) * kl; hue[j] += (tone[j] - hue[j]) * kc; hue[j + 1] += (tone[j + 1] - hue[j + 1]) * kc; hue[j + 2] += (tone[j + 2] - hue[j + 2]) * kc; } if (lamp[i] > 0.04) lit++;
    const sp = spin[i] * 0.85, sc = sp <= 0 ? 0 : sp >= 1 ? 1 : sp;
    if (sc > 0) { const p = phase[i] + SPIN_LUT[(sc * 256 + 0.5) | 0] * dt; phase[i] = p >= 62.8318 ? p - 62.8318 : p; }
    if (hasSlip) { o[q] = P[j] + slip[j] * slipK; o[q + 1] = P[j + 1] + slip[j + 1] * slipK; o[q + 2] = P[j + 2] + slip[j + 2] * slipK; }
    else { o[q] = P[j]; o[q + 1] = P[j + 1]; o[q + 2] = P[j + 2]; }
    if (P[j + 1] < sole && P[j + 2] > 6) o[q + 1] = Math.max(o[q + 1], flight.rest + FOOT * Math.hypot(stand[j], stand[j + 1])); // it comes down on one foot and settles onto the others, never into the pad
    o[q + 3] = lamp[i] * (1 + 1.3 * shock[i]); o[q + 4] = stand[j]; o[q + 5] = stand[j + 1]; o[q + 6] = stand[j + 2]; o[q + 7] = sc;
    o[q + 8] = hue[j]; o[q + 9] = hue[j + 1]; o[q + 10] = hue[j + 2]; o[q + 11] = phase[i]; o[q + 12] = V[j]; o[q + 13] = V[j + 1]; o[q + 14] = V[j + 2]; o[q + 15] = i;
  }
}
function survey() { const f = flight; let lean = 0, drift = 0, fast = 0, c = 0; for (let i = 0, k = 0; i < n; i += 3, k = i * 3) { if (f.landed[i]) continue; lean += Math.atan2(Math.hypot(f.A[k], f.A[k + 2]), 9.81 + f.A[k + 1]); drift += Math.hypot(f.P[k] - f.T[k], f.P[k + 1] - f.T[k + 1], f.P[k + 2] - f.T[k + 2]); fast = Math.max(fast, Math.hypot(f.V[k], f.V[k + 1], f.V[k + 2])); c++; } stat = { lean: (lean / Math.max(1, c)) * 57.2958, drift: drift / Math.max(1, c), fast }; }

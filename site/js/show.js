// The evening as one film, measured in seconds of flight time. route.js says at which second the show should come to rest; the clock here
// travels there at one cruising speed, and the flight model has to fly whatever comes out.
// For any film second this module gives every machine a goal, a light level, a colour and a rotor state.
import { ease } from './parts/match.js';
import { createOpening, starLamp, COME } from './opening.js';
export { COME, starLamp };

// Seconds each part takes near real flight limits (tools/bake.mjs prints the shortest safe leg between two figures).
export const LONG = { name: 5, home: 38, one: 17, lift: 19, out: 42, geese: 16, turn: 25, whale: 54, away: 20, seed: 38, down: 48, dark: 22 };
export const SPAN = { geese: [0, 0.6], whale: [0.07, 1.035], seedhead: [0, 1] }; // which part of each figure's own time the evening shows
export const FILM = {}; { let t = 0; for (const k in LONG) { FILM[k] = t; t += LONG[k]; } FILM.end = t; }
export const clamp = (x) => (x < 0 ? 0 : x > 1 ? 1 : x), smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
export const smoother = (x) => { x = clamp(x); return x * x * x * (x * (6 * x - 15) + 10); };
const LUM = { name: 1, geese: 1.2, whale: 1.15, seedhead: 1.8 }; // the figures were lit for another lens
const DEEP = [0.10, 0.36, 1]; // a lamp that shines into the water from just above it: the whale before it comes up and after it falls
const STANDBY = [1, 0.70, 0.38]; // the lamp on the ground and on the way home: warm white
export const AMBER = [1, 0.33, 0.03]; // the one lamp of the evening that is not like the others
// The amber machine is the one on the pad of "One drone". SEATS: its place in each figure: the dot of the i, the eye of the goose the camera meets, the whale's near eye, a seed of a low clump. dot: where the dot stands, and the machines that used to draw it.
const SEATS = {
  4096: { name: 265, geese: 614, whale: 0, seedhead: 2529, dot: [57.6, 95.2, -300], stem: 28, off: [258, 259, 260, 261, 262, 263, 264, 266, 267, 268, 269, 270, 271, 272, 1707, 1709, 1712, 1713, 1714, 1715, 1716, 1717, 1718, 1720, 1721] },
  1792: { name: 175, geese: 390, whale: 0, seedhead: 1080, dot: [39.3, 94.6, -300], stem: 16, off: [172, 173, 174, 176, 177, 178, 179, 180, 181] },
};
// The blackout, in film seconds after F.down: the other lamps go out, the amber one hangs alone, it drops, and it is down. way: how long it falls.
export const HUSH = { off: 0.4, drop: 7, way: 20, at: [-4, 9, -76] }; // at: where it hangs
export const hushAt = (f) => smooth((f - FILM.down + 10) / 7) * (1 - smooth((f - FILM.down - 14) / 12)); // how far the wind has died down around it
// The one cruising speed. Visitors judge speed by the picture, not by film seconds: where the camera covers much ground or the machines come close the film runs slower. [film second, film seconds a second].
export const TEMPO = [[0,6],[8,4.4],[15,4.2],[20,7.5],[24,9.6],[31,9.2],[36,6],[47,4.6],[56,3.4],[68,3.6],[80,4.6],[88,7.4],[95,9.5],[104,9],[110,6.6],[116,4.6],[121,4.3],[128,4.5],[135,3.9],[139.5,7.6],[155,8.2],[159.2,3.2],[161,2.2],[165.6,2.4],[169.5,4.6],[176,4.7],[204,4.6],[216,8],[232,8],[242,3.8],[250,2.9],[256,3],[261,4.5],[267,5],[272,3.6],[274,3.1],[281,3.1],[285,5.4],[291,8.8],[306,9],[314,7.2],[321,6],[332,4.4],[344,4.8]];
// v is the share of that speed, -1 to 1. gain: how fast it may change, a second; soft: rounds the corners of that; brake and near: the curve on which it comes to rest at a stop.
export const PACE = { gain: 1, soft: 0.18, brake: 0.85, near: 0.8 };
const CELL = 0.25, LAPS = Math.round(FILM.end / CELL), tempo = new Float64Array(LAPS + 2), trip = new Float64Array(LAPS + 2); // worked out once: the speed at every quarter of a film second, and the seconds of cruising from the start to there
{ let k = 0; for (let i = 0; i <= LAPS + 1; i++) { const f = i * CELL; while (k < TEMPO.length - 2 && f >= TEMPO[k + 1][0]) k++; const [a, x] = TEMPO[k], [b, y] = TEMPO[k + 1]; tempo[i] = x + (y - x) * smooth((f - a) / (b - a)); if (i) trip[i] = trip[i - 1] + (CELL * 2) / (tempo[i] + tempo[i - 1]); } }
const read = (T, f) => { const x = Math.min(LAPS, Math.max(0, f / CELL)), i = x | 0; return T[i] + (T[i + 1] - T[i]) * (x - i); };
export const tempoAt = (f) => read(tempo, f), tripAt = (f) => read(trip, f), filmOf = (s) => { let a = 0, b = LAPS; while (b - a > 1) { const m = (a + b) >> 1; if (trip[m] > s) b = m; else a = m; } return Math.min(FILM.end, Math.max(0, (a + (s - trip[a]) / (trip[b] - trip[a])) * CELL)); };
// The dive between geese and whale. sink: metres a second, under the 9 a machine can do; fold in radians; tip: how far a bird points down, the highest and, in full, those 50 m lower, which have the time for it; stagger: how far the low birds wait for the high ones; glide: metres a second forward, at most; small swarms half of it, or they leave the narrow picture.
// Film seconds after FILM.whale: glow, the blue lamps come up; wait, the whale begins to rise; end, it has made up for the wait, slowly, for its machines fly near their limits already; flown, nobody is on the way any more. home: after FILM.turn, everyone is in place.
const STOOP = { sink: 8.8, fold: 1.1, tip: [0.22, 0.8], stagger: 0.35, glide: 9 }, RISE = { glow: 1.6, wait: 2.7, end: 20, home: 28, flown: 4.6 };
export const sheet = (r) => 20 + r * 0.4; // height of row r once the field is in the air
export const TOP = 1.2, PARK = 0.038, REST = TOP + PARK; // field surface, lamp centre above it when parked

export function fieldGrid(n) {
  const rows = 64, cols = Math.ceil(n / rows), xyz = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { xyz[i * 3] = ((i % cols) - (cols - 1) / 2) * 2; xyz[i * 3 + 2] = 14 + 2 * ((i / cols) | 0); }
  return { rows, cols, xyz, hero: Math.min(n - 1, 18 * cols + Math.round(cols * 0.57)) };
}

// site/data/show-<n>.bin, written by tools/bake.mjs
export function unpack(buf, n) {
  const a = new Int16Array(buf, 0, n * 8), b = new Uint8Array(buf, n * 16), rest = new Float32Array(n * 3), names = ['name', 'geese', 'whale', 'seedhead', 'field'], perms = {}, delays = {};
  for (let i = 0; i < n * 3; i++) rest[i] = a[i] / 100 - (i % 3 === 2 ? 300 : 0);
  names.forEach((k, j) => { perms[k] = Uint16Array.from(a.subarray(n * (3 + j), n * (4 + j))); });
  ['home', 'geese', 'whale', 'seedhead', 'field'].forEach((k, j) => { delays[k] = Float32Array.from(b.subarray(n * (1 + j), n * (2 + j)), (v) => v / 255); });
  const at = SEATS[n], h = fieldGrid(n).hero; // the amber machine changes places with whoever was baked for its seat
  if (at) { for (const k of names) { const p = perms[k], slot = k === 'field' ? h : at[k], j = p.indexOf(slot); p[j] = p[h]; p[h] = slot; } delays.geese[h] = 0.6; /* in the middle of the flock */ rest.set(at.dot, at.name * 3); at.off.forEach((s, i) => { rest[s * 3] = (at.dot[0] + (i & 1 ? 0.9 : -0.9)) * 1.04; rest[s * 3 + 1] = (at.dot[1] - 9.5 - (i * at.stem) / at.off.length) * 1.04 - 0.2; rest[s * 3 + 2] = -312; }); } // one lamp is the whole dot; the others stand behind the stem of the i
  return { rest, kind: b.slice(0, n), perms, delays };
}
// Amber is a darker colour than white: the farther away, the more it needs to be found.
export const amberAt = (far, near = 55) => 0.95 + Math.min(5.5, far / near);

// Two machines in three fly the word. The rest fly a wide tilted ring around it: over the top far out, then low across
// the water in front of the bank, close enough to see the airframes. kind: 0 outline, 1 hairline, 2 fill, 3 ring.
export const wordCount = (n) => Math.round(n * 0.66);
const RING = (() => {
  const N = 720, at = (k) => { const a = (k / N) * Math.PI * 2, s = Math.sin(a), near = (s + 1) / 2; return [-215 * Math.cos(a), 5.2 + 131 * Math.pow(1 - near, 1.3), -174 + 168 * s]; }, P = new Float32Array((N + 1) * 3), L = new Float32Array(N + 1);
  for (let k = 0; k <= N; k++) { P.set(at(k), k * 3); if (k) L[k] = L[k - 1] + Math.hypot(P[k * 3] - P[k * 3 - 3], P[k * 3 + 1] - P[k * 3 - 2], P[k * 3 + 2] - P[k * 3 - 1]); }
  const M = 2048, E = new Float32Array((M + 1) * 6); for (let m = 0, k = 0; m <= M; m++) { const d = (m / M) * L[N]; while (k < N - 1 && L[k + 1] < d) k++; const q = (d - L[k]) / (L[k + 1] - L[k]), o = m * 6; for (let c = 0; c < 3; c++) { E[o + c] = P[k * 3 + c] + (P[k * 3 + 3 + c] - P[k * 3 + c]) * q; } const tx = P[k * 3 + 3] - P[k * 3], tz = P[k * 3 + 5] - P[k * 3 + 2], l = Math.hypot(tx, tz) || 1; E[o + 3] = tz / l; E[o + 5] = -tx / l; }
  return { E, M, length: L[N] };
})();
export function ring(j, m, t, P, o, own) { // machine j of m; own: how each one flies off its place, so that flights form (flights, below)
  const LANES = 5, lane = j % LANES, row = (j / LANES) | 0, rows = Math.ceil(m / LANES), h = Math.sin(j * 12.9898) * 43758.5453, r = h - Math.floor(h), v = 5.6;
  let s = ((row + lane * 0.37 + r * 0.45) / rows + (v * t) / RING.length + (own ? own.along[j] : 0)) % 1; if (s < 0) s += 1; const x = s * RING.M, k = Math.min(RING.M - 1, x | 0), q = x - k, a = k * 6, E = RING.E, w = (lane - 2) * 2.3 + (r - 0.5) * 1.5 + (own ? own.side[j] : 0), y = Math.sin(j * 1.7 + t * 0.35) * 0.35 + (((lane * 2) % 5) - 2) * 0.62 + (r - 0.5) * 0.7 + (own ? own.up[j] : 0);
  P[o] = E[a] + (E[a + 6] - E[a]) * q + E[a + 3] * w; P[o + 1] = E[a + 1] + (E[a + 7] - E[a + 1]) * q + y; P[o + 2] = E[a + 2] + (E[a + 8] - E[a + 2]) * q + E[a + 5] * w; return s;
}
// The ring is flown by flights of 3 to 35 machines, each with its own colour, brightness, height and circle: some close behind each other in a wedge, some loose.
const FLIGHTS = [[1, 0.78, 0.52], [0.52, 0.72, 1], [1, 0.52, 0.52], [0.86, 0.92, 1], [0.66, 0.54, 1], [1, 0.68, 0.40], [0.50, 0.84, 0.94]];
function flights(m) {
  const own = { along: new Float32Array(m), side: new Float32Array(m), up: new Float32Array(m), lum: new Float32Array(m), hue: new Uint8Array(m) }, rows = Math.ceil(m / 5), gap = RING.length / rows, h = (i) => { const s = Math.sin(i * 78.233 + 1.7) * 43758.5453; return s - Math.floor(s); }; let g = 0;
  for (let a = 0; a < rows; g++) { const c = Math.min(rows - a, 1 + Math.floor(Math.pow(h(g), 1.6) * 7)), mid = a + (c - 1) / 2, step = Math.min(gap, 2.9 + 1.6 * h(g + 50)), wedge = h(g + 90) > 0.4 ? 1.7 : 0, side = 17 * h(g + 130), up = -1.6 + 0.12 * side + 1.4 * h(g + 170), lum = 0.5 + 0.75 * h(g + 210);
    for (let j = a * 5; j < Math.min(m, (a + c) * 5); j++) { const row = (j / 5) | 0, r0 = Math.sin(j * 12.9898) * 43758.5453, r = r0 - Math.floor(r0); own.along[j] = (-(row - mid) * (gap - step) - r * 0.35 * gap - Math.abs((j % 5) - 2) * wedge) / RING.length; own.side[j] = side; own.up[j] = up; own.lum[j] = lum; own.hue[j] = (g * 3 + (h(g + 250) > 0.6 ? 1 : 0) + ((j % 5) % 2 && h(g + 290) > 0.4 ? 2 : 0)) % FLIGHTS.length; }
    a += c; }
  return own;
}
export function word({ rest, kind }, n) {
  const tint = new Float32Array(n * 3), base = [0.98, 1.05, 0.74], TAU = Math.PI * 2; for (let i = 0; i < n; i++) { const k = kind[i]; tint.set(k === 3 ? [0.50, 0.74, 1] : k === 2 ? [1, 0.76, 0.46] : [1, 0.80, 0.52], i * 3); } const dot = SEATS[n]?.name ?? -1; if (dot >= 0) tint.set(AMBER, dot * 3);
  const nw = wordCount(n), m = n - nw, own = flights(m); for (let i = nw; i < n; i++) tint.set(FLIGHTS[own.hue[i - nw]], i * 3);
  const opening = dot >= 0 ? createOpening({ n, nw, rest, tint, hero: dot, ringAt: (i, P, o) => ring(i - nw, m, 16, P, o, own) }) : null;
  const fig = { name: 'name', count: n, tint, age: 1e9, star: opening?.star, make: opening?.make, pose(t, u, P, G) { // age: flight seconds since first light
    const a1 = (TAU * t) / 12, a2 = (TAU * t) / 16, run = ((t * 0.075) % 1.35) * 420 - 230; // a gleam that crosses the word every 18 s
    for (let i = nw; i < n; i++) { const s = ring(i - nw, m, t, P, i * 3, own); G[i] = (0.42 + 0.34 * Math.pow(0.5 + 0.5 * Math.sin(s * TAU * 5 - t * 0.5), 2)) * own.lum[i - nw] * (0.5 + 0.5 * smooth((P[i * 3 + 1] - 12) / 40)); } // those by the water, near the lens, burn lower than the word
    for (let i = 0, j = 0; i < nw; i++, j += 3) { const x = rest[j], y = rest[j + 1], s = Math.sin(x * 0.026 - a1 + y * 0.01), c = Math.sin(x * 0.017 + a2 + 1.3), d = (x + y * 0.4 - run) / 20; P[j] = x + 0.4 * c; P[j + 1] = y + 1.1 * c + 0.4 * s; P[j + 2] = rest[j + 2] + 3 * s; G[i] = base[kind[i]] * (1 + 0.08 * Math.sin(x * 0.045 - a1 * 1.25)) * (1 + (d > -3 && d < 3 ? 0.7 * Math.exp(-d * d) : 0)); }
    opening?.pose(fig.age, P, G); // before the word stands
  } };
  return fig;
}

export function createShow(n, flight, { figures, perms, delays, pads }) {
  const { rows, cols, xyz: pad, hero } = pads, rest = REST, T = flight.T, arm = flight.arm;
  const PA = new Float32Array(n * 3), PB = new Float32Array(n * 3), GA = new Float32Array(n), GB = new Float32Array(n);
  const gain = new Float32Array(n), tone = new Float32Array(n * 3);       // what each light is asked to be
  const back = perms.field, rnd = new Float32Array(n), outAt = new Float32Array(n), room = new Float32Array(n); // room: the lamps right beside the amber one on the field burn lower, or it would drown in them
  for (let i = 0; i < n; i++) { const s = Math.sin(i * 127.1 + 3.7) * 43758.5453; rnd[i] = s - Math.floor(s); }
  // the order in which lamps go out: the dark comes in from the visitor's side, runs over the field toward the city with a ragged front and closes on one machine; that one is from "One drone" and keeps its lamp on. The last few hesitate.
  for (let i = 0; i < n; i++) { const o = back[i] * 3, x = pad[o], z = pad[o + 2]; room[i] = 0.35 + 0.65 * smooth((Math.hypot(x - pad[hero * 3], (z - pad[hero * 3 + 2]) * 0.6) - 2.5) / 4); const d = Math.min(1, Math.hypot(x - pad[hero * 3], z - pad[hero * 3 + 2]) / 100), a = (140 - z) / 126; outAt[i] = 0.05 + 0.62 * a + 0.24 * (1 - d) * (1 - d) + 0.04 * Math.sin(x * 0.11 + 1.3) + 0.02 * Math.sin(x * 0.31 - z * 0.12) + 0.09 * (rnd[i] - 0.5) + (rnd[i] > 0.97 ? 0.07 * a : 0); }
  { const by = Array.from({ length: n }, (_, i) => i).filter((i) => back[i] !== hero).sort((p, q) => outAt[p] - outAt[q]), last = [0.985, 0.945, 0.92, 0.88, 0.865, 0.85], top = outAt[by[by.length - 7]] || 1, low = outAt[by[0]]; for (let i = 0; i < n; i++) outAt[i] = 0.02 + ((outAt[i] - low) / (top - low)) * 0.8; last.forEach((v, k) => { if (by[by.length - 1 - k] >= 0) outAt[by[by.length - 1 - k]] = v; }); outAt[back.indexOf(hero)] = 9; }

  const S = {
    figures, perms, gain, tone, clock: 0, v: 0, pull: 0, idle: 0, rate: 1, back: 0, name: 'name', u: 0, last: back.indexOf(hero), // the machine that ends on the pad of "One drone"
   
    // film second f, eye position; writes flight.T, arm, gain, tone
    goals(f, eye) {
      const t = S.idle, F = FILM, part = (a, b) => (f - F[a]) / (F[b] - F[a]);
      if (f < F.home) { S.name = 'name'; still('name', t, 0, eye); }
      else if (f < F.one) { S.name = 'home'; toField('name', t, 0, part('home', 'one'), eye, delays.home, 0.3, 0.2); touchDown(f - F.home); }
      else if (f < F.lift) { S.name = 'one'; one(part('one', 'lift')); }
      else if (f < F.out) { S.name = 'lift'; lift(f - F.lift); }
      else if (f < F.geese) { S.name = 'out'; ramp(PA, GA, 1e3); figures.geese.pose(t, SPAN.geese[0], PB, GB, eye); blend(null, 'geese', part('out', 'geese'), delays.geese, 0.4, 0.18, 0.5, 14); }
      else if (f < F.turn) { S.name = 'geese'; still('geese', t, part('geese', 'turn'), eye); }
      else if (f < F.whale + RISE.flown) { S.name = f < F.whale ? 'turn' : 'whale'; S.u = f < F.whale ? part('turn', 'whale') : part('whale', 'away'); dive(t, f - F.turn, f - F.whale, eye); }
      else if (f < F.away) { S.name = 'whale'; still('whale', t, made(f - F.whale) / LONG.whale, eye); sinks(smooth((f - F.whale - 45) / 5)); }
      else if (f < F.seed) { S.name = 'away'; figures.whale.pose(t, SPAN.whale[1] + 0.16 * part('away', 'seed'), PA, GA, eye); figures.seedhead.pose(t, 0, PB, GB, eye); blend('whale', 'seedhead', part('away', 'seed'), delays.seedhead, 0.4, 0.3, 0.5, 8); sinks(1 - smooth((f - F.away) / 4)); }
      else if (f < F.down) { S.name = 'seed'; still('seedhead', t, part('seed', 'down'), eye); astray(f - F.seed); }
      else if (f < F.dark) { S.name = 'down'; fall(f - F.down, t, eye); }
      else { S.name = 'dark'; dark((f - F.dark) / (F.end - 3 - F.dark)); }
      amber(f, eye); return S.name;
    },
    // Move the clock toward film second `to` at cruising speed, with a soft start, stop and turn. Returns the flight time this frame covers.
    tick(dt, to) {
      const gap = tripAt(to) - tripAt(S.clock), g = Math.abs(gap), P = PACE, flat = P.brake * P.near * P.near, v = Math.sign(gap) * Math.min(1, g < flat ? g / P.near : Math.sqrt(2 * P.brake * (g - flat / 2))), before = S.clock;
      S.pull += Math.max(-P.gain * dt, Math.min(P.gain * dt, v - S.pull)); S.v += (S.pull - S.v) * (1 - Math.exp(-dt / P.soft));
      if (g < 2e-3 && Math.abs(S.v) < 0.01) { S.clock = to; S.v = S.pull = 0; } else S.clock = Math.min(FILM.end, Math.max(0, S.clock + S.v * tempoAt(S.clock) * dt));
      const base = S.name === 'geese' ? 2 : 1; let rate = dt > 0 ? Math.max(base, Math.abs(S.clock - before) / dt) : base; rate = Math.max(rate, 1 + S.back); const come = figures.name; if (come.age < COME.end) rate = Math.max(rate, COME.rate);
      S.rate += (rate - S.rate) * (1 - Math.exp(-dt / 0.2)); const life = Math.max(S.rate, rate * 0.6) * dt;
      S.idle += Math.min(life, dt * Math.max(1.6, base)); if (come.age < COME.end) come.age += life; return life;
    },
    settle(age = 1e9) { figures.name.age = age; },
  };

  function still(f, t, u, eye) {
    const m = figures[f], p = perms[f], c = m.tint, k = SPAN[f], fo = m.foam; const lum = LUM[f]; m.pose(t, k ? k[0] + (k[1] - k[0]) * u : u, PA, GA, eye); S.u = u;
    for (let i = 0, j = 0; i < n; i++, j += 3) { const s = p[i], q = s * 3; T[j] = PA[q]; T[j + 1] = PA[q + 1]; T[j + 2] = PA[q + 2]; const g = GA[s]; if (g < 0) { gain[i] = -g; tone[j] = DEEP[0]; tone[j + 1] = DEEP[1]; tone[j + 2] = DEEP[2]; } else { gain[i] = g * lum; tone[j] = c[q]; tone[j + 1] = c[q + 1]; tone[j + 2] = c[q + 2]; } if (fo && fo[s] > 0) wash(j, fo[s], m.spray, q); arm[i] = 1; }
  }
  const wash = (j, k, w, r) => { for (let c = 0; c < 3; c++) tone[j + c] += (w[r + c] - tone[j + c]) * k; }; // the whale's body takes the colours of the splash it turns into
  // The amber lamp, at every film second, on top of what the figure asked for. Under water and after its dive it is only a glow.
  function amber(f, eye) {
    const j = hero * 3, F = FILM, far = Math.hypot(T[j] - eye[0], T[j + 1] - eye[1], T[j + 2] - eye[2]); tone[j] = AMBER[0]; tone[j + 1] = AMBER[1]; tone[j + 2] = AMBER[2]; if (f >= F.one && f < F.lift) return;
    let k = 1; if (f < F.one) k = (1 - smooth((f - F.one + 2.4) / 1.2)) * (f < F.home && figures.name.age < COME.end ? starLamp(figures.name.age) : 1); else if (f >= F.turn && f < F.whale) k = smooth((T[j + 1] - 2.5) / 2.4) * (1 - smooth((f - F.turn - 21) / 3)); else if (f >= F.whale && f < F.away) k = smooth((f - F.whale - RISE.wait) / 1.4) * (0.2 + 1.2 * smooth((f - F.whale - 3) / 5)) * (1 - 0.96 * smooth((f - F.whale - 47) / 3)); else if (f >= F.away && f < F.seed) k = 0.05 + 0.95 * smooth((f - F.away - 3) / 10);
    if (f >= F.down) k = 1 + 1.4 * smooth((f - F.down) / 3) - 1.4 * smooth((f - F.down - 10) / 8);
    gain[hero] = k * amberAt(far, 55 - 23 * smooth((f - F.down - 18) / 4));
  }
  // Every machine leaves its slot in a at its own moment and flies one leg to its slot in b: speed up, cruise, brake.
  function blend(a, b, w, delay, spread, f, dim, arc) {
    const p = a && perms[a], q = perms[b], ca = a && figures[a].tint, cb = figures[b].tint, fo = a && figures[a].foam; S.u = w;
    for (let i = 0, j = 0; i < n; i++, j += 3) {
      const s = p ? p[i] : i, r = s * 3, o = q[i], v = o * 3, x = clamp((w - delay[i] * spread) / (1 - spread)), e = ease(x, f), lift = 4 * e * (1 - e) * arc;
      T[j] = PA[r] + (PB[v] - PA[r]) * e; T[j + 1] = PA[r + 1] + (PB[v + 1] - PA[r + 1]) * e + lift * (0.4 + rnd[i]); T[j + 2] = PA[r + 2] + (PB[v + 2] - PA[r + 2]) * e;
      const mid = clamp((0.5 - Math.abs(x - 0.5)) * 6), k = smooth(x * 1.5 - 0.25), g0 = GA[s], g1 = GB[o], ga = g0 < 0 ? -g0 : g0 * (a ? LUM[a] : 1), base = ga + ((g1 < 0 ? -g1 : g1 * LUM[b]) - ga) * smooth((x - 0.8) / 0.2), da = g0 < 0 ? 1 - k : 0, db = g1 < 0 ? k : 0;
      gain[i] = base + (dim - base) * mid;
      if (ca) { tone[j] = ca[r] + (cb[v] - ca[r]) * k; tone[j + 1] = ca[r + 1] + (cb[v + 1] - ca[r + 1]) * k; tone[j + 2] = ca[r + 2] + (cb[v + 2] - ca[r + 2]) * k; }
      else { tone[j] = STANDBY[0] + (cb[v] - STANDBY[0]) * k; tone[j + 1] = STANDBY[1] + (cb[v + 1] - STANDBY[1]) * k; tone[j + 2] = STANDBY[2] + (cb[v + 2] - STANDBY[2]) * k; }
      if (fo && fo[s] > 0) wash(j, fo[s] * (1 - k), figures[a].spray, r); const w0 = da + db; if (w0 > 0) { tone[j] += (DEEP[0] - tone[j]) * w0; tone[j + 1] += (DEEP[1] - tone[j + 1]) * w0; tone[j + 2] += (DEEP[2] - tone[j + 2]) * w0; }
      arm[i] = 1;
    }
  }
  // The geese fold their wings and dive, one after the other. Each lamp turns blue as it nears the water and goes out at the surface; its machine levels off and flies dark, low over the water, to its place in the whale.
  // x: film seconds since the dive began, z: since the whale's part began. 
  let plan = null;
  const made = (z) => { if (z >= RISE.end) return z; const h = RISE.end - RISE.wait, R = (RISE.end - 1) / (h - 1.5), x = clamp((z - RISE.wait) / h) * h; return x < 1 ? (R * x * x) / 2 : x < h - 2 ? R * (x - 0.5) : RISE.end - (h - x) - ((R - 1) * (h - x) ** 2) / 4; }; // film seconds of its own time the whale has made at z: nothing, then a little faster than life, then as before
  function dive(t, x, z, eye) {
    const geese = figures.geese, whale = figures.whale, p = perms.geese, q = perms.whale, ca = geese.tint, cb = whale.tint, B = geese.debug, w = made(z); // the whale waits under water while its shadow swims, then makes up for it
    if (!plan) { geese.pose(0, SPAN.geese[1], PA, GA, eye); whale.pose(0, SPAN.whale[0], PB, GB, eye); const top = Math.max(...B.map((b) => b.m[10])); plan = B.map((b) => { const low = top - b.m[10], [a, z] = STOOP.tip; return { at: 0.15 + (low / STOOP.sink) * STOOP.stagger, tip: a + (z - a) * clamp(low / 50), fall: 1 + b.m[10] / STOOP.sink, x: 0, z: 0 }; }); for (let i = 0; i < n; i++) { const g = p[i], b = plan[geese.bird[g]], c = B[geese.bird[g]]; b.x += (PB[q[i] * 3] - PA[g * 3]) / (c.to - c.from); b.z += (PB[q[i] * 3 + 2] - PA[g * 3 + 2]) / (c.to - c.from); } for (const b of plan) { const k = Math.min(1, (STOOP.glide * (n < 3000 ? 0.5 : 1) * b.fall) / (Math.hypot(b.x, b.z) || 1)); b.x *= k; b.z *= k; } } geese.pose(t, SPAN.geese[1], PA, GA, eye); whale.pose(t, SPAN.whale[0] + (SPAN.whale[1] - SPAN.whale[0]) * (w / LONG.whale), PB, GB, eye); // x, z: how far the bird glides forward while it falls, toward where its machines are needed next
    const blue = smooth((z - RISE.glow) / 2.6), seen = smooth((z - RISE.wait) / 1.4);
    for (let k = 0; k < B.length; k++) {
      const b = B[k], m = b.m, s = x - plan[k].at, fold = STOOP.fold * smooth(s / 4.4), tip = plan[k].tip * smooth(s / 5), v = STOOP.sink, ta = v / 4, drop = s <= 0 ? 0 : s < ta ? 2 * s * s : v * (s - ta / 2), cf = Math.cos(fold), sf = Math.sin(fold), ct = Math.cos(tip), st = Math.sin(tip), hl = Math.hypot(m[0], m[2]), hx = m[0] / hl, hz = m[2] / hl, root = 0.05 * b.S, front = 0.1 * b.S, lead = 0.494 * b.S * hl * st, go = ease(clamp(s / plan[k].fall), 0.35), gx = plan[k].x * go, gz = plan[k].z * go;
      for (let i = b.from; i < b.to; i++) {
        const r = i * 3, own = PA[r + 1] - drop; let dx = PA[r] - m[9], dy = PA[r + 1] - m[10], dz = PA[r + 2] - m[11], fx = dx * m[0] + dy * m[1] + dz * m[2], up = dx * m[3] + dy * m[4] + dz * m[5], side = dx * m[6] + dy * m[7] + dz * m[8];
        if (fold && geese.kind[i]) { const g = side < 0 ? -1 : 1, o = side * g - root, e = fx - front, inn = o * cf + e * sf; fx = front + e * cf - o * sf; side = g * (root + inn + ((Math.sqrt(inn * inn + 4) - inn) / 2) * Math.min(1, fold * 4)); up += 2.2 * sf * clamp(1 - inn / 4); } // the wing swings back about its shoulder and lies along the body
        dx = m[0] * fx + m[3] * up + m[6] * side; dy = m[1] * fx + m[4] * up + m[7] * side; dz = m[2] * fx + m[5] * up + m[8] * side; const on = dx * hx + dz * hz, by = on * ct + dy * st - on; PA[r] = m[9] + dx + hx * by + gx; PA[r + 1] = Math.max(own, m[10] + dy * ct - on * st - drop + lead); PA[r + 2] = m[11] + dz + hz * by + gz; // nose down about the bill, however far the bird banks; nobody is asked to sink faster than he can
      }
    }
    for (let i = 0, j = 0; i < n; i++, j += 3) {
      const g = p[i], r = g * 3, o = q[i], v = o * 3, b = plan[geese.bird[g]], d = PA[r + 1] - 1.3, y = 1.3 + (d + Math.sqrt(d * d + 20)) / 2, sunk = clamp((-d - 6) / 18), touch = x + d / STOOP.sink; // touch: when it meets the water
      const X = PB[v] - PA[r], Z = PB[v + 2] - PA[r + 2], leg = Math.max(5, Math.sqrt(X * X + Z * Z) / 12.5), e = ease(clamp((x - Math.max(b.at + 5, Math.min(touch, RISE.home - leg))) / leg), 0.25), low = PB[v + 1] + 2.5 * rnd[i] * (1 - e);
      T[j] = PA[r] + X * e; T[j + 2] = PA[r + 2] + Z * e; T[j + 1] = e >= 1 ? PB[v + 1] : y + (low - y) * Math.max(smooth(sunk), smooth((e - 0.5) * 2)); arm[i] = 1;
      const up = Math.max(y, flight.P[j + 1]), wet = smooth((up - 2) / 2.4) * (1 - smooth((-d - 3) / 6)), cold = 1 - smooth((up - 4) / 14), there = smooth((e - 0.9) * 10), g1 = GB[o], a = GA[g] * LUM.geese * wet, c = (g1 < 0 ? -g1 * blue : g1 * LUM.whale * seen) * there;
      gain[i] = Math.max(a, c); if (c > a) { const k = g1 < 0; for (let h = 0; h < 3; h++) tone[j + h] = k ? DEEP[h] : cb[v + h]; } else for (let h = 0; h < 3; h++) tone[j + h] = ca[r + h] + (DEEP[h] - ca[r + h]) * cold;
    }
  }
  // Home: across first, then down onto the pad. The lamp dims to a running light on the way.
  function toField(a, t, u, w, eye, delay, spread, f) {
    figures[a].pose(t, u, PA, GA, eye); const p = perms[a], c = figures[a].tint; S.u = w;
    for (let i = 0, j = 0; i < n; i++, j += 3) {
      const s = p[i], r = s * 3, o = j, x = clamp((w - delay[i] * spread) / (1 - spread)), e = ease(clamp(x / 0.84), f), v = ease(clamp((x - 0.1) / 0.9), 0.34), k = smooth(x * 4);
      T[j] = PA[r] + (pad[o] - PA[r]) * e; T[j + 2] = PA[r + 2] + (pad[o + 2] - PA[r + 2]) * e; T[j + 1] = x >= 1 ? rest : PA[r + 1] + (rest - PA[r + 1]) * v;
      const g0 = GA[s] * LUM[a], run = 0.30 + 0.25 * rnd[i], to = x >= 1 ? 0 : run;
      gain[i] = g0 + (to - g0) * k;
      tone[j] = c[r] + (STANDBY[0] - c[r]) * k; tone[j + 1] = c[r + 1] + (STANDBY[1] - c[r + 1]) * k; tone[j + 2] = c[r + 2] + (STANDBY[2] - c[r + 2]) * k; arm[i] = x < 1 ? 1 : 0;
    }
  }
  // The dot of the i comes down from the word to its pad, ahead of the camera; its lamp goes out there, before it wakes for "One drone".
  function touchDown(s) {
    const j = hero * 3, r = perms.name[hero] * 3, x = clamp((s - 0.5) / (LONG.home - 3)), e = ease(x, 0.22), v = ease(clamp((x - 0.1) / 0.9), 0.34);
    T[j] = PA[r] + (pad[j] - PA[r]) * e; T[j + 1] = x >= 1 ? rest : PA[r + 1] + (rest - PA[r + 1]) * v; T[j + 2] = PA[r + 2] + (pad[j + 2] - PA[r + 2]) * e; arm[hero] = x < 1 ? 1 : 0;
  }
  // The whale's eye goes down to the water when everything round it has become the splash, and is the last to go under.
  function sinks(k) { T[hero * 3 + 1] += (2.7 - T[hero * 3 + 1]) * k; }
  // Out of the gust. Every lamp but one goes out, and the machines set off for home in the dark. The one that is left hangs over the water; then it drops, and each machine it passes lights up:
  // front is how far along its way the light has come, a wake that opens behind it, runs on over the field and leaves it lit.
  function fall(s, t, eye) {
    figures.seedhead.pose(t, 1, PA, GA, eye); const p = perms.seedhead, c = figures.seedhead.tint, delay = delays.field, h = hero * 3; S.u = s / LONG.down;
    const [ax, ay, az] = HUSH.at, x0 = clamp((s - HUSH.drop) / HUSH.way), way = ease(x0, 0.25), dx = pad[h] - ax, dz = pad[h + 2] - az, hx = ax + dx * way, low = 3.4, hy = x0 >= 1 ? rest : ay + (low - ay) * ease(clamp(x0 / 0.26), 0.5) + (rest - low) * ease(clamp((x0 - 0.7) / 0.27), 0.4), hz = az + dz * way, l0 = s - HUSH.drop, reach = l0 > 0 ? 12 * l0 + 0.62 * l0 * l0 : 0;
    for (let i = 0, j = 0; i < n; i++, j += 3) {
      const r = p[i] * 3, o = back[i] * 3, x = clamp((s / 42 - delay[i] * 0.3) / 0.7), e = ease(clamp(x / 0.84), 0.2), v = ease(clamp((x - 0.1) / 0.9), 0.34);
      T[j] = PA[r] + (pad[o] - PA[r]) * e; T[j + 2] = PA[r + 2] + (pad[o + 2] - PA[r + 2]) * e; T[j + 1] = x >= 1 ? rest : PA[r + 1] + (rest - PA[r + 1]) * v; arm[i] = x < 1 ? 1 : 0;
      const off = s < 1.4 ? 1 - smooth((s - rnd[i] * 0.5) / HUSH.off) : 0; let g = off * GA[p[i]] * LUM.seedhead, k = off > 0 ? 0 : 1;
      if (reach > 0) { const X = T[j] - hx, Y = T[j + 1] - hy, Z = T[j + 2] - hz, l = smooth((reach - Math.sqrt(X * X + Y * Y + Z * Z) + 9 * rnd[i]) / 14), run = 0.34 + 0.25 * rnd[i]; g += (run + (0.8 * room[i] - run) * smooth((x - 0.8) / 0.2) + 1.6 * l * (1 - l)) * l; }
      gain[i] = g; tone[j] = c[r] + (STANDBY[0] - c[r]) * k; tone[j + 1] = c[r + 1] + (STANDBY[1] - c[r + 1]) * k; tone[j + 2] = c[r + 2] + (STANDBY[2] - c[r + 2]) * k;
    }
    T[h] = hx; T[h + 1] = hy; T[h + 2] = hz; arm[hero] = x0 < 1 ? 1 : 0;
  }
  // The amber seed is carried farther than any other, and is the last to come back: not to its place in the globe but low over the water in front of it, where it will hang alone.
  function astray(s) {
    const j = hero * 3, k = smoother((s - 9) / 10), e = ease((s - 15.5) / 22.5, 0.2); T[j] += 22 * k; T[j + 1] += 5 * k; T[j + 2] += 5 * k; for (let c = 0; c < 3; c++) T[j + c] += (HUSH.at[c] - T[j + c]) * e;
  }
  function parked(i, j, o) { T[j] = pad[o]; T[j + 1] = rest; T[j + 2] = pad[o + 2]; arm[i] = 0; tone[j] = STANDBY[0]; tone[j + 1] = STANDBY[1]; tone[j + 2] = STANDBY[2]; }
  // One machine wakes: rotors first, then the lamp, then off the pad to eye height.
  const AHEAD = 2.4, climb = (s) => smoother((s + AHEAD) / 10); // film seconds the amber machine leaves the field before F.lift, ahead of everyone
  function one(u) {
    S.u = u; for (let i = 0, j = 0; i < n; i++, j += 3) { parked(i, j, j); gain[i] = 0; }
    const j = hero * 3, t = S.idle; arm[hero] = u > 0.02 ? 1 : 0; gain[hero] = smooth((u - 0.11) / 0.04);
    const h = smooth((u - 0.34) / 0.44) * 1.30; if (h > 0.01) { T[j] += Math.sin(t * 0.55) * 0.10 * h; T[j + 1] = rest + 0.05 + h + Math.sin(t * 0.8) * 0.03; T[j + 2] += Math.sin(t * 0.43 + 1) * 0.08 * h; }
    const e = climb((u - 1) * LONG.one); if (e > 0) { T[j + 1] += (sheet((hero / cols) | 0) + 1.5 * Math.sin(t * 0.9 - ((hero / cols) | 0) * 0.2) - T[j + 1]) * e; T[j + 2] -= e * 7; }
  }
  // Rows leave in order, the row by the water first, and stack into a sloping sheet over the field. The sheet never stands still: a slow swell runs through it.
  const leaves = (i) => 1.9 + ((i / cols) | 0) * 0.15 + rnd[i] * 0.2;
  function ramp(P, G, s) {
    const t = S.idle; for (let i = 0, j = 0; i < n; i++, j += 3) {
      const r = (i / cols) | 0, at = leaves(i), e = i === hero ? climb(s) : smoother((s - at) / 7.2);
      P[j] = pad[j]; P[j + 1] = s > at ? rest + 0.06 + (sheet(r) + 1.5 * Math.sin(t * 0.9 - r * 0.2) - rest) * e : rest; P[j + 2] = pad[j + 2] - e * 7;
      if (i === hero) P[j + 1] = rest + 1.35 + (sheet(r) + 1.5 * Math.sin(t * 0.9 - r * 0.2) - rest - 1.35) * e; G[i] = 0.85;
    }
  }
  function lift(s) {
    S.u = clamp(s / LONG.lift); ramp(T, gain, s);
    for (let i = 0, j = 0; i < n; i++, j += 3) { const at = leaves(i); gain[i] = i === hero ? 1 : 0.85 * smooth((s - at + 0.9) / 0.35); arm[i] = i === hero || s > at - 1.5 ? 1 : 0; tone[j] = STANDBY[0]; tone[j + 1] = STANDBY[1]; tone[j + 2] = STANDBY[2]; }
  }
  // On the field again: lamps go out one by one.
  function dark(u) { S.u = u; for (let i = 0, j = 0; i < n; i++, j += 3) { parked(i, j, back[i] * 3); gain[i] = 0.8 * room[i] * (1 - smooth((u * 1.03 - outAt[i]) / 0.012)); } }
  return S;
}

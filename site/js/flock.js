// The machines that do not fly the name. They go on performing round it: in one or two troupes they draw pictures (pictures.js) behind, beside, above and below it, and travel from
// one to the next as a flock, the way starlings gather at dusk. Eight more are the few that now and then cross close to the bank.
// Everything follows from the time alone: which picture comes when and where is drawn from fixed random numbers, and who leads a flock is a curve, steered once like a machine with real limits.
// Times and speeds are the visitor's; the machines have two flight seconds for each of his (STAGE in show.js).
import { MAKE, hash, o } from './pictures.js';
import { ease } from './parts/match.js';
import { pair } from './opening.js';

const TAU = Math.PI * 2, clamp = (x) => (x < 0 ? 0 : x > 1 ? 1 : x), smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
const STEP = 0.25, BEFORE = 24, DT = 0.05, N = 5; // curves: a knot every quarter second, from 24 s before first light on
export const FEW = 8;
const EYE = [0, 4, 4.5]; // where the visitor stands while the name is up

// A curve that grows as it is asked for. go(t, p, v) says where to be heading at that moment: { x, y, z, v, push, lit, still }.
function curve(from, go) {
  let K = new Float32Array(3 * 1024), lamp = new Float32Array(1024), n = 0; const p = [...from], v = [0, 0, 0], a = [0, 0, 0], A = [0, 0, 0];
  const grow = (t) => { while ((n - 5) * STEP - BEFORE < t) {
    if (n === lamp.length) { const k = new Float32Array(K.length * 2), l = new Float32Array(n * 2); k.set(K); l.set(lamp); K = k; lamp = l; } K[n * 3] = p[0]; K[n * 3 + 1] = p[1]; K[n * 3 + 2] = p[2]; const T = n * STEP - BEFORE;
    for (let i = 0; i < N; i++) { const g = go(T + i * DT, p, v); if (i === 0) lamp[n] = g.lit === false ? 0 : 1; const dx = g.x - p[0], dy = g.y - p[1], dz = g.z - p[2], l = Math.hypot(dx, dy, dz) || 1e-6, push = g.push || 13, want = g.still ? Math.min(g.v, l < 2.5 ? l * 1.1 : Math.sqrt(1.1 * push * Math.max(0, l - 1))) : Math.min(g.v, l * 1.2); A[0] = ((dx / l) * want - v[0]) * 1.8; A[1] = ((dy / l) * want - v[1]) * 1.8; A[2] = ((dz / l) * want - v[2]) * 1.8; const m = Math.min(1, push / (Math.hypot(A[0], A[1], A[2]) || 1)); for (let c = 0; c < 3; c++) { a[c] += (A[c] * m - a[c]) * (1 - Math.exp(-DT / 0.25)); v[c] += a[c] * DT; p[c] += v[c] * DT; } } n++; } };
  return { grow, lamp: (t) => { const x = Math.max(0, (t + BEFORE) / STEP - 1), i = x | 0; return lamp[i] + (lamp[i + 1] - lamp[i]) * (x - i); }, at(t, q) { // place and speed; no corners in either
    grow(t); const x = Math.max(0, (t + BEFORE) / STEP - 1), i = x | 0, f = x - i, f2 = f * f, f3 = f2 * f, a = (1 - 3 * f + 3 * f2 - f3) / 6, b = (4 - 6 * f2 + 3 * f3) / 6, c = (1 + 3 * f + 3 * f2 - 3 * f3) / 6, d = f3 / 6, j = i * 3, A = (-1 + 2 * f - f2) / 2 / STEP, B = (-4 * f + 3 * f2) / 2 / STEP, C = (1 + 2 * f - 3 * f2) / 2 / STEP, D = f2 / 2 / STEP;
    for (let k = 0; k < 3; k++) { const p = K[j + k], q1 = K[j + 3 + k], q2 = K[j + 6 + k], q3 = K[j + 9 + k]; q[k] = a * p + b * q1 + c * q2 + d * q3; q[3 + k] = A * p + B * q1 + C * q2 + D * q3; } return q; } };
}

// --- the programme
// Places, wide pictures first. zone: the part of the sky a picture takes, so that two at a time do not meet. dur: one machine's way in; In: until the last has arrived; then it lives; Out: until the last has left.
const LIST = {
  jelly: (s, R) => ({ zone: s, at: [s > 0 ? 168 : -180, 74, -345], to: [s > 0 ? 168 : -180, 106, -345], size: 0.9 + 0.08 * R(), dur: 4.4, In: 6, live: 14.5, Out: 5.5 }),
  manta: (s, R) => ({ zone: 'D', at: [-s * 188, 29, -335], to: [s * 188, 31, -335], deep: 50 + 30 * R(), size: 0.84, dur: 4.2, In: 7, live: 12.5, Out: 8.4 }),
  comet: (s, R) => ({ zone: 'U', ends: s, at: [-s * 212, 96 + 30 * R(), -405], to: [s * 212, 74 + 30 * R(), -410], deep: 22, size: 1, dur: 3.4, In: 9, live: 10.9, Out: 8.6 }),
  planet: (s, R) => (R() < 0.6 ? { zone: 'U', at: [96 + 24 * R(), 84, -430], to: [96 + 12 * R(), 149, -430], size: 1, dur: 4.6, In: 7, live: 12.5, Out: 5.5 } : { zone: s, at: [s * 214, 52, -430], to: [s * 220, 112, -430], size: 1.08, dur: 4.6, In: 7, live: 12.5, Out: 5.5 }),
  ribbon: (s, R) => ({ zone: 'W', at: [-4, 74, -300], loop: [160, 44, 52], low: 5, from: [s * 156, 66, -300], to: [-s * 60, 100, -345], size: 1, dur: 4.6, In: 7, live: 14.5, Out: 5.5 }),
  aurora: (s, R) => ({ zone: 'D', at: [s * 24 * R(), 13, -420], from: [0, 40, -400], to: [s * 15, 40, -400], wide: 205, size: 1, dur: 5, In: 8, live: 12.5, Out: 6 }),
  flowers: (s, R) => { const x = s > 0 ? 0 : 9; return { zone: s, at: [s * (152 + x), 92, -350], to: [s * (150 + x), 70, -330], blooms: [[s * (118 + x), 37, -430, 25, 0.16], [s * (196 + x), 126 + 6 * R(), -400, 33, 0.28], [s * (147 + x), 45, -312, 37, 0.56]], size: 1, dur: 5, In: 6.5, live: 11.5, Out: 5.5 }; },
  rings: (s, R) => (R() < 0.6 ? { zone: s, at: [s * 152, 4, -345], from: [s * 150, 30, -345], to: [s * 146, 44, -345], size: 1, dur: 4.2, In: 5.5, live: 11, Out: 5 } : { zone: 'D', at: [42, 4, -335], from: [42, 26, -335], to: [42, 34, -335], size: 0.8, dur: 4.2, In: 5.5, live: 11, Out: 5 }),
  butterfly: (s, R) => ({ zone: s, at: [s * 152, 44, -305], to: [s * 166, 102 + 6 * R(), -350], size: 1, dur: 4.2, In: 5.5, live: 13.5, Out: 5 }),
  galaxy: (s, R) => (R() < 0.55 ? { zone: 'U', at: [104 + 14 * R(), 146, -430], size: 0.92, dur: 5, In: 7, live: 11.5, Out: 5.5 } : { zone: s, at: [s * 216, 106 + 14 * R(), -440], size: 1.05, dur: 5, In: 7, live: 11.5, Out: 5.5 }),
  feather: (s, R) => ({ zone: s, at: [s * 156, 118, -335], to: [s * 160, 52, -320], sway: 1, size: 1, dur: 4.2, In: 6, live: 12.5, Out: 5 }),
};
// A tall screen shows one at a time, above the name or below it.
const TALL = {
  jelly: () => ({ at: [4, 152, -330], to: [4, 176, -330], size: 0.95, dur: 4.4, In: 6, live: 13.5, Out: 5.5 }),
  manta: (s, R) => ({ at: [-s * 118, 30, -330], to: [s * 118, 31, -330], deep: 50, size: 0.72, dur: 4, In: 6.5, live: 10.5, Out: 8 }),
  comet: (s, R) => ({ at: [-s * 128, 150 + 30 * R(), -390], to: [s * 128, 92, -400], deep: 30, size: 0.95, dur: 3, In: 8.2, live: 7.5, Out: 8 }),
  planet: (s, R) => ({ at: [s * 20, 150, -360], to: [s * 14, 190, -360], size: 1.15, dur: 4.4, In: 6.5, live: 11.5, Out: 5.5 }),
  ribbon: (s) => ({ at: [-4, 80, -300], loop: [94, 46, 50], low: 3, from: [s * 90, 72, -300], to: [-s * 40, 108, -340], size: 0.9, dur: 4.4, In: 6.5, live: 13.5, Out: 5.5 }),
  aurora: (s) => ({ at: [0, 13, -400], from: [0, 38, -385], to: [s * 30, 42, -385], wide: 136, size: 0.9, dur: 4.8, In: 7, live: 11.5, Out: 6 }),
  flowers: (s, R) => (R() < 0.6 ? { at: [0, 178, -350], blooms: [[-s * 52, 206, -420, 26, 0.24], [s * 26, 172, -330, 42, 0.76]], size: 1, dur: 4.8, In: 6, live: 11.5, Out: 5.5 } : { at: [0, 178, -350], blooms: [[0, 176, -320, 46, 1]], size: 1, dur: 4.8, In: 6, live: 10.5, Out: 5.5 }),
  rings: (s) => ({ at: [s * 26, 4, -330], from: [s * 26, 26, -330], to: [s * 26, 36, -330], size: 0.86, dur: 4.2, In: 5.5, live: 10.5, Out: 5 }),
  butterfly: (s) => ({ at: [-s * 34, 156, -310], to: [s * 30, 196, -330], size: 1.2, dur: 4.2, In: 5.5, live: 12.5, Out: 5 }),
  galaxy: (s) => ({ at: [s * 12, 188, -390], size: 1.35, dur: 4.8, In: 6.5, live: 11.5, Out: 5.5 }),
  feather: (s) => ({ at: [-s * 14, 214, -330], to: [s * 16, 158, -320], sway: 1.3, size: 1.2, dur: 4.2, In: 6, live: 12.5, Out: 5 }),
};
const TROUPES = [['jelly', 'comet', 'ribbon', 'aurora', 'manta', 'flowers'], ['butterfly', 'planet', 'galaxy', 'rings', 'feather']], LUM = { jelly: 1.25, manta: 1.6, comet: 2.1, planet: 1.9, ribbon: 1.4, aurora: 3, flowers: 2.2, rings: 1.35, butterfly: 1.9, galaxy: 1.6, feather: 1.5 }, REST = 96; // LUM: how bright, none as bright as the word. REST: seconds before a picture may come again
const MUSIC = 11.1, PHRASE = 4.44; // the music's four bars, from when the name stands: about every second picture is complete on such a line
const WAY = 19; // metres a second a flock travels at, on the whole
const clash = (a, b) => { const p = a.zone, q = b.zone; return p === q || a.ends === q || b.ends === p || ((p === 'W' || q === 'W') && p !== 'U' && q !== 'U'); }; // ends: the side a comet comes to rest on
function programme(small) {
  let seed = small ? 40.2 : 20.7; const R = () => hash((seed += 1.618)), S = small ? [{ kinds: [...TROUPES[1], ...TROUPES[0]], first: ['aurora', 'flowers', 'manta'] }] : [{ kinds: TROUPES[0], first: ['aurora', 'jelly'] }, { kinds: TROUPES[1], first: ['butterfly', 'galaxy'] }];
  const make = (w, kind, T, side, place) => { const s = S[w], a = { kind, T, side, hue: Math.floor(R() * 4), r: [R(), R(), R()], deep: 0, sway: 1, low: 0, wide: 0, loop: null, blooms: null, ...(place || (small ? TALL : LIST)[kind](side, R)) }; a.to ||= a.at; a.from ||= a.at; const b = s.acts[s.acts.length - 1], way = b ? Math.hypot(a.from[0] - b.to[0], a.from[1] - b.to[1], a.from[2] - b.to[2]) : 0; if (b) a.T = Math.max(T, b.E + way / WAY + 1.2 - a.dur * 0.35, b.gone + 0.35); /* as far as the flock has to fly, and not before the last one has left the picture before */ if (s.acts.length > 1) { const late = PHRASE - ((((a.T + a.In - MUSIC) % PHRASE) + PHRASE) % PHRASE); if (late < 2.5) a.T += late; } a.E = a.T + a.In + a.live; a.gone = a.E + a.Out; s.acts.push(a); s.seen[kind] = a.E; s.stood[kind] = a.at; s.next = a.gone - 1 + 4 * R() ** 2; return a; };
  S.forEach((s, w) => { s.acts = []; s.seen = {}; s.stood = {}; s.next = 0; const k = small ? 'jelly' : ['jelly', 'galaxy'][w], a = make(w, k, -20, w ? -1 : 1); a.live = 23 - a.In; a.E = 3; a.gone = 3 + a.Out; a.to = [w ? 30 : 0, 30, small ? -300 : -320]; delete s.seen[k]; delete s.stood[k]; s.next = w ? 14.5 : 9.8; }); // the ones before first light stand in a still picture of the name
  // The next picture: of those that have not been seen for a while, one that is not far to fly to and not on the side where the other troupe is busy.
  function add() {
    let w = 0; S.forEach((z, k) => { if (z.next < S[w].next) w = k; }); const s = S[w], T = s.next, n = s.acts.length - 1, first = s.first[n], kinds = first ? [first] : s.kinds.filter((k) => T - (s.seen[k] ?? -1e3) > REST).sort((p, q) => (s.seen[p] ?? -1e3 - hash(T + p.length)) - (s.seen[q] ?? -1e3 - hash(T + q.length))).slice(0, 4), others = S.filter((z) => z !== s).map((z) => z.acts[z.acts.length - 1]), from = s.acts[n].to, sideOf = (p) => (p.zone === 'U' ? 0.4 : Math.sign(p.at[0]) * (Math.abs(p.at[0]) > 60 ? 1 : 0)); let best = null, low = 1e9;
    kinds.forEach((kind, i) => { for (const side of [1, -1]) { const p = (small ? TALL : LIST)[kind](side, R), way = Math.hypot(p.from ? p.from[0] - from[0] : p.at[0] - from[0], (p.from || p.at)[1] - from[1], (p.from || p.at)[2] - from[2]), begin = Math.max(T, s.acts[n].E + way / WAY + 1.2 - p.dur * 0.35, s.acts[n].gone + 0.35); if (!small && others.some((q) => q.gone > begin + 1 && clash(p, q))) continue; const x = begin - T + 3.2 * i + 5 * R() + (s.stood[kind] && Math.hypot(s.stood[kind][0] - p.at[0], s.stood[kind][1] - p.at[1]) < 60 ? 14 : 0) /* not where it stood the last time */ + (p.zone && s.acts[n].zone === p.zone ? 5 : 0) + others.reduce((m, q) => m + (q.gone > begin && sideOf(q) * sideOf(p) > 0 ? 9 : 0), 0) + (small && s.acts[n].at[1] > 100 === p.at[1] > 100 ? 5 : 0); if (x < low) { low = x; best = [kind, side, p]; } } });
    if (best) make(w, best[0], T, best[1], best[2]); else s.next = T + 2; // no room now
  }
  return { S, until(t) { while (S.some((s) => s.acts[s.acts.length - 1].T < t)) add(); } };
}

// The few. Each show is a list of legs; between two of them they wait beside the picture with their lamps out.
function visits(small) {
  let seed = small ? 3.7 : 8.1; const R = () => hash((seed += 2.414)), X = small ? 0.6 : 1, gaps = [9, 21, 6, 14, 26, 11, 17, 7, 23], lists = [[], [], []], wait = { lit: false, still: true, v: 22 }; let next = 21, was = -1, k = 0;
  const shows = [
    [ // five in a wedge, out of the distance, low; they bank together and pull up beside the visitor
      (s, r) => ({ T: 11, in: [-s * 150 * X, 15, -165], legs: [{ to: [-s * 46 * X, 6, -88], v: 19, near: 16 }, { to: [s * 8 * X, 5 + r, -44 - 8 * r], v: 19, near: 11 }, { to: [s * 36 * X, 9, -36], v: 19, near: 10, push: 20 }, { to: [s * 96, 46, -34], v: 19, near: 10, push: 20 }] }),
      (s, r) => ({ T: 11, in: [s * 72 * X, 5, -36], legs: [{ to: [s * 14 * X, 5, -46 - 10 * r], v: 17, near: 10 }, { to: [-s * 14 * X, 6, -76], v: 18, near: 12, push: 20 }, { to: [-s * 80 * X, 20, -130], v: 20, near: 16 }, { to: [-s * 170 * X, 50, -170], v: 20, near: 12 }] }),
    ],
    [ // a pair, one after the other
      (s, r) => ({ T: 9, in: [s * 64 * X, 7, -44], legs: [{ to: [s * 15 * X, 5, -38], v: 18, near: 9 }, { to: [s * 2, 7.5, -60], v: 17, near: 9, push: 22 }, { to: [-s * 13 * X, 5, -36 - 6 * r], v: 17, near: 9, push: 22 }, { to: [-s * 28 * X, 6.5, -62], v: 17, near: 9, push: 22 }, { to: [-s * 80, 12, -50], v: 19, near: 10 }] }),
      (s, r) => ({ T: 9, in: [-s * 92 * X, 12, -92], legs: [{ to: [-s * 16 * X, 8, -72], v: 18, near: 10 }, { to: [s * 7 * X, 5, -48], v: 17, near: 9, push: 22 }, { to: [s * 1, 4.6, -32 - 5 * r], v: 16, near: 8, push: 22 }, { to: [s * 20 * X, 5.5, -40], v: 17, near: 8, push: 22 }, { to: [s * 74, 14, -46], v: 19, near: 10 }] }),
    ],
    [ // one alone: comes close, brakes, looks, tilts and leaves
      (s, r) => ({ T: 11, in: [s * 48 * X, 6, -48], legs: [{ to: [s * 13 * X, 4.6, -22], v: 15, near: 7 }, { to: [s * (small ? 0.8 : 2.2 + r), 4.1, -4.4], v: 13, stay: 1.0, push: 12 }, { to: [s * (small ? 0.2 : 1.2 + r), 4.3, -4.6], v: 2, stay: 0.5 }, { to: [-s * 6, 3.8, -19], v: 14, near: 6, push: 20 }, { to: [-s * 54 * X, 9, -60], v: 19, near: 10 }, { to: [-s * 92 * X, 12, -72], v: 18, near: 9 }] }),
      (s, r) => ({ T: 10, in: [-s * 36 * X, 3.4, -24], legs: [{ to: [-s * 7 * X, 3.4, -13 - 2 * r], v: 12, stay: 0.4, push: 14 }, { to: [-s * 3.2 * X, 4.4, -7], v: 6, stay: 1.1 }, { to: [s * 9 * X, 4.6, -26], v: 15, near: 6, push: 20 }, { to: [s * 62 * X, 7, -42], v: 19, near: 9 }] }),
    ],
  ];
  const add = () => { let kind = k < 3 ? [2, 0, 1][k] : Math.floor(R() * 3); if (kind === was) kind = (kind + 1 + Math.floor(R() * 2)) % 3; was = kind; const s = shows[kind][R() < 0.55 ? 0 : 1](k === 0 ? -1 : R() < 0.5 ? 1 : -1, R()); lists[kind].push({ at: next, ...s }); next += s.T * 0.6 + gaps[k++ % gaps.length] * (0.8 + 0.4 * R()); };
  while (lists.some((l) => !l.length)) add();
  return lists.map((list) => {
    let n = 0, leg = -1, here = 0, since = 0; const g = { x: 0, y: 0, z: 0 }; return curve(list[0].in, (t, p, v) => {
      while (next < t + 90) add(); if (leg < 0 && n < list.length && t >= list[n].at) { leg = 0; here = 0; since = t; }
      if (leg >= 0) { const L = list[n].legs[leg], l = Math.hypot(L.to[0] - p[0], L.to[1] - p[1], L.to[2] - p[2]); if (L.stay != null ? here > 0 || (l < 1 && Math.hypot(v[0], v[1], v[2]) < 1.5) : l < L.near) here += DT; if (here > (L.stay ?? 0) || t - since > 14) { here = 0; since = t; if (++leg === list[n].legs.length) { leg = -1; n++; } } }
      const L = leg >= 0 ? list[n].legs[leg] : null, q = L ? L.to : list[Math.min(n, list.length - 1)].in; g.x = q[0]; g.y = q[1]; g.z = q[2]; g.v = L ? L.v : wait.v; g.push = L ? L.push : 12; g.still = L ? L.stay != null : true; g.lit = !!L; return g;
    });
  });
}

// The tail of the p, on the plane of the word: its lowest point, a point higher up on it, and the room the flock leaves round it.
function tailOf(rest, nw) {
  let low = 0; for (let i = 1; i < nw; i++) if (rest[i * 3 + 1] < rest[low * 3 + 1]) low = i; const x0 = rest[low * 3], y0 = rest[low * 3 + 1]; let x1 = x0, y1 = y0 + 24, best = 1e9; for (let i = 0; i < nw; i++) { const d = Math.abs(rest[i * 3 + 1] - y1) + 0.2 * Math.abs(rest[i * 3] - x0); if (d < best && Math.abs(rest[i * 3] - x0) < 24) { best = d; x1 = rest[i * 3]; } } return [x0, y0, x1, y1, nw < 2000 ? 6 : 8];
}
// How near a point of the word's plane is to a letter, 0 to 1: a coarse grid.
function lettersOf(rest, nw) {
  const W = 96, H = 48, CELL = 3.5, X0 = -168, Y0 = 0, D = new Float32Array(W * H); for (let i = 0; i < nw; i++) { const x = (rest[i * 3] - X0) / CELL, y = (rest[i * 3 + 1] - Y0) / CELL; for (let b = Math.floor(y - 2); b <= y + 3; b++) for (let a = Math.floor(x - 2); a <= x + 3; a++) { if (a < 0 || b < 0 || a >= W || b >= H) continue; const d = Math.hypot(a - x, b - y) * CELL; D[b * W + a] = Math.max(D[b * W + a], 1 - smooth((d - 2.5) / 5)); } }
  return (x, y) => { x = (x - X0) / CELL; y = (y - Y0) / CELL; if (x < 0 || y < 0 || x >= W - 1 || y >= H - 1) return 0; const a = x | 0, b = y | 0, f = x - a, g = y - b, i = b * W + a; return (D[i] * (1 - f) + D[i + 1] * f) * (1 - g) + (D[i + W] * (1 - f) + D[i + W + 1] * f) * g; };
}

// One troupe: m machines, its acts, and the flock it is in between.
function troupe(m, w, prog, small, tail) {
  const { sin, cos } = Math, acts = prog.S[w].acts, S = 3.55, RB = S * Math.cbrt((m * 3) / (4 * Math.PI)), Q = new Float32Array(m * 3), PA = new Float32Array(m * 3), PB = new Float32Array(m * 3), G = { x: 0, y: 0, z: 0, v: 0, push: 14 };
  { let k = 0; for (let i = 1; k < m; i++) { const x = ((i * 0.8191725134) % 1) * 2 - 1, y = ((i * 0.6710436067) % 1) * 2 - 1, z = ((i * 0.5497004779) % 1) * 2 - 1; if (x * x + y * y + z * z < 1) { Q[k * 3] = x * RB; Q[k * 3 + 1] = y * RB; Q[k * 3 + 2] = z * RB; k++; } } // places in a ball, evenly spread, then pushed apart
    const P = new Float32Array(m * 3), far = S * 1.15; for (let r = 0; r < 4; r++) { P.fill(0); for (let i = 0; i < m; i++) for (let j = i + 1; j < m; j++) { const x = Q[i * 3] - Q[j * 3]; if (x > far || x < -far) continue; const y = Q[i * 3 + 1] - Q[j * 3 + 1], z = Q[i * 3 + 2] - Q[j * 3 + 2], d2 = x * x + y * y + z * z; if (d2 > far * far || d2 < 1e-9) continue; const d = Math.sqrt(d2), w = ((far - d) / d) * 0.22; P[i * 3] += x * w; P[i * 3 + 1] += y * w; P[i * 3 + 2] += z * w; P[j * 3] -= x * w; P[j * 3 + 1] -= y * w; P[j * 3 + 2] -= z * w; } for (let i = 0; i < m * 3; i++) Q[i] += P[i]; }
    for (let i = 0; i < m; i++) { const r = Math.hypot(Q[i * 3], Q[i * 3 + 1], Q[i * 3 + 2]) / RB, f = 0.9 + 0.3 * r * r * r * (0.3 + 1.3 * hash(i)); for (let c = 0; c < 3; c++) Q[i * 3 + c] *= f; } } // looser at the edge
  // the leader: at the place of the next picture when it begins, by a detour if there is time
  let now = 0; const lead = curve(acts[0].at, (t, me) => {
    while (now < acts.length - 1 && t > acts[now].E - 0.5) now++; prog.until(t + 40); const a = acts[now], b = acts[Math.max(0, now - 1)]; let q = a.from;
    if (t > a.T + a.dur * 0.8) { q = a.to; G.v = 21; } else { const left = a.T + a.dur * 0.35 - t, h = a.T * 1.37, slack = left - Math.hypot(q[0] - b.to[0], q[1] - b.to[1], q[2] - b.to[2]) / 22; if (now && slack > 2.2 && t < b.E + (a.T - b.E) * 0.55) { G.x = (b.to[0] + q[0]) / 2 + (hash(h) - 0.5) * (small ? 90 : 190); G.y = 34 + 44 * hash(h + 1); G.z = -345 - 50 * hash(h + 2); G.v = 17 * (0.35 + 0.65 * smooth((t - b.E - 0.5) / 4)); return G; } const l = Math.hypot(q[0] - me[0], q[1] - me[1], q[2] - me[2]); G.v = Math.max(3, Math.min(21, (1.35 * l) / Math.max(1, left))); }
    if (now) G.v *= 0.35 + 0.65 * smooth((t - b.E - 0.5) / 4); /* it waits for those who come out of the picture */ G.x = q[0]; G.y = q[1]; G.z = q[2]; return G;
  }), at0 = lead.at;
  const A = new Float64Array(6), B = new Float64Array(6), V = new Float64Array(6), [tx0, ty0, tx1, ty1, gap] = tail, tall = ty1 - ty0, lean = (tx1 - tx0) / tall, own = Float32Array.from({ length: m }, (_, i) => hash(i + 0.5));
  // --- the flock at a moment. The long axis swings slowly; the body turns inside its shape, so nobody keeps a place at the edge
  let T = 0, cy = 1, sy = 0, cp = 1, sq = 0, c1 = 1, s1 = 0, c2 = 1, s2 = 0, ea = 1, eb = 1, ec = 1, lag = 0, beat = 0, beat2 = 0, a1 = 0, a2 = 0, a3 = 0, a4 = 0; const ph = w * 2.1;
  function flock(t) {
    T = t; let vx = 0, vy = 0, vz = 0; for (let k = 0; k < 4; k++) { at0(t - 1.2 + k * 0.5, V); vx += V[3]; vy += V[4]; vz += V[5]; } at0(t + 0.25, V); at0(t - 0.25, B); const hard = clamp((Math.hypot(V[3] - B[3], V[4] - B[4], V[5] - B[5]) * 2 - 3) / 9); at0(t, A);
    const yaw = 0.62 * sin(t * 0.11 + 0.6 + ph) + 0.35 * sin(t * 0.19 + 2), pitch = 0.22 * sin(t * 0.14 + 1 + ph) + 0.16 * sin(t * 0.23 + 4); cy = cos(yaw); sy = sin(yaw); cp = cos(pitch); sq = sin(pitch); const r1 = t * 0.13 + 0.9 * sin(t * 0.09), r2 = t * 0.16 + 0.7 * sin(t * 0.12 + 1); c1 = cos(r1); s1 = sin(r1); c2 = cos(r2); s2 = sin(r2);
    const la = 0.62 + 0.2 * sin(t * 0.29 + 0.8 + ph) + 0.12 * sin(t * 0.61), lb = -0.33 + 0.2 * sin(t * 0.35 + 2.4) + 0.12 * sin(t * 0.55 + 1 + ph); ea = Math.exp(la); eb = Math.exp(lb); ec = Math.exp(-la - lb); lag = (0.014 * (vx * cy * cp + vy * sq + vz * sy * cp)) / 4 / 14; beat = 0.35 + 0.65 * hard; beat2 = 0.5 + 0.5 * sin(t * 0.5 + 1); a1 = t * 0.66 + ph; a2 = t * 0.52 + 1.3; a3 = t * 0.8 + 2.1; a4 = t * 1.2;
  }
  function member(i) {
    const q = i * 3; let x = Q[q], y = Q[q + 1], z = Q[q + 2], u = x * c1 - z * s1; z = x * s1 + z * c1; x = u; u = x * c2 - y * s2; y = (x * s2 + y * c2) * eb; x = u * ea; z *= ec;
    x += 2.4 * sin(x * 0.16 - a4); y += 6.5 * sin(x * 0.058 - a1) + 2.6 * sin(x * 0.125 + z * 0.06 + a3); z += 8 * sin(x * 0.05 + a2); x += 6 * sin(y * 0.08 + z * 0.05 + a2 * 1.2); const s = x; at0(T + s * lag * 1.8, B); // those in front are where the leader will be, those behind where he was
    let X = B[0] + x * cy * cp - y * sq * cy - z * sy, Y = B[1] + x * sq + y * cp, Z = B[2] + x * sy * cp - y * sq * sy + z * cy; { const d = Y - 7; Y = 7 + (d + Math.sqrt(d * d + 90)) / 2; } // clear of the water
    { const k = (EYE[2] + 300) / (EYE[2] - Z), px = X * k, py = EYE[1] + (Y - EYE[1]) * k, h = clamp((py - ty0) / tall), dx = px - tx0 - lean * h * tall, dy = py - ty0 - h * tall, r2 = dx * dx + dy * dy, near = gap * gap; if (r2 < near * 9) { const f = Math.sqrt(1 + (near * (1 - r2 / (near * 9)) ** 2) / (r2 + 12)) - 1; X += (dx * f) / k; Y += (dy * f) / k; } } // it parts round the tail of the p
    const c = sin(s * 0.15 + y * 0.05 - T * 4.4), depth = clamp((Z + 420) / 160), dark = c > 0 ? c * c : 0, crest = c < 0 ? c * c * c * c : 0, warm = clamp(0.12 + 0.45 * depth + 0.65 * crest * beat - 0.35 * dark * beat); // waves of light, strongest where it turns hard
    o.x = X; o.y = Y; o.z = Z; o.g = (0.40 + 0.2 * depth) * (1 - 0.74 * dark * beat) * (1 + 1.1 * crest * beat) * (1 + 0.3 * beat2 * sin(z * 0.17 - y * 0.13 + T * 3)) * (0.8 + 0.4 * own[i]); o.r = 0.40 + 0.6 * warm; o.v = 0.56 + 0.12 * warm; o.b = 1 - 0.58 * warm;
  }
  // --- who flies what. flockOf[k]: each machine's place in the flock before act k; slotOf[k]: its slot in the picture. Paired anew each time, so that ways are short and seldom cross.
  const flockOf = [Uint16Array.from({ length: m }, (_, i) => i)], slotOf = [], pics = []; const pic = (k) => { if (pics[k]) return pics[k]; pics[k - 3] = null; return (pics[k] = MAKE[acts[k].kind]({ m, ...acts[k] })); };
  function cast(k) { if (slotOf[k]) return; follow(k); const a = acts[k], p = pic(k), F = flockOf[k]; lead.grow(a.T + 12); flock(a.T + a.dur * 0.35); for (let i = 0; i < m; i++) { member(F[i]); PA[i * 3] = o.x; PA[i * 3 + 1] = o.y; PA[i * 3 + 2] = o.z; } p.frame(a.dur * 0.8); for (let s = 0; s < m; s++) { p.put(s); PB[s * 3] = o.x; PB[s * 3 + 1] = o.y; PB[s * 3 + 2] = o.z; } const by = pair(PA, PB, m), q = new Uint16Array(m); for (let s = 0; s < m; s++) q[by[s]] = s; slotOf[k] = q; }
  function follow(k) { if (flockOf[k]) return; cast(k - 1); const a = acts[k - 1], p = pic(k - 1), q = slotOf[k - 1]; p.frame(a.E - a.T + a.Out * 0.3); for (let i = 0; i < m; i++) { p.put(q[i]); PA[i * 3] = o.x; PA[i * 3 + 1] = o.y; PA[i * 3 + 2] = o.z; } lead.grow(a.gone + 6); flock(a.E + a.Out * 0.6); for (let s = 0; s < m; s++) { member(s); PB[s * 3] = o.x; PB[s * 3 + 1] = o.y; PB[s * 3 + 2] = o.z; } const by = pair(PA, PB, m), F = new Uint16Array(m); for (let s = 0; s < m; s++) F[by[s]] = s; flockOf[k] = F; }
  let k = 0;
  return { acts, lead, pose(t, P, L, tint, first) {
    prog.until(t + 40); while (k > 0 && t < acts[k].T - 0.3) k--; while (k < acts.length - 1 && t >= acts[k + 1].T - 0.3) k++;
    const a = acts[k], s = t - a.T, leaving = s > a.In + a.live; cast(k); if (s > a.In + a.live - 1) follow(k + 1); const slot = slotOf[k], F = flockOf[k], F2 = flockOf[k + 1], p = pic(k), lum = LUM[a.kind], live = t < a.gone, wait = a.In - a.dur, back = a.dur; lead.grow(t + 4); flock(t); if (live) p.frame(s);
    for (let i = 0, j = first * 3; i < m; i++, j += 3) {
      const n = slot[i], eo = leaving ? ease((s - a.In - a.live - p.last[n] * (a.Out - back)) / back, 0.38) : 0, e = live ? ease((s - p.first[n] * wait) / a.dur, 0.38) * (1 - eo) : 0; let x = 0, y = 0, z = 0, g = 0, r = 0, v = 0, b = 0;
      if (e < 1) { member((leaving ? F2 : F)[i]); x = o.x; y = o.y; z = o.z; g = o.g; r = o.r; v = o.v; b = o.b; }
      if (e > 0) { p.put(n); o.g *= lum; if (o.y < 9) { const d = o.y - 3; o.y = 3 + (d + Math.sqrt(d * d + 5)) / 2; } /* nobody dips into the water */ if (e === 1) { x = o.x; y = o.y; z = o.z; g = o.g; r = o.r; v = o.v; b = o.b; } else { x += (o.x - x) * e; y += (o.y - y) * e; z += (o.z - z) * e; const c = smooth(e * 1.2 - 0.1), q = 1 - e, u = e * e; g = Math.max(0.16, g * q * q * q) * (1 - u) + o.g * u * u; r += (o.r - r) * c; v += (o.v - v) * c; b += (o.b - b) * c; } }
      P[j] = x; P[j + 1] = y; P[j + 2] = z; L[first + i] = g; tint[j] = r; tint[j + 1] = v; tint[j + 2] = b;
    }
  } };
}

// m machines beside the nw of the word; rest: where the word's lamps stand
export function createFlock(m, rest, nw) {
  const small = m < 1000, many = m - FEW, prog = programme(small), tail = tailOf(rest, nw), near = lettersOf(rest, nw), sizes = small ? [many] : [Math.round(many * 0.64), many - Math.round(many * 0.64)]; prog.until(40); const teams = sizes.map((n, w) => troupe(n, w, prog, small, tail)), paths = visits(small), A = new Float64Array(6), V = new Float64Array(6);
  // who flies which visit: [path, seconds behind the leader, metres to his right, metres above]
  const CREW = [[0, 0, 0, 0], [0, 0.16, 2.6, 0.3], [0, 0.16, -2.6, 0.3], [0, 0.32, 5.2, 0.6], [0, 0.32, -5.2, 0.6], [1, 0, 0, 0], [1, 0.36, 0.5, 0.5], [2, 0, 0, 0]], HUE = [[1, 0.74, 0.42], [1, 0.8, 0.52], [1, 0.8, 0.52], [1, 0.8, 0.52], [1, 0.8, 0.52], [1, 0.42, 0.40], [0.55, 0.78, 1], [1, 0.9, 0.74]];
  function few(t, P, G, tint, first) {
    for (let i = 0; i < FEW; i++) {
      const [who, late, right, up] = CREW[i], at = paths[who].at(t - late, A), j = (first + i) * 3; let rx = 0, rz = 0; if (right) { for (let k = 0; k < 3; k++) { paths[who].at(t - late - 0.2 + k * 0.2, V); rx -= V[5]; rz += V[3]; } const l = 1 / (Math.hypot(rx, rz) + 5); rx *= l; rz *= l; }
      P[j] = at[0] + rx * right; P[j + 1] = Math.max(2.6, at[1] + up); P[j + 2] = at[2] + rz * right; G[first + i] = 0.72 * paths[who].lamp(t - late); for (let c = 0; c < 3; c++) tint[j + c] = HUE[i][c];
    }
  }
  return { teams, paths, prog, pose(t, P, G, tint, first) {
    let f = first; teams.forEach((q, w) => { q.pose(t, P, G, tint, f); f += sizes[w]; });
    for (let i = first, j = first * 3; i < f; i++, j += 3) { const z = P[j + 2], k = (EYE[2] + 300) / (EYE[2] - z), n = near(P[j] * k, EYE[1] + (P[j + 1] - EYE[1]) * k); if (n > 0) G[i] *= z > -303 ? 1 - n : z < -396 ? 1 - 0.3 * n : 1 - 0.55 * n; } // nobody shines across a letter, and behind one they burn lower
    few(t, P, G, tint, f);
  } };
}

// The opening, before anyone scrolls: one amber lamp climbs out of the dark, a flower of light opens round it, the flower gathers into a crescent
// moon with the amber lamp as its evening star, and the moon runs out into a ribbon that writes the name. Nothing here but functions of age,
// so the page (engine.js) and the worker (sim.js) draw the same picture at the same age. Nothing is allocated per frame.
import { ease } from './parts/match.js';
const clamp = (x) => (x < 0 ? 0 : x > 1 ? 1 : x), smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); }, smoother = (x) => { x = clamp(x); return x * x * x * (x * (6 * x - 15) + 10); };
const TAU = Math.PI * 2, RAD = Math.PI / 180, GOLDEN = Math.PI * (3 - Math.sqrt(5)), hash = (i) => { const s = Math.sin(i * 12.9898 + 4.1) * 43758.5453; return s - Math.floor(s); };

// Age is flight seconds since first light; the opening runs at rate times life. read: the name can be read from here on.
const RATE = 4, sec = (s) => s * RATE;
// Seconds on the visitor's clock. [begin, length]
const BEAT = { spark: 2.5, open: [2.5, 1.9], ember: 3.95, gather: [4, 2.7], run: [6.8, 3.1], write: [8.5, 2.1], join: [4.7, 3.6], end: 11.1 };
export const COME = { rate: RATE, end: sec(BEAT.end), read: sec(BEAT.end - 0.3) };

const EYE = [0, 3.7, 4.5]; // where the visitor stands. The amber lamp's way is laid out as seen from here: a direction in the picture and a distance
const BURST = [0, 71, -212], MOON = { at: [-17, 76, -250], R: 53, inner: 0.88, off: 0.33, open: 40 * RAD }, RIBBON = { up: 5, z: -300, half: 8, deep: 2.4, wave: 20 * RAD };
const GOLD = [1, 0.60, 0.19], ROSE = [1, 0.20, 0.30], VIOLET = [0.50, 0.24, 1], PALE = [1, 0.72, 0.36], BLUE = [0.20, 0.50, 1];
const mix3 = (a, b, k, o, j) => { for (let c = 0; c < 3; c++) o[j + c] = a[c] + (b[c] - a[c]) * k; };

// --- the amber lamp
// [second, right, up] of its direction, as slopes; seat: where it ends, the dot of the i
const WAY = [[0, -0.17, -0.055], [1, -0.13, 0.02], [2.6, 0, 0.31], [3.7, 0.004, 0.32], [6.1, 0.085, 0.395], [7.3, 0.088, 0.392], [10.4, 0, 0]];
export function starPath(seat) {
  const far = EYE[2] - seat[2], K = WAY.map((k) => [sec(k[0]), k[1], k[2]]), last = K[K.length - 1]; last[1] = seat[0] / far; last[2] = (seat[1] - EYE[1]) / far;
  const M = K.map((k, i) => [0, 1, 2].map((c) => { if (!c || !i || i === K.length - 1) return 0; const a = K[i - 1], b = K[i + 1], h0 = k[0] - a[0], h1 = b[0] - k[0], s0 = (k[c] - a[c]) / h0, s1 = (b[c] - k[c]) / h1; return s0 * s1 <= 0 ? 0 : (3 * (h0 + h1)) / ((2 * h1 + h0) / s0 + (h1 + 2 * h0) / s1); }));
  return (age, P, o) => {
    let i = 0; while (i < K.length - 2 && age > K[i + 1][0]) i++; const a = K[i], b = K[i + 1], h = b[0] - a[0], x = clamp((age - a[0]) / h), x2 = x * x, x3 = x2 * x, d = 6.2 + 0.8 * smooth(age / sec(1.6)) + (far - 7) * ease((age - sec(0.85)) / sec(9.5), 0.14), at = (c) => (2 * x3 - 3 * x2 + 1) * a[c] + (x3 - 2 * x2 + x) * h * M[i][c] + (3 * x2 - 2 * x3) * b[c] + (x3 - x2) * h * M[i + 1][c];
    P[o] = at(1) * d; P[o + 1] = EYE[1] + at(2) * d; P[o + 2] = EYE[2] - d;
  };
}
// How bright it burns: it comes on, flares when the flower opens, shines as the evening star, and is the dot of the i.
export const starLamp = (age) => { const s = age / RATE; return smooth((s - 0.04) / 0.3) * (1 + 1.3 * (1 - smooth((s - 0.8) / 0.9)) + 0.9 * smooth((s - BEAT.spark + 0.35) / 0.35) * (1 - smooth((s - BEAT.spark - 0.3) / 1.5)) + 1.5 * smooth((s - 5) / 1.3) * (1 - smooth((s - 7.4) / 2.2))); };

// The camera looks up with it and comes back down to the word: [up, as a slope; lens, degrees]
export function view(age, tall, o) { const s = age / RATE, k = s >= BEAT.end ? 0 : smoother((s - 0.7) / 2.3) * (1 - smoother((s - 7.1) / 3.6)); o[0] = (tall ? 0.03 : 0.085) * k; o[1] = (tall ? 0 : 1.5) * k; return o; }

// Pairs two sets of points so that ways are short and seldom cross: both are halved along their longest side, again and again.
export function pair(A, B, n) {
  const a = new Uint16Array(n), b = new Uint16Array(n), key = new Float64Array(n), map = new Uint16Array(n); for (let i = 0; i < n; i++) a[i] = b[i] = i;
  const order = (I, X, lo, hi, c) => { for (let i = lo; i < hi; i++) key[i] = Math.round((X[I[i] * 3 + c] + 1000) * 256) * 8192 + I[i]; key.subarray(lo, hi).sort(); for (let i = lo; i < hi; i++) I[i] = key[i] % 8192; };
  (function cut(lo, hi) {
    if (hi - lo < 2) return; let c = 0, most = -1; for (let q = 0; q < 3; q++) { let l = 1e9, h = -1e9; for (let i = lo; i < hi; i++) { const u = A[a[i] * 3 + q], v = B[b[i] * 3 + q]; l = Math.min(l, u, v); h = Math.max(h, u, v); } if (h - l > most) { most = h - l; c = q; } }
    order(a, A, lo, hi, c); order(b, B, lo, hi, c); const m = (lo + hi) >> 1; cut(lo, m); cut(m, hi);
  })(0, n);
  for (let i = 0; i < n; i++) map[b[i]] = a[i]; return map; // for each point of B its point of A
}

// n machines, the first nw of them write the word (rest), the others fly round it (flock.js); loose() says where they are when the embers join them. hero: the slot of the amber lamp
// Until shortly before the flower opens only the amber lamp is lit, so the page starts with that alone; the worker makes the rest beforehand (make).
export function createOpening(o) {
  const { n, nw, rest, tint, hero } = o, last = tint.slice(), star = starPath([rest[hero * 3], rest[hero * 3 + 1], rest[hero * 3 + 2]]); let full = null, touched = false;
  const make = () => (full ||= build(o, last, star));
  return { star, make, pose(age, P, G) {
    if (age >= COME.end) { if (touched) { for (let j = 0; j < nw * 3; j++) tint[j] = last[j]; touched = false; } return; } if (full || age > sec(BEAT.spark - 0.3)) { touched = true; make()(age, P, G); return; }
    for (let i = 0, j = 0; i < n; i++, j += 3) { P[j] = BURST[0]; P[j + 1] = BURST[1]; P[j + 2] = BURST[2]; G[i] = 0; } star(age, P, hero * 3);
  } };
}
function build({ n, nw, rest, tint, hero, loose }, last, star) {
  const small = n < 3000, mAt = MOON.at[0] * (small ? 0.7 : 1);
  // --- the moon's outline and the ribbon it runs out into are one tube round a line: N pieces, each with a direction, a length, a half width and a half depth
  const N = 120, thM = new Float64Array(N + 1), thR = new Float64Array(N + 1), slM = new Float64Array(N + 1), slR = new Float64Array(N + 1), wM = new Float64Array(N + 1), wR = new Float64Array(N + 1), th = new Float64Array(N + 1), X = new Float64Array(N + 1), Y = new Float64Array(N + 1), W = new Float64Array(N + 1), D = new Float64Array(N + 1), Q = new Float64Array(N + 1);
  const { R, inner, off, open } = MOON, rIn = (f) => -off * Math.cos(f) + Math.sqrt(Math.max(0, inner * inner - off * off * Math.sin(f) ** 2)), tip = Math.acos((inner * inner - 1 - off * off) / (2 * off)), mid = open + Math.PI;
  let mX = 0, mY = 0; {
    const F = 2000, sum = new Float64Array(F + 1), at = (f) => { const r = (R * (1 + rIn(f))) / 2; return [r * Math.cos(mid + f), r * Math.sin(mid + f)]; }, half = (f) => Math.max(0, (R * (1 - rIn(f))) / 2); let p = at(-tip);
    for (let i = 1; i <= F; i++) { const f = -tip + (2 * tip * i) / F, q = at(f); sum[i] = sum[i - 1] + Math.hypot(q[0] - p[0], q[1] - p[1]) * (half(f) + 0.25); p = q; }
    let i = 0; p = at(-tip); const px = [], py = []; for (let k = 0; k <= N; k++) { while (i < F && sum[i] < (sum[F] * k) / N) i++; const f = -tip + (2 * tip * i) / F, q = at(f); wM[k] = half(f); px.push(q[0]); py.push(q[1]); mX += q[0] / (N + 1); mY += q[1] / (N + 1); }
    for (let k = 0; k < N; k++) { slM[k] = Math.hypot(px[k + 1] - px[k], py[k + 1] - py[k]); let t = Math.atan2(py[k + 1] - py[k], px[k + 1] - px[k]); if (k && t < thM[k - 1] - 3) t += TAU; else if (!k && t > 0) t -= TAU; thM[k] = t; } thM[N] = thM[N - 1];
  }
  let level = RIBBON.up; for (let i = 0; i < nw; i++) level += rest[i * 3 + 1] / nw; // the ribbon hangs a little above the middle of the letters
  // each machine of the word has a place along the tube (u, from the left letter to the right one) and round it (psi)
  const U = new Float32Array(nw), C = new Float32Array(nw), S = new Float32Array(nw), Z = new Float32Array(nw), rank = Array.from({ length: nw }, (_, i) => i).sort((a, b) => rest[a * 3] - rest[b * 3]);
  { const soft = Math.round(nw * 0.06), sx = new Float64Array(nw + 1); for (let i = 0; i < nw; i++) sx[i + 1] = sx[i] + rest[rank[i] * 3]; const xAt = (i) => { const w = Math.min(soft, i, nw - 1 - i), a = i - w, b = i + w + 1; return (sx[b] - sx[a]) / (b - a); }; // the ribbon is spread along the picture as the letters are, only smoother
    for (let k = 0; k <= N; k++) { const u = k / N, e = Math.min(1, Math.sin(Math.PI * u) * 3.2); thR[k] = RIBBON.wave * Math.sin(TAU * 1.35 * u + 2.5); wR[k] = 3 + (RIBBON.half - 3) * smooth(e); if (k < N) slR[k] = (xAt(Math.round(((k + 1) / N) * (nw - 1))) - xAt(Math.round(u * (nw - 1)))) / Math.cos(thR[k]); }
    const CH = 26; for (let a = 0; a < nw; a += CH) { const m = Math.min(CH, nw - a), who = rank.slice(a, a + m).sort((p, q) => rest[p * 3 + 1] - rest[q * 3 + 1]), at = Array.from({ length: m }, (_, k) => a + k).sort((p, q) => Math.cos(p * GOLDEN) - Math.cos(q * GOLDEN)); who.forEach((s, k) => { const r = at[k]; U[s] = ((r + 0.5) / nw) * N; C[s] = Math.cos(r * GOLDEN); S[s] = Math.sin(r * GOLDEN); Z[s] = 1 - (2 * Math.acos(C[s])) / Math.PI; }); } }
  // the tube at an age: q is how far each piece has run out from moon to ribbon
  let run = 0, turn = 0, twist = 0, cY = 1, sY = 0, cx = 0, cy = 0, cz = 0;
  function tube(age) {
    const [a, len] = BEAT.run, s = age / RATE; run = ease((s - a) / len, 0.4); turn = (-0.62 + 1.0 * smooth((s - 4.4) / 4.6)) * (1 - smoother((s - a - 0.2) / (len * 0.8))); cY = Math.cos(turn); sY = Math.sin(turn); twist = s;
    let x = 0, y = 0, ax = 0, ay = 0; for (let k = 0; k <= N; k++) { const u = k / N, q = (Q[k] = ease((s - a) / len, 0.4)); th[k] = thM[k] + (thR[k] + 0.09 * Math.sin(TAU * u * 1.1 - s * 1.7) - thM[k]) * q; X[k] = x; Y[k] = y; ax += x; ay += y; W[k] = wM[k] + (wR[k] - wM[k]) * q; D[k] = wM[k] * 0.95 + (RIBBON.deep * Math.min(1, wR[k] / 4) - wM[k] * 0.95) * q; const l = slM[k] + (slR[k] - slM[k]) * q; x += Math.cos(th[k]) * l; y += Math.sin(th[k]) * l; }
    ax /= N + 1; ay /= N + 1; for (let k = 0; k <= N; k++) { X[k] -= ax; Y[k] -= ay; } cx = (mAt + mX) * (1 - run); cy = MOON.at[1] + mY + (level - MOON.at[1] - mY) * run - 9 * Math.sin(Math.PI * run); cz = MOON.at[2] + (RIBBON.z - MOON.at[2]) * run;
  }
  const spot = { x: 0, y: 0, z: 0, nx: 0, ny: 0, nz: 0, q: 0 };
  function on(i) { // machine i on the tube, and which way its side faces
    const f = U[i], k = Math.min(N - 1, f | 0), t = f - k, a = th[k] + (th[k + 1] - th[k]) * t, w = W[k] + (W[k + 1] - W[k]) * t, d = D[k] + (D[k + 1] - D[k]) * t, q = Q[k] + (Q[k + 1] - Q[k]) * t, r = q * 1.05 * Math.sin((TAU * f * 1.5) / N - twist * 0.9), cr = Math.cos(r), sr = Math.sin(r);
    // c0: on the flat ribbon as evenly spread as on the round moon
    const c0 = C[i] + (Z[i] - C[i]) * 0.85 * q, s0 = Math.sqrt(1 - c0 * c0) * (S[i] < 0 ? -1 : 1), u0 = c0 * w, v0 = s0 * d, l = 1 / Math.sqrt((c0 / (w + 0.2)) ** 2 + (s0 / (d + 0.2)) ** 2), p = (c0 / (w + 0.2)) * l, m = (s0 / (d + 0.2)) * l, u = u0 * cr - v0 * sr, v = u0 * sr + v0 * cr, nu = p * cr - m * sr, nv = p * sr + m * cr, nx = -Math.sin(a), ny = Math.cos(a), lx = X[k] + (X[k + 1] - X[k]) * t + nx * u, hx = nu * nx;
    spot.x = cx + lx * cY + v * sY; spot.y = cy + Y[k] + (Y[k + 1] - Y[k]) * t + ny * u; spot.z = cz - lx * sY + v * cY; spot.nx = hx * cY + nv * sY; spot.ny = nu * ny; spot.nz = -hx * sY + nv * cY; spot.q = q;
  }
  // --- the flower: petals round the line of sight, in tiers, each a leaf of lamps. [angle from the line of sight, petals, length]
  const TIERS = small ? [[88, 11, 1], [58, 8, 0.86], [118, 6, 0.95], [30, 4, 0.66]] : [[88, 15, 1], [60, 12, 0.88], [120, 9, 0.96], [33, 7, 0.68]], petals = TIERS.reduce((s, t) => s + t[1], 0), size = 47, B = new Float32Array(n * 3), E = new Float32Array(n * 3), F = new Float32Array(n), H = new Float32Array(n), K = new Float32Array(n); // K: how much later its petal opens. E: the way out from the middle, B: how far beside the petal's own line, F: 0 at its foot, 1 at its tip
  { let i = 0, p = 0; TIERS.forEach(([deg, m, long], tier) => { for (let k = 0; k < m; k++, p++) {
    const to = Math.floor((n * (p + 1)) / petals), c = to - i, b = (TAU * (k + 0.5 * (tier & 1) + 0.3 * tier)) / m, a = (deg + 5 * (hash(p) - 0.5)) * RAD, dx = Math.sin(a) * Math.cos(b), dy = Math.sin(a) * Math.sin(b), dz = Math.cos(a), sx = -Math.sin(b), sy = Math.cos(b), tx = -Math.cos(a) * Math.cos(b), ty = -Math.cos(a) * Math.sin(b), tz = Math.sin(a);
    const foot = 0.22, wide = (s) => 4.6 * long * Math.pow(Math.sin(Math.PI * Math.pow(s, 1.25)), 0.8), sum = [0]; for (let q = 1; q <= 200; q++) sum[q] = sum[q - 1] + wide(foot + ((1 - foot) * (q - 0.5)) / 200) + 0.35;
    for (let j = 0, q = 0; j < c; j++, i++) { while (sum[q + 1] < (sum[200] * (j + 0.5)) / c) q++; const s = foot + ((1 - foot) * (q + 0.5)) / 200, w = wide(s) + 0.3, g = j * GOLDEN, l = size * long * s, u = Math.cos(g) * w, v = Math.sin(g) * w * 0.55; E[i * 3] = dx * l; E[i * 3 + 1] = dy * l; E[i * 3 + 2] = dz * l; B[i * 3] = sx * u + tx * v; B[i * 3 + 1] = sy * u + ty * v; B[i * 3 + 2] = tz * v; F[i] = s; H[i] = tier; K[i] = 0.2 * hash(p + 40) + (tier === 3 ? 0 : 0.04); }
  } }); }
  // Tips fall as embers and are gathered up by the flock; the rest gathers into the moon. who[slot] is the machine's place in the flower.
  const way = (x, y) => { const a = Math.atan2(y, x) - open; return a < 0 ? a + TAU : a; }; // the angle from where the moon is open
  const who = new Uint16Array(n); {
    const by = Array.from({ length: n }, (_, i) => i).sort((a, b) => F[a] - (H[a] === 3 ? 0.5 : 0) - F[b] + (H[b] === 3 ? 0.5 : 0) || a - b), A = new Float32Array(n * 3), T = new Float32Array(n * 3); tube(sec(5.6)); // The flower tears open where the moon is open, and both ends close round into the horns: by the angle round the middle, then from the inside out, then from back to front.
    const a = by.slice(0, nw).sort((p, q) => way(E[p * 3], E[p * 3 + 1]) - way(E[q * 3], E[q * 3 + 1])), b = rank.slice().sort((p, q) => U[p] - U[q]), r = (p) => Math.hypot(E[p * 3], E[p * 3 + 1]); for (let i = 0; i < nw; i += 64) { const f = a.slice(i, i + 64).sort((p, q) => r(p) - r(q)), g = b.slice(i, i + 64).sort((p, q) => C[q] - C[p]); for (let k = 0; k < f.length; k += 8) { const x = f.slice(k, k + 8).sort((p, q) => E[p * 3 + 2] - E[q * 3 + 2]), y = g.slice(k, k + 8).sort((p, q) => S[p] - S[q]); x.forEach((v, j) => { who[y[j]] = v; }); } }
    const m = n - nw; for (let i = 0; i < m; i++) { const b = by[nw + i] * 3; for (let c = 0; c < 3; c++) A[i * 3 + c] = (E[b + c] + BURST[c]) * (c === 1 ? 0.5 : 1); } T.set(loose().subarray(nw * 3)); const m2 = pair(A, T, m); for (let i = 0; i < m; i++) who[nw + i] = by[nw + m2[i]];
  }
  const col = new Float64Array(3);
  // P, G: the word and the flock as they fly at this moment; the opening puts its own picture over them until each machine is there
  return function pose(age, P, G) {
    const s = age / RATE, [o0, oL] = BEAT.open, bloom = clamp((s - o0) / oL), out = 0.78 + 0.22 * (1 - (1 - bloom) ** 3), front = 1.4 * (1 - Math.pow(1 - clamp((s - o0) / 1.5), 1.7)), hang = Math.max(0, s - o0 - 0.5), [g0, gL] = BEAT.gather, [w0, wL] = BEAT.write, [r0, rL] = BEAT.join; if (s > g0 - 0.1) tube(age);
    for (let i = 0, j = 0; i < n; i++, j += 3) {
      if (i === hero) { star(age, P, j); tint[j] = last[j]; tint[j + 1] = last[j + 1]; tint[j + 2] = last[j + 2]; G[i] = 1; continue; }
      const b = who[i], h = hash(i), f = F[b], word = i < nw; let x = 0, y = 0, z = 0, g = 0, e = 1;
      if (word) { e = ease((s - g0 - 0.25 * h) / (gL - 0.25), 0.42); } else e = ease((s - r0 - (rL - 2.6) * h) / 2.6, 0.36); const fr = tint[j], fg = tint[j + 1], fb = tint[j + 2], fl = G[i]; // the flock's own light, written just before
      if (e < 1) { // the flower
        const q = b * 3, fall = 9 * f * f * smooth(hang / 2.2) + 2.2 * hang * f; x = BURST[0] + E[q] * out + B[q]; y = BURST[1] + E[q + 1] * out + B[q + 1] - fall; z = BURST[2] + E[q + 2] * out + B[q + 2] - 9 * smooth((s - o0) / 3);
        const d = (front - f - K[b] * smooth(f * 1.5)) / 0.1, t = smooth(d); g = t * (0.62 + 1.9 * Math.exp(-0.5 * (d - 1) * (d - 1)) * (1 - smooth((s - o0 - oL + 0.7) / 0.7))) * (0.8 + 0.4 * h); if (f < 0.55) mix3(GOLD, ROSE, smooth((f - 0.2) / 0.28), col, 0); else mix3(ROSE, VIOLET, smooth((f - 0.58) / 0.36), col, 0); if (H[b] === 3) mix3(GOLD, ROSE, 0.6 * smooth((f - 0.4) / 0.6), col, 0);
        if (!word) { const k = smooth((s - BEAT.ember - 0.5 * h) / 0.5), c = Math.max(0, s - BEAT.ember - 0.5 * h); y -= 11 * c * smooth(c); y = 8 + (y - 8 + Math.sqrt((y - 8) * (y - 8) + 40)) / 2; for (let c = 0; c < 3; c++) col[c] += (GOLD[c] - col[c]) * k; g *= (1 - 0.8 * smooth((c - 0.25) / 1.1)) * (1 - 0.4 * k * (0.5 + 0.5 * Math.sin(s * 17 + h * 90))); }
        tint[j] = col[0]; tint[j + 1] = col[1]; tint[j + 2] = col[2];
      }
      if (word) {
        if (e > 0) { // moon and ribbon
          on(i); const { q } = spot, u = U[i] / N, lit = Math.max(0, -0.60 * spot.nx - 0.30 * spot.ny + 0.74 * spot.nz), sheen = 0.45 + 0.75 * Math.abs(spot.nz), gm = 0.07 + 1.75 * lit * lit * lit, gr = sheen * (0.95 + 0.45 * Math.sin(u * 9 - s * 3)); let g1 = gm + (gr - gm) * q; 
          if (u < 0.5) mix3(BLUE, VIOLET, u * 1.7, col, 0); else mix3(VIOLET, ROSE, smooth((u - 0.45) / 0.45), col, 0); mix3(PALE, col, smooth(q * 1.6 - 0.25), col, 0); if (e < 1) { const fx = x - BURST[0], fy = y - BURST[1], mx = spot.x - mAt, my = spot.y - MOON.at[1], a0 = way(E[b * 3], E[b * 3 + 1]), a1 = way(mx, my), f0 = Math.atan2(fy, fx) - open - a0, a = open + a0 + (f0 - TAU * Math.round(f0 / TAU)) * (1 - e) + (a1 - a0) * e, r0 = Math.hypot(fx, fy), r = r0 + (Math.hypot(mx, my) - r0) * e; x = BURST[0] + (mAt - BURST[0]) * e + Math.cos(a) * r; y = BURST[1] + (MOON.at[1] - BURST[1]) * e + Math.sin(a) * r; z += (spot.z - z) * e; } else { x = spot.x; y = spot.y; z = spot.z; } g += (g1 - g) * smooth(e * 1.3 - 0.3); const k = smooth((e - 0.35) / 0.5); for (let c = 0; c < 3; c++) tint[j + c] = e >= 1 ? col[c] : tint[j + c] + (col[c] - tint[j + c]) * k;
          const v = ease((s - w0 - (wL - 1.6) * u - 0.1 * h) / 1.5, 0.42); if (v > 0) { x += (P[j] - x) * v; y += (P[j + 1] - y) * v; z += (P[j + 2] - z) * v; g += (G[i] - g) * v + 0.9 * 4 * v * (1 - v); const k = smooth(v * 1.15); for (let c = 0; c < 3; c++) tint[j + c] += (last[j + c] - tint[j + c]) * k; }
        }
      } else if (e > 0) { x += (P[j] - x) * e; y += (P[j + 1] - y) * e; z += (P[j + 2] - z) * e; const k = smooth((e - 0.45) / 0.5); if (e >= 1) { tint[j] = fr; tint[j + 1] = fg; tint[j + 2] = fb; } else { tint[j] += (fr - tint[j]) * k; tint[j + 1] += (fg - tint[j + 1]) * k; tint[j + 2] += (fb - tint[j + 2]) * k; } g += (fl * (0.45 + 0.55 * smooth((s - 7) / 3)) - g) * k; } // low light until the moon has gone
      P[j] = x; P[j + 1] = y; P[j + 2] = z; G[i] = g;
    }
  };
}

// Slot matching: which drone flies to which slot, and when it leaves.
//
//   map = assign(A, B, n)                    Int32Array, drone at A[i] flies to slot B[map[i]]
//   it  = assignSteps(A, B, n)               same work as a generator, yields about every 4 ms of work; it.next().value is the map when done
//   d   = stagger(A, B, map, {dir, spread, f}) Float32Array, start delay 0..1 per drone; staggerSteps(...) is the generator
//   fp  = flightPlan(A, B, map, spread)      {seconds, f}: shortest whole flight inside the speed and acceleration limits
//   e   = progress(T, d[i], spread, fp.f)    0..1 along the straight path A[i] -> B[map[i]] at show time T 0..1
//
// Why squared distance: when no two drones could shorten the sum of squared path lengths by trading slots,
// (Ai - Aj) . (Bi - Bj) >= 0 for the pair, and two such drones flying straight with the same timing never come
// closer than min(gap) / sqrt(2) (the CAPT result, Turpin, Michael and Kumar 2014). So the improvement step below
// trades slots exactly when that dot product is negative, and looks for such pairs where they meet in flight.

const EPS_COUPLE = 0.06; // ties between a flat grid and an upright figure: back rows fly to the top, over the front rows

function select(idx, key, lo, hi, k) { // quickselect on idx[lo..hi) so idx[k] is in sorted place
  hi--;
  while (hi > lo) {
    const a = key[idx[lo]], b = key[idx[(lo + hi) >> 1]], c = key[idx[hi]];
    const p = a < b ? (b < c ? b : a < c ? c : a) : a < c ? a : b < c ? c : b;
    let i = lo, j = hi;
    while (i <= j) {
      while (key[idx[i]] < p) i++;
      while (key[idx[j]] > p) j--;
      if (i <= j) { const t = idx[i]; idx[i] = idx[j]; idx[j] = t; i++; j--; }
    }
    if (k <= j) hi = j; else if (k >= i) lo = i; else return;
  }
}

// uniform grid over points held in X, Y, Z; next/head linked lists in reused arrays
class Hash {
  constructor(n) { this.n = n; let s = 1; while (s < n * 2) s <<= 1; this.mask = s - 1; this.head = new Int32Array(s); this.next = new Int32Array(n); this.cx = new Int32Array(n); this.cy = new Int32Array(n); this.cz = new Int32Array(n); }
  key(x, y, z) { return ((Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)) >>> 0) & this.mask; }
  fill(X, Y, Z, cell) {
    const { n, head, next, cx, cy, cz } = this, k = 1 / cell; head.fill(-1);
    for (let i = 0; i < n; i++) { const x = cx[i] = Math.floor(X[i] * k), y = cy[i] = Math.floor(Y[i] * k), z = cz[i] = Math.floor(Z[i] * k), h = this.key(x, y, z); next[i] = head[h]; head[h] = i; }
  }
  // visits each unordered pair in the same or a touching cell once
  pairs(fn) {
    const { n, head, next, cx, cy, cz } = this;
    for (let i = 0; i < n; i++) for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) {
      const own = !(a | b | c); if (!own && (a < 0 || (a === 0 && (b < 0 || (b === 0 && c < 0))))) continue; // half the neighbours: each pair once
      const x = cx[i] + a, y = cy[i] + b, z = cz[i] + c;
      for (let j = head[this.key(x, y, z)]; j >= 0; j = next[j]) if ((!own || j < i) && cx[j] === x && cy[j] === y && cz[j] === z) fn(i, j);
    }
  }
}
export { Hash };

export function* assignSteps(A, B, n = A.length / 3) {
  const map = new Int32Array(n); if (n < 2) return map;
  const ka = [0, 1, 2].map(() => new Float32Array(n)), kb = [0, 1, 2].map(() => new Float32Array(n));
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { ka[k][i] = A[i * 3 + k]; kb[k][i] = B[i * 3 + k]; }
  for (let i = 0; i < n; i++) { ka[1][i] += EPS_COUPLE * A[i * 3 + 2]; ka[2][i] += EPS_COUPLE * A[i * 3 + 1]; kb[2][i] += EPS_COUPLE * B[i * 3 + 1]; kb[1][i] += EPS_COUPLE * B[i * 3 + 2]; }
  const ia = new Int32Array(n), ib = new Int32Array(n); for (let i = 0; i < n; i++) ia[i] = ib[i] = i;
  const now = () => performance.now(); let t0 = now();
  const stack = [0, n];
  while (stack.length) {
    const hi = stack.pop(), lo = stack.pop(), m = hi - lo;
    if (m === 1) { map[ia[lo]] = ib[lo]; continue; }
    let axis = 0, best = -1;
    for (let k = 0; k < 3; k++) {
      let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9; const x = ka[k], y = kb[k];
      for (let i = lo; i < hi; i++) { const p = x[ia[i]], q = y[ib[i]]; if (p < a0) a0 = p; if (p > a1) a1 = p; if (q < b0) b0 = q; if (q > b1) b1 = q; }
      const w = (a1 - a0) * (b1 - b0); if (w > best) { best = w; axis = k; }
    }
    const mid = lo + (m >> 1);
    select(ia, ka[axis], lo, hi, mid); select(ib, kb[axis], lo, hi, mid);
    stack.push(lo, mid, mid, hi);
    if (m > 256 && now() - t0 > 4) { yield; t0 = now(); }
  }
  // trade slots between drones that meet in flight, at several moments of the flight
  const X = new Float64Array(n), Y = new Float64Array(n), Z = new Float64Array(n), h = new Hash(n);
  let lox = 1e9, hix = -1e9, loy = 1e9, hiy = -1e9, loz = 1e9, hiz = -1e9, swaps = 0;
  const trade = (i, j) => {
    const a = i * 3, b = j * 3, p = map[i] * 3, q = map[j] * 3;
    if ((A[a] - A[b]) * (B[p] - B[q]) + (A[a + 1] - A[b + 1]) * (B[p + 1] - B[q + 1]) + (A[a + 2] - A[b + 2]) * (B[p + 2] - B[q + 2]) < -1e-4) { const t = map[i]; map[i] = map[j]; map[j] = t; swaps++; }
  };
  const S = [0.5, 0.3, 0.7, 0.15, 0.85, 0.5, 0, 1, 0.4, 0.6, 0.22, 0.78, 0.5, 0.33, 0.67, 0.1, 0.9];
  for (let r = 0; r < S.length; r++) {
    const s = S[r]; lox = loy = loz = 1e9; hix = hiy = hiz = -1e9;
    for (let i = 0; i < n; i++) {
      const p = map[i] * 3, a = i * 3, x = X[i] = A[a] + (B[p] - A[a]) * s, y = Y[i] = A[a + 1] + (B[p + 1] - A[a + 1]) * s, z = Z[i] = A[a + 2] + (B[p + 2] - A[a + 2]) * s;
      if (x < lox) lox = x; if (x > hix) hix = x; if (y < loy) loy = y; if (y > hiy) hiy = y; if (z < loz) loz = z; if (z > hiz) hiz = z;
    }
    const e = [hix - lox, hiy - loy, hiz - loz].sort((a, b) => b - a), flat = Math.sqrt((e[0] * e[1]) / n), vol = Math.cbrt((e[0] * e[1] * Math.max(e[2], 1)) / n);
    h.fill(X, Y, Z, Math.min(6, Math.max(2.2, Math.min(flat, vol) * 1.35)));
    swaps = 0; h.pairs(trade);
    if (now() - t0 > 4) { yield; t0 = now(); }
    if (r > 4 && swaps < n * 0.002) break;
  }
  const U = new Float64Array(n), V = new Float64Array(n), W = new Float64Array(n);
  // exact finish: every pair once (8 million dot products at 4096), then again only for drones whose slot changed
  for (let i = 0; i < n; i++) { const a = i * 3, p = map[i] * 3; X[i] = A[a]; Y[i] = A[a + 1]; Z[i] = A[a + 2]; U[i] = B[p]; V[i] = B[p + 1]; W[i] = B[p + 2]; }
  const dirty = new Uint8Array(n); let queue = new Int32Array(n), len = 0, budget = n * 3.2;
  const scan = (i, end) => {
    const x = X[i], y = Y[i], z = Z[i]; let u = U[i], v = V[i], w = W[i], hit = false;
    for (let j = 0; j < end; j++) if ((x - X[j]) * (u - U[j]) + (y - Y[j]) * (v - V[j]) + (z - Z[j]) * (w - W[j]) < -1e-3) {
      const a = U[j], b = V[j], c = W[j], t = map[i]; U[j] = u; V[j] = v; W[j] = w; u = a; v = b; w = c; map[i] = map[j]; map[j] = t; hit = true; dirty[j] = 1;
    }
    U[i] = u; V[i] = v; W[i] = w; if (hit) dirty[i] = 1;
  };
  for (let i = 1; i < n; i++) { scan(i, i); if ((i & 127) === 0 && now() - t0 > 4) { yield; t0 = now(); } }
  for (;;) {
    len = 0; for (let i = 0; i < n; i++) if (dirty[i]) { queue[len++] = i; dirty[i] = 0; }
    if (!len || budget < 0) break;
    for (let q = 0; q < len; q++) { scan(queue[q], n); budget--; if ((q & 63) === 0 && now() - t0 > 4) { yield; t0 = now(); } }
  }
  return map;
}

export function assign(A, B, n = A.length / 3) { const it = assignSteps(A, B, n); let r = it.next(); while (!r.done) r = it.next(); return r.value; }

// Path progress with a soft start, a cruise and a soft brake. f = share of the flight spent speeding up (and again braking).
// Peak speed is L / (T (1 - f)), peak acceleration 1.5 L / (T^2 f (1 - f)).
const ramp = (k) => k * k * k * (1 - k * 0.5);
export const ease = (x, f = 0.5) => (x <= 0 ? 0 : x >= 1 ? 1 : x < f ? (f * ramp(x / f)) / (1 - f) : x > 1 - f ? 1 - (f * ramp((1 - x) / f)) / (1 - f) : (x - f / 2) / (1 - f));
export const progress = (T, delay, spread = 0.45, f = 0.5) => ease((T - delay * spread) / (1 - spread), f);

// Start delay 0..1. The wave runs along `dir` (default: the way the flock travels, so the leaders clear out first;
// if the flock hardly travels, along its longest side). `spread` is the share of the show time the wave takes.
// Where two drones would pass closer than `clear` metres, their delays are pulled together, and pairs that still
// meet are tied into groups that leave as one. Drones flown in step are apart by construction (see top), so tying
// always ends in a safe flight; in the worst case (a figure folding through itself) the wave gets shallower.
export function* staggerSteps(A, B, map, { dir = null, spread = 0.45, f = 0.5, clear = 1.3, pulls = 4, ties = 24, ripple = 0.03 } = {}) {
  const n = map.length, d = new Float32Array(n); let v = dir, t0 = performance.now();
  if (!v) {
    const m = [0, 0, 0], lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { const a = A[i * 3 + k], b = B[i * 3 + k]; m[k] += (b - a) / n; lo[k] = Math.min(lo[k], a, b); hi[k] = Math.max(hi[k], a, b); }
    const ext = [0, 1, 2].map((k) => hi[k] - lo[k]), L = Math.hypot(...m), w = Math.max(...ext);
    v = L > w * 0.25 ? m.map((x) => x / L) : ext.map((x) => (x === w ? 1 : 0));
  }
  let lo = 1e9, hi = -1e9;
  for (let i = 0; i < n; i++) { const a = i * 3, p = map[i] * 3, x = -(v[0] * (A[a] + B[p]) + v[1] * (A[a + 1] + B[p + 1]) + v[2] * (A[a + 2] + B[p + 2])) / 2; d[i] = x; if (x < lo) lo = x; if (x > hi) hi = x; }
  const k = 1 / Math.max(hi - lo, 1e-6);
  // the front is not a ruler line: a slow ripple across it
  for (let i = 0; i < n; i++) { const a = i * 3; d[i] = (d[i] - lo) * k * (1 - ripple) + ripple * (0.5 + 0.5 * Math.sin(A[a] * 0.071 + A[a + 1] * 0.113 + A[a + 2] * 0.053)); }
  const X = new Float32Array(n), Y = new Float32Array(n), Z = new Float32Array(n), h = new Hash(n), c2 = clear * clear, steps = 26;
  const up = new Int32Array(n), size = new Int32Array(n).fill(1); for (let i = 0; i < n; i++) up[i] = i;
  const root = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  let hits = 0;
  const near = (i, j) => { const x = X[i] - X[j], y = Y[i] - Y[j], z = Z[i] - Z[j]; return x * x + y * y + z * z < c2; };
  const pull = (i, j) => { if (near(i, j)) { const m = (d[i] + d[j]) / 2; d[i] += (m - d[i]) * 0.8; d[j] += (m - d[j]) * 0.8; hits++; } };
  const tie = (i, j) => { if (!near(i, j)) return; let a = root(i), b = root(j); if (a === b) return; if (size[a] < size[b]) { const t = a; a = b; b = t; } d[a] = (d[a] * size[a] + d[b] * size[b]) / (size[a] + size[b]); size[a] += size[b]; up[b] = a; hits++; };
  let quiet = 0;
  for (let r = 0; r < pulls + ties && quiet < 3; r++) {
    const fn = r < pulls ? pull : tie; hits = 0;
    if (r >= pulls) for (let i = 0; i < n; i++) d[i] = d[root(i)];
    for (let s = 1; s < steps; s++) {
      const T = (s + ((r * 0.382) % 1)) / steps;
      for (let i = 0; i < n; i++) { const a = i * 3, p = map[i] * 3, e = progress(T, d[i], spread, f); X[i] = A[a] + (B[p] - A[a]) * e; Y[i] = A[a + 1] + (B[p + 1] - A[a + 1]) * e; Z[i] = A[a + 2] + (B[p + 2] - A[a + 2]) * e; }
      h.fill(X, Y, Z, clear); h.pairs(fn);
      if (performance.now() - t0 > 4) { yield; t0 = performance.now(); }
    }
    quiet = hits ? 0 : quiet + 1;
  }
  for (let i = 0; i < n; i++) d[i] = d[root(i)];
  d.groups = n - up.reduce((q, x, i) => q + (x !== i), 0);
  return d;
}
export function stagger(A, B, map, o) { const it = staggerSteps(A, B, map, o); let r = it.next(); while (!r.done) r = it.next(); return r.value; }

// Shortest whole flight (wave included) inside the limits, and the f that reaches it: {seconds, f, longest}
export function flightPlan(A, B, map, spread = 0.45, { speed = 17, accel = 6 } = {}) {
  let L = 0; for (let i = 0; i < map.length; i++) { const a = i * 3, p = map[i] * 3; L = Math.max(L, Math.hypot(B[p] - A[a], B[p + 1] - A[a + 1], B[p + 2] - A[a + 2])); }
  const up = (1.5 * speed) / accel, cruise = L / speed, T = cruise >= up ? cruise + up : Math.sqrt((6 * L) / accel); // short hops never reach top speed
  return { seconds: T / (1 - spread), f: cruise >= up ? up / T : 0.5, longest: L };
}

// numbers for a report: total and longest path, closest approach over all pairs (in step), and with delays (sampled)
export function measure(A, B, map, delay = null, spread = 0.45, f = 0.5) {
  const n = map.length; let total = 0, longest = 0, near = 1e9, gapA = 1e9, gapB = 1e9, crossing = 0;
  for (let i = 0; i < n; i++) { const a = i * 3, p = map[i] * 3, L = Math.hypot(B[p] - A[a], B[p + 1] - A[a + 1], B[p + 2] - A[a + 2]); total += L; if (L > longest) longest = L; }
  for (let i = 0; i < n; i++) for (let j = 0; j < i; j++) {
    const a = i * 3, b = j * 3, p = map[i] * 3, q = map[j] * 3;
    const ax = A[a] - A[b], ay = A[a + 1] - A[b + 1], az = A[a + 2] - A[b + 2], bx = B[p] - B[q], by = B[p + 1] - B[q + 1], bz = B[p + 2] - B[q + 2];
    const aa = ax * ax + ay * ay + az * az, bb = bx * bx + by * by + bz * bz, ab = ax * bx + ay * by + az * bz;
    if (aa < gapA) gapA = aa; if (bb < gapB) gapB = bb; if (ab < -1e-3) crossing++;
    const den = aa + bb - 2 * ab; let s = den > 1e-9 ? (aa - ab) / den : 0; s = s < 0 ? 0 : s > 1 ? 1 : s;
    const m = (1 - s) * (1 - s) * aa + s * s * bb + 2 * s * (1 - s) * ab; if (m < near) near = m;
  }
  const out = { total: Math.round(total), mean: +(total / n).toFixed(1), longest: +longest.toFixed(1), closestInStep: +Math.sqrt(near).toFixed(2), gapA: +Math.sqrt(gapA).toFixed(2), gapB: +Math.sqrt(gapB).toFixed(2), crossingPairs: crossing };
  if (delay) {
    let m = 1e9; const X = new Float32Array(n), Y = new Float32Array(n), Z = new Float32Array(n), h = new Hash(n); let under = new Set();
    for (let s = 0; s <= 240; s++) {
      for (let i = 0; i < n; i++) { const a = i * 3, p = map[i] * 3, e = progress(s / 240, delay[i], spread, f); X[i] = A[a] + (B[p] - A[a]) * e; Y[i] = A[a + 1] + (B[p + 1] - A[a + 1]) * e; Z[i] = A[a + 2] + (B[p + 2] - A[a + 2]) * e; }
      h.fill(X, Y, Z, 2.5); h.pairs((i, j) => { const q = (X[i] - X[j]) ** 2 + (Y[i] - Y[j]) ** 2 + (Z[i] - Z[j]) ** 2; if (q < m) m = q; if (q < 1.44) under.add(i * n + j); });
    }
    out.closestStaggered = +Math.sqrt(m).toFixed(2); out.pairsUnder1_2 = under.size;
  }
  return out;
}

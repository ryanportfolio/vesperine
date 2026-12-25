// A dandelion clock 150 m tall over the water, and the gust that should take it apart and does not.
//
//   const fig = build(4096, 1);  fig.pose(t, u, P, G, eye)      a figure module, like geese.js and whale.js
//   windAt(u, t, x = 0) -> metres per second at world x          the same gust the figure feels, for the wind reading and the water
//   WIND = { dir: [x, 0, z], speed }                             where it blows, and how fast its front travels over the water
//   SECONDS                                                      how long u = 0..1 must take at least for the drones to keep up
//
// In seconds of the event: 0 still. HIT the front reaches the near edge of the globe. HIT + 6 to DROP torn and straining. Then the
// wind drops: it swings back through upright, once past it, and is still again at SECONDS.
//
// How it moves: the wind is a front that travels across the figure. The stem answers as a damped spring (one overshoot) and its
// lean runs up the stem, so the foot leads and the globe follows. Each seed answers as a lighter, quicker spring at the moment the
// front reaches it; its stalk bends towards the tip, and the rays of its tuft trail further the further out they are.
import { rng } from './gl.js';

export const SECONDS = 38, HIT = 3, DROP = 20;
const FOOT = [0, 3.2, -300], STEM = 88, CORE = 7.6, WD = (() => { const l = Math.hypot(1, 0.24); return [1 / l, 0, 0.24 / l]; })();
const BANK = [-30, 4, -20]; // where the camera stands (camera.js): from here the drawing is exact
export const WIND = { dir: WD, speed: 20 };
const LEAN = 0.62, BEND = 0.62, TRAIL = 1.15, FOLD = 0.5, TEAR = 1.15, CALM = 0.08; // radians at the stem's tip, sideways pull on a seed, turn of a ray, how far the windward side is pushed in, how far the lee side is drawn out, wind at rest
const RISE = 8, FALL = 9; // seconds the gust takes to build up and to die

// --- the gust, as tables over event time
const N = 4096, T0 = -8, T1 = SECONDS + 8, step = (T1 - T0) / (N - 1), S = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * x * (x * (x * 6 - 15) + 10));
const gust = new Float32Array(N), front = new Float32Array(N), lean = new Float32Array(N), sway = new Float32Array(N);
{
  const hit = HIT, drop = DROP, spring = (out, w, z, from) => { let x = from[0], v = 0; for (let i = 0; i < N; i++) { const a = w * w * (from[i] - x) - 2 * z * w * v; v += a * step; x += v * step; out[i] = x; } };
  for (let i = 0; i < N; i++) { const T = T0 + i * step, on = S((T - hit) / RISE) - S((T - drop) / FALL); gust[i] = CALM + (1 - CALM) * on * (1 + 0.045 * Math.sin(T * 0.8) + 0.02 * Math.sin(T * 1.2 + 1)); }
  for (let i = 1; i < N; i++) front[i] = Math.max(0, (gust[i] - gust[i - 1]) / step) * 1.8;
  spring(lean, 0.7, 0.5, gust); spring(sway, 1.05, 0.72, gust);
  for (let i = 0; i < N; i++) { lean[i] -= CALM; sway[i] -= CALM; }
}
const look = (tab, T) => { let x = (T - T0) / step; x = x < 0 ? 0 : x > N - 1.001 ? N - 1.001 : x; const i = x | 0; return tab[i] + (tab[i + 1] - tab[i]) * (x - i); };

export function windAt(u, t = 0, x = 0) {
  const g = look(gust, u * SECONDS - x / WIND.speed);
  return 0.6 + 13.4 * g * (1 + 0.05 * Math.sin(t * 1.3 - x * 0.05) + 0.03 * Math.sin(t * 2.7 - x * 0.11 + 2));
}

// The wind the figure is answering: the same table that bends the stem, so the number and the picture agree.
export const feltAt = (u) => 0.6 + 13.4 * Math.max(0.07, look(lean, u * SECONDS - 1.15) + CALM);

export function* buildSteps(n = 4096, seed = 1) {
  let y0 = performance.now(); const tick = () => performance.now() - y0 > 6;
  const R = rng(seed * 977 + 5), big = n >= 3000, HUB = big ? 43 : 38, LONG = big ? 6.4 : 8.3, LOUD = big ? 1 : 2; // fewer lights: fewer, larger tufts on a smaller globe, a little brighter
  // how many lights each part gets
  const nStem = Math.round(big ? 132 : 40 + n * 0.02), nCore = Math.round(Math.min(160, n * 0.06)), leaves = big ? 10 : 8, per = big ? 5 : 3, nLeaf = leaves * per;
  // seeds that face the viewer get a full star, seeds at the rim a long stalk and a fan, seeds at the back only a hint
  const FRONT = big ? { k: 3, m: 7, q: 5 } : { k: 1, m: 7, q: 5 }, RIM = big ? { k: 17, m: 6, q: 3 } : { k: 12, m: 6, q: 4 }, BACK = big ? { k: 1, m: 5, q: 1 } : { k: 1, m: 4, q: 1 }, cost = (s) => s.k + 1 + s.m * s.q;
  const left = n - nStem - nCore - nLeaf, view = norm([WD[2], -0.28, WD[0]]); // rough direction to the bank in (wind, up, side)
  const low = -0.86, dirs = (c) => Array.from({ length: c }, (_, i) => { const b = 1 - ((1 - low) * (i + 0.5)) / c, r = Math.sqrt(1 - b * b), a = i * Math.PI * (3 - Math.sqrt(5)) + 0.6; return [Math.cos(a) * r, b, Math.sin(a) * r]; });
  const kindOf = (d) => { const f = dot(d, view); return f > 0.42 ? FRONT : f > -0.36 ? RIM : BACK; };
  let seeds = 20; const total = (c) => dirs(c).reduce((v, d) => v + cost(kindOf(d)), 0); while (total(seeds + 1) <= left) seeds++;
  const D = dirs(seeds), plan = D.map((d) => ({ ...kindOf(d) })); let spare = left - total(seeds);
  D.map((d, i) => [Math.abs(dot(d, view)), i]).sort((a, b) => a[0] - b[0]).forEach(([, i]) => { if (spare > 0) { plan[i].k++; spare--; } });

  // per light: kind 0 stem, 1 core, 2 leaf, 3 stalk, 4 ray (the hub is a stalk light at q = 1). a, b, c in (wind, up, side).
  const kind = new Uint8Array(n), own = new Int16Array(n), va = new Float32Array(n), vb = new Float32Array(n), vc = new Float32Array(n), len = new Float32Array(n), q = new Float32Array(n), gain = new Float32Array(n);
  const depth = new Float32Array(n), tint = new Float32Array(n * 3), sd = new Float32Array(seeds * 3), hub = new Float32Array(seeds), xi = new Float32Array(seeds), ph = new Float32Array(seeds), late = new Float32Array(seeds), tear = new Float32Array(seeds), clump = new Float32Array(seeds * 4); // clump: how far it goes (0: stays), when it lets go, how high, how much to the side
  let i = 0; const put = (k, s, v, l, qq, g, col) => { kind[i] = k; own[i] = s; va[i] = v[0]; vb[i] = v[1]; vc[i] = v[2]; len[i] = l; q[i] = qq; gain[i] = g; tint.set(col, i * 3); i++; };
  const straw = [1, 0.7, 0.36], cool = [0.7, 0.86, 1], green = [0.62, 0.66, 0.4], mix = (a, b, k) => a.map((x, j) => x + (b[j] - x) * k);
  for (let j = 0; j < nStem; j++) { const s = (j + 0.5) / nStem; put(0, 0, [(j & 1 ? 0.5 : -0.5) * (big ? 1 : 0.3), 0, 0], 0, s, LOUD * (0.10 + 0.08 * s * s), mix(green, straw, s * 0.5)); }
  for (let j = 0; j < nCore; j++) { const b = 1 - (2 * (j + 0.5)) / nCore, r = Math.sqrt(1 - b * b), a = j * 2.39996; put(1, 0, [Math.cos(a) * r, b, Math.sin(a) * r], CORE, 0, 0.42, mix(straw, [1, 0.8, 0.52], R() * 0.5)); }
  for (let l = 0; l < leaves; l++) for (let j = 0; j < per; j++) { const a = ((l + 0.5) / leaves) * 6.2832, s = (j + 0.6) / per, r = 5.2 + 8.5 * Math.sin(s * 1.9), y = -CORE - 1.4 - 13 * s * s; put(2, 0, [Math.cos(a) * r, y, Math.sin(a) * r], 1, s, 0.1 - 0.05 * s, mix(green, straw, 0.35)); }
  D.forEach((d, s) => {
    const p = plan[s]; sd.set(d, s * 3); hub[s] = HUB + (R() - 0.5) * 2.6; xi[s] = d[0] * HUB; ph[s] = R() * 6.2832; late[s] = 0.15 + 0.35 * R(); tear[s] = 0.25 + 0.75 * R();
    const e1 = norm(cross(d, Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])), e2 = cross(d, e1), spin = R() * 6.2832, open = 1.12 + (R() - 0.5) * 0.12, r0 = CORE + 3.4;
    for (let j = 0; j < p.k; j++) { const f = p.k === 1 ? 0.45 : j / p.k; put(3, s, d, r0 + (hub[s] - r0) * f, f, LOUD * (0.075 + 0.03 * f), mix(straw, cool, 0.15 + 0.7 * f)); }
    put(3, s, d, hub[s], 1, 0.55, mix(cool, [1, 0.95, 0.85], 0.55));
    for (let m = 0; m < p.m; m++) { const a = spin + (m / p.m) * 6.2832, v = [0, 1, 2].map((c) => d[c] * Math.cos(open) + (e1[c] * Math.cos(a) + e2[c] * Math.sin(a)) * Math.sin(open)); for (let j = 0; j < p.q; j++) { const l = p.q === 1 ? 4.6 : 2.2 + ((LONG - 2.2) * j) / (p.q - 1); put(4, s, v, l, l / LONG, LOUD * (p.q === 1 ? 0.08 : 0.15 - 0.09 * (l / LONG)), cool); } }
  });

  // Clumps of tufts on the lee side let go one after another, stream down the wind for a while and fly back to their places. Out in 9 s, back in 13: 14 and 9 m/s at 66 m on top of the bending.
  { const K = big ? [[0.94, 0.30, 0.1, 66, 5.4, 16, 5], [0.86, -0.12, 0.45, 52, 7.4, -5, 12], [0.8, 0.52, -0.3, 44, 8.6, 24, -9], [0.9, -0.36, -0.2, 58, 6.4, 4, -12], [0.72, 0.1, -0.68, 38, 9.4, 9, -20]] : [[0.94, 0.30, 0.1, 34, 5.4, 14, 5], [0.86, -0.2, 0.4, 28, 7.4, -4, 8], [0.78, 0.55, -0.2, 26, 8.6, 20, -8]];
    D.forEach((d, s) => { if (d[0] < 0.42) return; let best = 0.88, k = null; for (const c of K) { const l = Math.hypot(c[0], c[1], c[2]), a = (d[0] * c[0] + d[1] * c[1] + d[2] * c[2]) / l; if (a > best) { best = a; k = c; } } if (k) clump.set([k[3] * (0.8 + 0.4 * tear[s]), k[4] + 1.6 * (1 - tear[s]), k[5], k[6]], s * 4); }); }
  let stream = false; // off while the places are worked out: the resting figure must not depend on it

  // --- pose
  const stemA = new Float32Array(65), stemB = new Float32Array(65), stemF = new Float32Array(65), sw = new Float32Array(seeds), sg = new Float32Array(seeds), hx = new Float32Array(seeds * 3), away = new Float32Array(seeds), SX = -WD[2], SZ = WD[0];
  function pose(t, u, P, G, eye) {
    const T = u * SECONDS, idle = 0.022 * Math.sin(t * 0.62) + 0.012 * Math.sin(t * 0.41 + 1.7), idleSide = 0.014 * Math.sin(t * 0.5 + 0.6);
    let A = 0, B = 0; const h = STEM / 64;
    for (let k = 0; k <= 64; k++) { // the stem, summed up from the foot
      const s = k / 64, f = (LEAN * look(lean, T - 0.9 * s) + idle) * s * (2 - s) - 0.05 * Math.sin(s * 3.6);
      stemF[k] = f; if (k) { A += Math.sin((f + stemF[k - 1]) / 2) * h; B += Math.cos((f + stemF[k - 1]) / 2) * h; } stemA[k] = A; stemB[k] = B;
    }
    const tilt = LEAN * look(lean, T - 1.15) + idle - 0.05 * Math.sin(3.6), cs = Math.cos(tilt), sn = Math.sin(tilt), sideTop = idleSide * STEM * 0.6;
    const cA = A + Math.sin(stemF[64]) * (CORE + 1.4), cB = B + Math.cos(stemF[64]) * (CORE + 1.4), cC = sideTop;
    // direction from the globe to the viewer, in (wind, up, side)
    const ox = eye[0] - FOOT[0], oy = eye[1] - FOOT[1], oz = eye[2] - FOOT[2]; let ea = ox * WD[0] + oz * WD[2] - cA, eb = oy - cB, ec = ox * SX + oz * SZ - cC; const el = 1 / Math.hypot(ea, eb, ec); ea *= el; eb *= el; ec *= el;
    for (let s = 0; s < seeds; s++) {
      const lag = T - xi[s] / WIND.speed - late[s], w = look(sway, lag), air = Math.max(0, look(gust, lag) - CALM), j = s * 3;
      sw[s] = w + (0.012 + 0.03 * air) * Math.sin(t * 1.55 - xi[s] * 0.085 + 0.35 * Math.sin(ph[s]));
      const a = sd[j] * cs + sd[j + 1] * sn, b = sd[j + 1] * cs - sd[j] * sn, c = sd[j + 2]; hx[j] = a; hx[j + 1] = b; hx[j + 2] = c;
      const face = a * ea + b * eb + c * ec, near = S((face + 0.75) / 1.25), rim = 1 - face * face;
      sg[s] = (0.05 + 0.95 * near * near) * (0.62 + 0.75 * rim * rim) * (1 + 1.2 * Math.min(1, look(front, lag + 0.35)) + 0.55 * air + 0.22 * air * Math.sin(t * 6.1 - xi[s] * 0.32 + ph[s]));
    }
    if (stream) for (let s = 0; s < seeds; s++) if (clump[s * 4]) { const at = HIT + clump[s * 4 + 1]; away[s] = S((T - at) / 9) - S((T - at - 8) / 13); }
    for (let k = 0; k < n; k++) {
      const o = k * 3, kd = kind[k]; let a, b, c, g = gain[k];
      if (kd >= 3) {
        const s = own[k], j = s * 3, w = sw[s], cl = s * 4, go = stream && clump[cl] && (kd === 4 || q[k] === 1) ? away[s] : 0, da = hx[j], db = hx[j + 1], dc = hx[j + 2], f = kd === 3 ? q[k] : 1, r = kd === 3 ? len[k] : hub[s];
        const x = da + BEND * w * f * Math.sqrt(f), lee = da > -0.35 ? (da + 0.35) / 1.35 : 0, pull = TEAR * w * tear[s] * lee, m = (r * (1 + w * f * (da < 0 ? FOLD * da : 0) + pull * f * f)) / Math.sqrt(x * x + db * db + dc * dc); a = x * m; b = db * m; c = dc * m;
        if (kd === 4) { // turn the ray towards downwind by an angle that grows along it; a ray pointing straight into the wind holds
          const ra = va[k] * cs + vb[k] * sn, rb = vb[k] * cs - va[k] * sn, rc = vc[k], sf = Math.sqrt(Math.max(1e-6, 1 - ra * ra)), turn = TRAIL * w * (0.12 + 0.88 * q[k] * q[k]) * sf, co = Math.cos(turn), si = Math.sin(turn) / sf, l = len[k] * (1 + 0.9 * pull), m2 = co - ra * si;
          a += (ra * m2 + si) * l; b += rb * m2 * l; c += rc * m2 * l;
        }
        if (go) { a += clump[cl] * go; b += clump[cl + 2] * go + 2.4 * go * Math.sin(t * 0.9 + ph[s] + a * 0.05); c += clump[cl + 3] * go; g *= 1 + 0.9 * go; }
        a += cA; b += cB; c += cC; g *= sg[s];
      } else if (kd === 0) {
        const s = q[k] * 64, m = s | 0, f = s - m, F = stemF[m], ax = va[k]; a = stemA[m] + (stemA[m + 1] - stemA[m]) * f + ax * Math.cos(F); b = stemB[m] + (stemB[m + 1] - stemB[m]) * f - ax * Math.sin(F); c = vc[k] + sideTop * q[k] * q[k];
      } else {
        const l = len[k], x = va[k] * l, y = vb[k] * l, z = vc[k] * l; a = x * cs + y * sn; b = y * cs - x * sn; c = z; const r = Math.sqrt(a * a + b * b + c * c), near = S(((a * ea + b * eb + c * ec) / r + 0.55) / 1.1); g *= kd === 1 ? 0.06 + 0.94 * near : 0.25 + 0.75 * near; a += cA; b += cB; c += cC;
      }
      const e = 1 + depth[k], y = BANK[1] + (FOOT[1] + b - BANK[1]) * e; // nearer or further along the line of sight from the bank
      P[o] = BANK[0] + (FOOT[0] + a * WD[0] + c * SX - BANK[0]) * e; P[o + 1] = y < 2.6 ? 2.6 : y; P[o + 2] = BANK[2] + (FOOT[2] + a * WD[2] + c * SZ - BANK[2]) * e; G[k] = g > 1.6 ? 1.6 : g;
    }
  }

  // --- keep the machines apart. The drawing as seen from the bank is fixed; what is free is how far out along its line of sight
  // each light flies. One after another, every light takes the depth nearest to its true one at which it stays WANT metres
  // clear of all lights placed before it, at 68 moments of the gust, the flutter at full strain and the idle motion.
  const WANT = 1.86, M = 68, NEARBY = 26, G = new Float32Array(n), at = [], ray = [], eye = BANK, rank = new Int32Array(n);
  const order = Array.from({ length: n }, (_, k) => k).sort((x, y) => (kind[y] === 1 || kind[y] === 2) - (kind[x] === 1 || kind[x] === 2) || x - y); order.forEach((k, r) => { rank[k] = r; });
  const PX = new Float32Array(n), PY = new Float32Array(n);
  let hs = 1; while (hs < n * 2) hs <<= 1; const hMask = hs - 1, hHead = new Int32Array(hs), hNext = new Int32Array(n), hCx = new Int32Array(n), hCy = new Int32Array(n), invW = 1 / WANT, W2 = WANT * WANT;
  const hKey = (x, y) => ((Math.imul(x, 73856093) ^ Math.imul(y, 19349663)) >>> 0) & hMask;
  const NB = [[0, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];
  let pCap = n * 24, pLen = 0, from = new Int32Array(pCap), other = new Int32Array(pCap), when = new Uint8Array(pCap);
  const pushPair = (a, b, m) => {
    if (pLen === pCap) { const nc = pCap * 2, g = (u, T) => { const v = new T(nc); v.set(u); return v; }; from = g(from, Int32Array); other = g(other, Int32Array); when = g(when, Uint8Array); pCap = nc; }
    from[pLen] = a; other[pLen] = b; when[pLen] = m; pLen++;
  };
  for (let m = 0; m < M; m++) {
    const u = m < 5 ? 0 : m < 14 ? (HIT + 7 + m - 5) / SECONDS : (HIT + 0.4 + ((SECONDS - HIT - 1) * (m - 14)) / (M - 15)) / SECONDS, P = new Float32Array(n * 3), V = new Float32Array(n * 3); pose(m < 5 ? m * 2.3 : m < 14 ? (m - 5) * 1.35 : u * SECONDS, u, P, G, eye);
    hHead.fill(-1);
    for (let k = 0; k < n; k++) { const o = k * 3, x = P[o] - BANK[0], y = P[o + 1] - BANK[1], z = P[o + 2] - BANK[2], l = 1 / Math.sqrt(x * x + y * y + z * z); V[o] = x * l; V[o + 1] = y * l; V[o + 2] = z * l; const px = PX[k] = (x / z) * 275, py = PY[k] = (y / z) * 275, cx = hCx[k] = Math.floor(px * invW), cy = hCy[k] = Math.floor(py * invW), h = hKey(cx, cy); hNext[k] = hHead[h]; hHead[h] = k; }
    at.push(P); ray.push(V);
    for (let i = 0; i < n; i++) {
      const cx0 = hCx[i], cy0 = hCy[i], xi0 = PX[i], yi0 = PY[i], zi0 = P[i * 3 + 2], ri = rank[i];
      for (let d = 0; d < 5; d++) {
        const own = d === 0, x = cx0 + NB[d][0], y = cy0 + NB[d][1];
        for (let j = hHead[hKey(x, y)]; j >= 0; j = hNext[j]) {
          if ((own && j >= i) || hCx[j] !== x || hCy[j] !== y) continue;
          const dx = xi0 - PX[j], dy = yi0 - PY[j];
          if (dx * dx + dy * dy > W2 || Math.abs(zi0 - P[j * 3 + 2]) > NEARBY) continue;
          if (ri > rank[j]) pushPair(i, j, m); else pushPair(j, i, m);
        }
      }
    }
    if ((m & 3) === 3 && tick()) { yield; y0 = performance.now(); }
  }
  const first = new Int32Array(n + 1), list = new Int32Array(pLen); for (let j = 0; j < pLen; j++) first[from[j] + 1]++; for (let k = 0; k < n; k++) first[k + 1] += first[k]; { const w = first.slice(); for (let j = 0; j < pLen; j++) list[w[from[j]]++] = j; }
  const shift = new Float32Array(n); let deep = 0;
  let bCap = 256, bLo = new Float32Array(bCap), bHi = new Float32Array(bCap), bIdx = new Int32Array(bCap);
  for (let oi = 0; oi < order.length; oi++) {
    const k = order[oi];
    const fixed = kind[k] === 1 || kind[k] === 2; if (fixed) continue;
    const o = k * 3, f0 = first[k], f1 = first[k + 1]; if (f0 === f1) continue;
    let bn = 0;
    for (let q = f0; q < f1; q++) {
      const idx = list[q], j0 = other[idx], j = j0 * 3, m = when[idx], P = at[m], V = ray[m], s = shift[j0], x = P[o] - P[j] - V[j] * s, y = P[o + 1] - P[j + 1] - V[j + 1] * s, z = P[o + 2] - P[j + 2] - V[j + 2] * s;
      const b = x * V[o] + y * V[o + 1] + z * V[o + 2], d = b * b - (x * x + y * y + z * z - W2);
      if (d > 0) {
        if (bn === bCap) { bCap *= 2; const g = (u, T) => { const v = new T(bCap); v.set(u); return v; }; bLo = g(bLo, Float32Array); bHi = g(bHi, Float32Array); bIdx = g(bIdx, Int32Array); }
        const e = Math.sqrt(d); bLo[bn] = -b - e; bHi[bn] = -b + e; bIdx[bn] = bn; bn++;
      }
    }
    if (!bn) continue;
    // insertion sort on small bn (typical 1..20)
    for (let a = 1; a < bn; a++) { const lo = bLo[a], hi = bHi[a]; let j = a - 1; while (j >= 0 && bLo[j] > lo) { bLo[j + 1] = bLo[j]; bHi[j + 1] = bHi[j]; j--; } bLo[j + 1] = lo; bHi[j + 1] = hi; }
    let up = 0, down = 0; for (let j = 0; j < bn; j++) if (bLo[j] < up && bHi[j] > up) up = bHi[j];
    for (let again = true; again;) { again = false; for (let j = bn - 1; j >= 0; j--) if (bLo[j] < down && bHi[j] > down) { down = bLo[j]; again = true; } }
    shift[k] = up < -down || (up === -down && k & 1) ? up : down; deep = Math.max(deep, Math.abs(shift[k]));
    if ((oi & 255) === 255 && tick()) { yield; y0 = performance.now(); }
  }
  for (let k = 0; k < n; k++) { const P = at[0], o = k * 3; depth[k] = shift[k] / Math.hypot(P[o] - BANK[0], P[o + 1] - BANK[1], P[o + 2] - BANK[2]); }
  stream = true;
  return { name: 'seedhead', count: n, size: [2 * HUB + 14, HUB + 103, 2 * HUB + 14], loop: 0, seconds: SECONDS, tint, kind, info: { seeds, front: plan.filter((p) => p.k < RIM.k && p.q === FRONT.q).length, depth: +deep.toFixed(1), depthMean: +(shift.reduce((v, x) => v + Math.abs(x), 0) / n).toFixed(2), stem: nStem, core: nCore }, pose };
}
export function build(n = 4096, seed = 1) { const it = buildSteps(n, seed); let r = it.next(); while (!r.done) r = it.next(); return r.value; }

function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
function norm(a) { const l = Math.hypot(...a) || 1; return a.map((x) => x / l); }

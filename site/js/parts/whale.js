// Humpback whale breach drawn by n lights. A figure module, like geese.js and seedhead.js.
//   import {build} from './whale.js'; const w = build(4096, 1); w.pose(t, u, P, G, eye);
// The body is a parametric surface round a bending spine. Fins and flukes are thin sheets on their own short chains.
// Every light is skinned to two neighbouring frames of one chain, so a pose is one tight loop with no allocation.
import { rng } from './gl.js';

export const SECONDS = 56;          // the breach and the fall at real flight limits
export const DONE = 58, LANDS = [-32, -292, 41]; // the second the crown stands, and where and when the body meets the water
const L = 182, RAD = Math.PI / 180, PI = Math.PI;
const SA = 0.40;                    // spine anchor, fraction of the length from the snout
const KB = 41, KC = 17, NODES = KB + 4 * KC, S = 12; // body frames, frames per fin chain, floats per frame
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x), lerp = (a, b, t) => a + (b - a) * t;
const ss = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };

// ---- shape tables, fractions of the length: station, back above the axis, belly below it, half width
const PROF = [
  [0, .006, .016, .016], [.010, .018, .036, .036], [.03, .026, .056, .054], [.06, .033, .076, .070], [.10, .041, .096, .085], [.15, .052, .114, .098],
  [.20, .066, .126, .108], [.26, .083, .134, .119], [.32, .096, .136, .126], [.38, .103, .131, .127], [.45, .105, .119, .121], [.52, .100, .102, .108],
  [.59, .092, .084, .091], [.66, .081, .068, .072], [.73, .064, .055, .053], [.80, .049, .044, .036], [.87, .037, .034, .024], [.93, .028, .026, .016], [.97, .019, .018, .012], [1, .006, .006, .006]];
const JAW = [[0, 96], [.015, 88], [.04, 81], [.08, 76], [.12, 75], [.155, 79], [.18, 88], [.20, 101], [.214, 114]]; // mouth line: station, degrees from the back
function table(rows, col) { // monotone-ish cubic through rows, Catmull-Rom on uneven stations
  const x = rows.map((r) => r[0]), y = rows.map((r) => r[col]), m = y.map((_, i) => (i === 0 ? (y[1] - y[0]) / (x[1] - x[0]) : i === y.length - 1 ? (y[i] - y[i - 1]) / (x[i] - x[i - 1]) : (y[i + 1] - y[i - 1]) / (x[i + 1] - x[i - 1])));
  return (s) => { s = clamp(s, x[0], x[x.length - 1]); let i = 0; while (i < x.length - 2 && s > x[i + 1]) i++; const h = x[i + 1] - x[i], t = (s - x[i]) / h, a = t * t * (3 - 2 * t); return y[i] * (1 - a) + y[i + 1] * a + h * (m[i] * t * (1 - t) * (1 - t) - m[i + 1] * t * t * (1 - t)); };
}
const back = table(PROF, 1), belly = table(PROF, 2), wide = table(PROF, 3), jaw = table(JAW, 1);

// ---- the event: one value per tenth of u
export const KEYS = {
  ay: [-72, -47, -3, 41, 70, 83, 79, 54, 18, -20, -66],       // anchor height
  ax: [78, 69, 50, 31, 17, 6, -5, -19, -36, -50, -60],
  az: [-306, -305, -303, -301, -299, -297, -295, -293, -292, -292, -292],
  pitch: [68, 68, 68, 67, 65, 61, 53, 35, 11, -14, -22],
  front: [6, 4, 2, 0, -6, -14, -24, -34, -36, -16, 0],        // how much the head end leans over
  rear: [0, 0, 2, 6, 11, 16, 18, 11, -13, -36, -12],          // how much steeper the tail end stands
  yaw: [10, 10, 12, 15, 19, 22, 23, 21, 16, 12, 10],          // toward the bank
  roll: [-38, -36, -32, -25, -16, -6, 8, 38, 74, 100, 110],
  twist: [0, -2, -6, -10, -12, -12, -8, -4, 0, 5, 28],      // tail end lags the roll
  pSweep: [66, 62, 50, 32, 15, 4, -4, 0, 14, 34, 50], pLift: [-20, -20, -10, 10, 30, 42, 46, 42, 30, 10, 0], pFlex: [10, 4, -10, -22, -26, -18, -2, 16, 28, 26, 14],
  sSweep: [66, 62, 52, 40, 28, 18, 12, 14, 24, 40, 50], sLift: [-24, -24, -20, -14, -6, 2, 8, 10, 8, 4, 0], sFlex: [10, 4, -8, -18, -22, -16, -4, 12, 20, 16, 8],
  fluke: [0, 0, 0, 4, 8, 10, 6, -6, -18, -20, -6], droop: [6, 6, 4, 0, -4, -8, -10, 0, 16, 22, 10],
};
const NAMES = Object.keys(KEYS);
function splines() { // C2 cubic through the keys, flat at both ends
  return NAMES.map((name) => {
    const y = KEYS[name], n = y.length, h = 1 / (n - 1), c = new Float64Array(n), d = new Float64Array(n), m = new Float64Array(n);
    let b = 2; c[0] = 1 / b; d[0] = 6 * (y[1] - y[0]) / (h * h) / b;
    for (let i = 1; i < n; i++) { const last = i === n - 1, r = last ? 6 * (y[i - 1] - y[i]) / (h * h) : 6 * (y[i + 1] - 2 * y[i] + y[i - 1]) / (h * h), a = last ? 1 : 1, bb = (last ? 2 : 4) - a * c[i - 1]; c[i] = 1 / bb; d[i] = (r - a * d[i - 1]) / bb; }
    m[n - 1] = d[n - 1]; for (let i = n - 2; i >= 0; i--) m[i] = d[i] - c[i] * m[i + 1];
    return { y: Float64Array.from(y), m, h, n };
  });
}
const evalSpline = (k, u) => { const x = clamp(u, 0, 1) / k.h, i = Math.min(k.n - 2, x | 0), b = x - i, a = 1 - b; return a * k.y[i] + b * k.y[i + 1] + ((a * a * a - a) * k.m[i] + (b * b * b - b) * k.m[i + 1]) * k.h * k.h / 6; };

// ---- fin outlines. r runs root to tip, x is metres forward (toward the head) of the span line
const FLIP = 0.318 * L, FLUKE = 0.162 * L;
const flipChord = table([[0, 9.4], [.12, 11.0], [.26, 11.8], [.42, 10.6], [.6, 8.8], [.76, 6.9], [.88, 5.2], [.96, 3.2], [1, .6]], 1);
const flipLE = (r) => flipChord(r) * .45 + 1.5 * r * (1 - r), flipTE = (r) => -flipChord(r) * .55 + 1.5 * r * (1 - r) + .45 * Math.sin(r * 34) * r;
const flukeLE = table([[0, 12.5], [.12, 9.6], [.3, 6.6], [.5, 3.4], [.7, -.6], [.86, -4.8], [.95, -8.2], [1, -11]], 1);
const flukeTE0 = table([[0, -1.2], [.05, -4.4], [.13, -6.8], [.28, -7.8], [.45, -7.2], [.62, -7.0], [.8, -8.4], [.92, -10.4], [1, -11.8]], 1);

export function* buildSteps(n, seed = 1) {
  let y0 = performance.now(); const tick = () => performance.now() - y0 > 6;
  const R = rng(seed * 7919 + 13), scale = Math.sqrt(4096 / n), gap = 2.02 * Math.min(1.5, scale);
  const recs = []; // {node, f, a, b, nu, nv, nw, two, base, rim, tint, x,y,z}
  // spacing test in the straight rest pose (flat typed-array spatial hash)
  const cell = 4, invC = 0.25, HSIZE = 16384, HMASK = HSIZE - 1, gHead = new Int32Array(HSIZE).fill(-1);
  let gCap = n + 256, gLen = 0, gNext = new Int32Array(gCap), gX = new Float32Array(gCap), gY = new Float32Array(gCap), gZ = new Float32Array(gCap), gCl = new Float32Array(gCap);
  const gKey = (cx, cy, cz) => (((Math.imul(cx, 73856093) ^ Math.imul(cy, 19349663) ^ Math.imul(cz, 83492791)) >>> 0) & HMASK);
  const gPush = (x, y, z, cl) => {
    if (gLen === gCap) { const nc = gCap * 2, grow = (a, T) => { const b = new T(nc); b.set(a); return b; }; gNext = grow(gNext, Int32Array); gX = grow(gX, Float32Array); gY = grow(gY, Float32Array); gZ = grow(gZ, Float32Array); gCl = grow(gCl, Float32Array); gCap = nc; }
    const h = gKey(Math.floor(x * invC), Math.floor(y * invC), Math.floor(z * invC)), i = gLen++; gX[i] = x; gY[i] = y; gZ[i] = z; gCl[i] = cl || 0; gNext[i] = gHead[h]; gHead[h] = i;
  };
  const free = (x, y, z, d, own) => {
    const cx = Math.floor(x * invC), cy = Math.floor(y * invC), cz = Math.floor(z * invC), d2 = d * d;
    for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (let k = -1; k < 2; k++) {
      for (let q = gHead[gKey(cx + i, cy + j, cz + k)]; q >= 0; q = gNext[q]) {
        const cl = gCl[q], e2 = cl && !own && cl > d ? cl * cl : d2, dx = gX[q] - x, dy = gY[q] - y, dz = gZ[q] - z;
        if (dx * dx + dy * dy + dz * dz < e2) return false;
      }
    }
    return true;
  };
  const add = (r, d) => { if (!free(r.x, r.y, r.z, d, r.clear)) return false; recs.push(r); gPush(r.x, r.y, r.z, r.clear); return true; };
  const surf = (s, p) => { const c = Math.cos(p); return [-s * L, (c > 0 ? back(s) : belly(s)) * L * c, wide(s) * L * Math.sin(p)]; };
  const onBody = (s, p, o, lift = 0, d = gap) => {
    const q = surf(s, p), e = 1e-3, A = surf(s + e, p), B = surf(s, p + e), ax = A[0] - q[0], ay = A[1] - q[1], az = A[2] - q[2], bx = B[0] - q[0], by = B[1] - q[1], bz = B[2] - q[2];
    let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l; if (ny * q[1] + nz * q[2] < 0) { nx = -nx; ny = -ny; nz = -nz; }
    const k = clamp(s, 0, 1) * (KB - 1), i = Math.min(KB - 2, k | 0);
    return add({ part: 0, node: i, f: k - i, a: q[1] + ny * lift, b: q[2] + nz * lift, nu: ny, nv: nz, nw: nx, two: 0, s, x: q[0], y: q[1] + ny * lift, z: q[2] + nz * lift, ...o }, d);
  };
  const onFin = (chain, r, x, o, d = gap) => { // chain 0 port flipper, 1 starboard flipper, 2 port fluke, 3 starboard fluke
    const span = chain < 2 ? FLIP : FLUKE, k = clamp(r, 0, 1) * (KC - 1), i = Math.min(KC - 2, k | 0), side = chain & 1 ? 1 : -1;
    const root = chain < 2 ? [-.30 * L, -8, side * .1 * L] : [-.965 * L, 0, 0];
    return add({ part: chain < 2 ? 4 : 5, node: KB + chain * KC + i, f: k - i, a: x, b: 0, nu: 0, nv: 1, nw: 0, two: 1, s: chain < 2 ? .3 : 1, r, x: root[0] + x, y: root[1], z: root[2] + side * r * span + (chain < 2 ? side * 600 : 0), ...o }, d);
  };
  const walk = (fn, from, to, step, put) => { let last = fn(from), acc = step, m = 600; for (let i = 0; i <= m; i++) { const v = lerp(from, to, i / m), q = fn(v); acc += Math.hypot(q[0] - last[0], q[1] - last[1], (q[2] || 0) - (last[2] || 0)); last = q; if (acc >= step) { put(v); acc = 0; } } };

  const COLD = [.62, .84, 1], ICE = [.80, .92, 1], WARM = [1, .80, .58], DEEP = [.13, .34, 1], MID = [.24, .50, 1];
  const mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
  const step = gap * 1.04, tight = gap * .94;
  const block = (x, y, z, clear) => { gPush(x, y, z, clear); };
  for (const q of [-1, 1]) for (let x = -6.5; x < 5.5; x += 1.5) block(-.30 * L + x, -.040 * L, q * .120 * L, gap * 1.15);
  // 1 eye, mouth line
  for (const q of [-1, 1]) onBody(.227, q * 97 * RAD, { tint: [1, .9, .72], base: 1.6, rim: 0, clear: gap * 1.75, part: 2 });
  for (const q of [-1, 1]) walk((s) => surf(s, q * jaw(s) * RAD), .004, .213, step, (s) => onBody(s, q * jaw(s) * RAD, { tint: ICE, base: 1.3, rim: .2, part: 2, clear: gap * (s < .035 ? 1 : 1.36) }, .3, gap * .92));
  for (const q of [0, 1, -1, 2, -2, 3, -3]) onBody(.006, q * 30 * RAD, { tint: ICE, base: 1.0, rim: .2, part: 2 }, .3, gap * .92);
  // 2 back ridge with the knuckles behind the dorsal fin, and the low fin on its hump
  walk((s) => surf(s, 0), .004, .955, step, (s) => { if (s < .590 || s > .684) onBody(s, 0, { tint: COLD, base: .85, rim: .5, part: 3 }, s > .684 ? 1.1 * Math.abs(Math.sin((s - .684) * 95)) : 0); });
  const dorsal = [[.592, 0], [.610, 1.8], [.626, 3.8], [.642, 5.6], [.656, 6.8], [.668, 6.6], [.671, 4.6], [.674, 2.4], [.684, .4]], dz = (v) => { const k = v * (dorsal.length - 1), i = Math.min(dorsal.length - 2, k | 0); return [lerp(dorsal[i][0], dorsal[i + 1][0], k - i), lerp(dorsal[i][1], dorsal[i + 1][1], k - i)]; };
  walk((v) => { const q = dz(v); return [q[0] * L, q[1], 0]; }, 0, 1, step * .98, (v) => { const q = dz(v); onBody(q[0], 0, { tint: ICE, base: 1.4, rim: 0, part: 3, two: 2 }, q[1], gap * .97); });
  // 3 knobs on the head
  for (const q of [-1, 1]) for (let i = 0; i < 6; i++) { onBody(.026 + i * .026, q * (30 + i * 1.5) * RAD, { tint: ICE, base: .95, rim: .3, part: 2 }, .8); if (i < 5) onBody(.03 + i * .028, q * (jaw(.03 + i * .028) + 13) * RAD, { tint: ICE, base: .85, rim: .3, part: 2 }, .8); }
  // 4 flippers: knobbed leading edge, plain trailing edge, a few lights inside
  for (const c of [0, 1]) {
    const knobs = Math.round(8 / Math.min(1.35, scale)), m = knobs * 3; // each knob is two lights out, one light in the notch
    for (let i = 0; i <= m; i++) { const r = lerp(.07, .955, i / m), up = i % 3 !== 0; onFin(c, r, flipLE(r) + (up ? .95 : -.55), { tint: ICE, base: up ? 1.45 : 1.0, rim: 0 }, gap * .9); }
    walk((r) => [r * FLIP, flipLE(r), 0], 1, .02, step, (r) => onFin(c, r, flipLE(r), { tint: ICE, base: 1.2, rim: 0 }));
    walk((r) => [r * FLIP, flipTE(r), 0], .985, .02, step * 1.05, (r) => onFin(c, r, flipTE(r), { tint: ICE, base: 1.05, rim: 0 }, gap * .97));
    for (const k of [.35, .67]) walk((r) => [r * FLIP, 0, 0], .05, .9, step * 1.3, (r) => onFin(c, r, lerp(flipTE(r), flipLE(r), k), { tint: mix(MID, COLD, .3), base: .42, rim: 0 }, gap * 1.2));
  }
  // 5 flukes: swept leading edge, notch, ragged trailing edge
  for (const c of [2, 3]) {
    const rag = Array.from({ length: 24 }, () => (R() - .5) * 1.5), flukeTE = (r) => { const k = r * 22, i = k | 0; return flukeTE0(r) + lerp(rag[i], rag[i + 1], k - i) * ss(.04, .15, r) * (1 - ss(.9, 1, r)); };
    walk((r) => [r * FLUKE, flukeLE(r), 0], 1, .17, step, (r) => onFin(c, r, flukeLE(r), { tint: ICE, base: 1.15, rim: 0 }));
    walk((r) => [r * FLUKE, flukeTE(r), 0], .97, .02, step, (r) => onFin(c, r, flukeTE(r), { tint: ICE, base: 1.05, rim: 0 }));
    for (const k of [.36, .68]) walk((r) => [r * FLUKE, lerp(flukeTE0(r), flukeLE(r), k), 0], .2, .88, step * 1.25, (r) => onFin(c, r, lerp(flukeTE0(r), flukeLE(r), k), { tint: mix(MID, COLD, .3), base: .42, rim: 0 }, gap * 1.15));
  }
  // 6 throat grooves, chin to navel, outer ones shorter
  const arcs = (s) => { const T = [0]; let q = surf(s, 0); for (let i = 1; i <= 90; i++) { const p = surf(s, i * PI / 90); T.push(T[i - 1] + Math.hypot(p[1] - q[1], p[2] - q[2])); q = p; } return T; };
  const cache = new Array(1001), arcT = (s) => { const k = Math.round(s * 1000); return cache[k] || (cache[k] = arcs(k / 1000)); };
  const phiAt = (s, d) => { const T = arcT(s); if (d >= T[90]) return PI; let i = 0; while (i < 89 && T[i + 1] < d) i++; return (i + (d - T[i]) / (T[i + 1] - T[i])) * PI / 90; };
  const arcOf = (s, p) => { const T = arcT(s), k = clamp(p / PI * 90, 0, 89.999), i = k | 0; return lerp(T[i], T[i + 1], k - i); };
  const throat = table([[0, 56], [.03, 70], [.08, 78], [.14, 76], [.20, 60], [.26, 58], [.34, 60], [.44, 52], [.57, 40]], 1); // half angle of the pleated field from the belly line
  const pairs = Math.round(7 / Math.min(1.35, scale)), endAt = (j) => .57 - .13 * (j / pairs) ** 2;
  for (let j = 0; j <= pairs; j++) for (const q of j ? [-1, 1] : [1]) {
    const at = (s) => { const T = arcT(s)[90], half = T - arcOf(s, PI - throat(s) * RAD); return q * phiAt(s, T - half * j / pairs); };
    walk((s) => surf(s, at(s)), .010 + .0015 * (j & 1), endAt(j), tight * 1.02, (s) => onBody(s, at(s), { tint: mix(WARM, [.72, .84, 1], ss(.34, .58, s) * .85), base: lerp(.78, .5, ss(.3, .57, s)), rim: .2, part: 1 }, 0, tight));
  }
  // 7 skin: even staggered rows parallel to the back. The row gap is solved so the count comes out right.
  const lines = recs.length, wantSpray = Math.round(n * .12), want = n - wantSpray - lines;
  const skin = (e, put) => { let count = 0, row = 0; for (let s = .012; s < .965; s += e * .866 / L, row++) { const T = arcT(s)[90], edge = arcOf(s, PI - throat(s) * RAD); for (let d = e * (row & 1 ? 1 : .5); d < T - e * .25; d += e) if (d < edge - e * .5 || s > endAt((T - d) / (T - edge) * pairs) + .008) for (const q of [-1, 1]) if (put(s, q * phiAt(s, d), d / T)) count++; } return count; };
  let lo = gap * .93, hi = gap * 4; for (let i = 0; i < 12; i++) { const e = (lo + hi) / 2, c = skin(e, (s, p) => { const q = surf(s, p); return free(q[0], q[1], q[2], gap * .92); }); if (c > want) lo = e; else hi = e; if (tick()) { yield; y0 = performance.now(); } }
  skin(hi, (s, p, d) => onBody(s, p, { tint: mix(DEEP, MID, ss(.45, .85, d) * .8), base: .40, rim: 1.0 }, 0, gap * .92));
  const bodyCount = Math.min(recs.length, n); recs.length = bodyCount;

  // ---- flat arrays for the pose loop
  const m = bodyCount, tint = new Float32Array(n * 3), part = new Uint8Array(n).fill(6), node = new Uint16Array(m), dat = new Float32Array(m * 10);
  recs.forEach((r, i) => { tint.set(r.tint, i * 3); part[i] = r.part; node[i] = r.node * S; dat.set([r.f, r.a, r.b, r.nu, r.nv, r.nw, r.two, r.base, r.rim, r.s], i * 10); });
  for (let i = m; i < n; i++) tint.set([.62 + .1 * R(), .82 + .06 * R(), 1], i * 3);
  const F = new Float64Array(NODES * S), K = new Float64Array(NAMES.length), SP = splines(), girth = new Float64Array(KB), hull = new Float64Array(KB);
  for (let i = 0; i < KB; i++) { const s = i / (KB - 1); hull[i] = Math.min(wide(s), (back(s) + belly(s)) / 2) * L; }
  const CMID = [], CRAD = []; for (let j = 0; j < KC; j++) { const r = j / (KC - 1); CMID.push((flipLE(r) + flipTE(r)) / 2); CRAD.push((flipLE(r) - flipTE(r)) / 2 + 1.2); }
  const ID = Object.fromEntries(NAMES.map((k, i) => [k, i]));

  function frames(t, u) {
    for (let i = 0; i < K.length; i++) K[i] = evalSpline(SP[i], u);
    const br = .35 * Math.sin(t * .83), sway = Math.sin(t * .41), sway2 = Math.sin(t * .53 + 1.3);
    const pitch = K[ID.pitch] + .5 * sway, front = K[ID.front] + 1.1 * sway2, rear = K[ID.rear] - 1.0 * sway, yaw = K[ID.yaw], roll = K[ID.roll] + 1.0 * sway2, twist = K[ID.twist];
    // frame directions
    for (let i = 0; i < KB; i++) {
      const s = i / (KB - 1), x = s < SA ? (SA - s) / SA : (s - SA) / (1 - SA), g = x * (.35 + .65 * x), th = (pitch + (s < SA ? front : rear) * g) * RAD, ps = yaw * RAD, ro = (roll + twist * (s - SA) / (1 - SA)) * RAD, o = i * S;
      const ct = Math.cos(th), st = Math.sin(th), cp = Math.cos(ps), sp = Math.sin(ps), cr = Math.cos(ro), sr = Math.sin(ro);
      const ax = -ct * cp, ay = st, az = ct * sp, ux = st * cp, uy = ct, uz = -st * sp, rx = ay * uz - az * uy, ry = az * ux - ax * uz, rz = ax * uy - ay * ux;
      F[o + 3] = ux * cr + rx * sr; F[o + 4] = uy * cr + ry * sr; F[o + 5] = uz * cr + rz * sr;
      F[o + 6] = rx * cr - ux * sr; F[o + 7] = ry * cr - uy * sr; F[o + 8] = rz * cr - uz * sr; F[o + 9] = ax; F[o + 10] = ay; F[o + 11] = az;
      girth[i] = 1 + (.012 * Math.sin(t * .83 - s * 5)) * (1 - ss(.55, .9, s));
    }
    // integrate positions both ways from the anchor
    const ia = Math.round(SA * (KB - 1)), h = L / (KB - 1) / 2; let o = ia * S; F[o] = K[ID.ax]; F[o + 1] = K[ID.ay] + br; F[o + 2] = K[ID.az];
    for (let i = ia + 1; i < KB; i++) { const a = i * S, b = a - S; for (let c = 0; c < 3; c++) F[a + c] = F[b + c] - (F[a + 9 + c] + F[b + 9 + c]) * h; }
    for (let i = ia - 1; i >= 0; i--) { const a = i * S, b = a + S; for (let c = 0; c < 3; c++) F[a + c] = F[b + c] + (F[a + 9 + c] + F[b + 9 + c]) * h; }
    chain(0, .30, -.040 * L, -.120 * L, -1, FLIP, K[ID.pSweep] + 2.0 * sway, K[ID.pLift] + 2.5 * sway2, K[ID.pFlex] + 4 * Math.sin(t * .47 + .6), 30, 0);
    chain(1, .30, -.040 * L, .120 * L, 1, FLIP, K[ID.sSweep] + 2.0 * sway2, K[ID.sLift] - 2.5 * sway, K[ID.sFlex] + 4 * Math.sin(t * .43 + 2), 30, 0);
    chain(2, .965, 0, 0, -1, FLUKE, 0, 0, K[ID.droop] + 2 * sway, 0, K[ID.fluke] + 2 * sway2);
    chain(3, .965, 0, 0, 1, FLUKE, 0, 0, K[ID.droop] + 2 * sway, 0, K[ID.fluke] + 2 * sway2);
  }
  // span leaves the body sideways (side), swept back, lifted toward the back, bending more toward the tip
  function chain(c, s, a, b, side, span, sweep, lift, flex, curl, tilt) {
    const k = s * (KB - 1), i = k | 0, f = k - i, p = i * S, q = p + S, g = (j) => F[p + j] * (1 - f) + F[q + j] * f;
    const nx = g(3), ny = g(4), nz = g(5), rx = g(6), ry = g(7), rz = g(8), ct = Math.cos(tilt * RAD), st = Math.sin(tilt * RAD);
    const ax = g(9) * ct + nx * st, ay = g(10) * ct + ny * st, az = g(11) * ct + nz * st, ux = nx * ct - g(9) * st, uy = ny * ct - g(10) * st, uz = nz * ct - g(11) * st;
    let x = g(0) + nx * a + rx * b, y = g(1) + ny * a + ry * b, z = g(2) + nz * a + rz * b, px = 0, py = 0, pz = 0; const h = span / (KC - 1);
    for (let j = 0; j < KC; j++) {
      const w = j / (KC - 1), sw = (sweep + curl * w * w) * RAD, li = (lift + flex * w * w) * RAD, cs = Math.cos(sw), sn = Math.sin(sw), cl = Math.cos(li) * side, sl = Math.sin(li);
      const ox = rx * cl + ux * sl, oy = ry * cl + uy * sl, oz = rz * cl + uz * sl, ex = ox * cs - ax * sn, ey = oy * cs - ay * sn, ez = oz * cs - az * sn, cx = ax * cs + ox * sn, cy = ay * cs + oy * sn, cz = az * cs + oz * sn;
      if (j) { x += (ex + px) * h / 2; y += (ey + py) * h / 2; z += (ez + pz) * h / 2; } px = ex; py = ey; pz = ez;
      const o = (KB + c * KC + j) * S; F[o] = x; F[o + 1] = y; F[o + 2] = z; F[o + 3] = cx; F[o + 4] = cy; F[o + 5] = cz; F[o + 6] = ey * cz - ez * cy; F[o + 7] = ez * cx - ex * cz; F[o + 8] = ex * cy - ey * cx; F[o + 9] = ex; F[o + 10] = ey; F[o + 11] = ez;
    }
  }

  // 0 when the body stands between the eye and a fin light
  function behind(x, y, z, ex, ey, ez) {
    let dx = x - ex, dy = y - ey, dz = z - ez, k = 1; const len = Math.sqrt(dx * dx + dy * dy + dz * dz); dx /= len; dy /= len; dz /= len;
    for (let i = 2; i < KB - 4; i += 2) { const o = i * S, cx = F[o] - ex, cy = F[o + 1] - ey, cz = F[o + 2] - ez, a = cx * dx + cy * dy + cz * dz; if (a > len - hull[i] * .35) continue; const q = cx * cx + cy * cy + cz * cz - a * a, r = hull[i]; if (q < r * r) k = Math.min(k, ss(.80, .98, Math.sqrt(q) / r)); if (k === 0) return 0; }
    return k;
  }

  // body point i before the water is taken into account: q = [x, y, z, nx, ny, nz]
  const q = new Float64Array(6);
  function raw(i) {
    const d = i * 10, o = node[i], p = o + S, f = dat[d], e = 1 - f, br = o < KB * S ? girth[o / S] : 1, a = dat[d + 1] * br, b = dat[d + 2] * br, nu = dat[d + 3], nv = dat[d + 4], nw = dat[d + 5];
    const ux = F[o + 3] * e + F[p + 3] * f, uy = F[o + 4] * e + F[p + 4] * f, uz = F[o + 5] * e + F[p + 5] * f, vx = F[o + 6] * e + F[p + 6] * f, vy = F[o + 7] * e + F[p + 7] * f, vz = F[o + 8] * e + F[p + 8] * f;
    q[0] = F[o] * e + F[p] * f + ux * a + vx * b; q[1] = F[o + 1] * e + F[p + 1] * f + uy * a + vy * b; q[2] = F[o + 2] * e + F[p + 2] * f + uz * a + vz * b;
    q[3] = ux * nu + vx * nv + F[o + 9] * nw; q[4] = uy * nu + vy * nv + F[o + 10] * nw; q[5] = uz * nu + vz * nv + F[o + 11] * nw;
  }

  // ---- crossing the surface. A drone cannot come up through the water, so while its body point is below the surface the
  // machine flies dark, low over the water, straight in toward the place where the point will come up. There it turns the
  // corner on an arc of radius v^2/a and joins the body. The skin is peeled off a flat sheet, so spacing survives the turn.
  // After the fall the skin settles as a flat pillow, underside low, upper side one layer above it, fins on top.
  // per light: u up, x, z, outward x, z, radius | u down, rest x, z, height, u length of the drift there, radius
  const W = 12, way = new Float32Array(m * W), STEPS = 120, prev = new Float32Array(m), px = new Float32Array(m), pz = new Float32Array(m), up6 = new Float32Array(m * 6);
  way.fill(-1); const top = new Float32Array(m).fill(-1e3), high = new Float32Array(m * 2);
  const axis = [0, 0, 0]; // where the spine passes the surface now
  const findAxis = () => { let best = 1e9; for (let i = 0; i < KB; i++) { const o = i * S, d = Math.abs(F[o + 1] - 2.5); if (d < best) { best = d; axis[0] = F[o]; axis[2] = F[o + 2]; } } };
  for (let k = 0; k <= STEPS; k++) {
    const u = k / STEPS; frames(0, u); findAxis();
    for (let i = 0; i < m; i++) {
      raw(i); const o = i * W, c = i * 6, y = q[1], v = Math.abs(y - prev[i]) * STEPS / SECONDS, rad = clamp(v * v / 4.2, 7, 27); if (y > top[i]) { top[i] = y; high[i * 2] = q[0]; high[i * 2 + 1] = q[2]; }
      if (k && prev[i] < 2.5 && y >= 2.5) {
        const two = dat[i * 10 + 6], flip = two === 1 && (F[node[i] + 8] < 0) !== (recs[i].part === 4) ? -1 : 1, ox = two === 2 ? q[0] - axis[0] : q[3] * flip, oz = two === 2 ? q[2] - axis[2] : q[5] * flip, l = Math.hypot(ox, oz) || 1;
        const g = (2.5 - prev[i]) / (y - prev[i]); up6[c] = u - (1 - g) / STEPS; up6[c + 1] = lerp(px[i], q[0], g); up6[c + 2] = lerp(pz[i], q[2], g); up6[c + 3] = ox / l; up6[c + 4] = oz / l; up6[c + 5] = rad;
      } else if (up6[c] && ((prev[i] >= 2.5 && y < 2.5) || (k === STEPS && y >= 2.5)) && u - up6[c] > way[o + 6] - way[o]) { // keep the longest stay above water
        for (let e = 0; e < 6; e++) way[o + e] = up6[c + e]; const g = y < 2.5 ? (2.5 - prev[i]) / (y - prev[i]) : 1; way[o + 6] = u - (1 - g) / STEPS; way[o + 7] = lerp(px[i], q[0], g); way[o + 8] = lerp(pz[i], q[2], g); way[o + 11] = recs[i].s > .62 ? Math.max(15, rad) : rad;
      }
      prev[i] = y; px[i] = q[0]; pz[i] = q[2];
    }
    if ((k & 7) === 7 && tick()) { yield; y0 = performance.now(); }
  }
  {
    let sx = 0, cx = 0; for (let i = 0; i < m; i++) if (way[i * W + 6] > 0 && recs[i].s > .6) { sx += way[i * W + 7] - recs[i].s * L * 1.02; cx++; }
    const x0 = sx / cx;
    for (let i = 0; i < m; i++) {
      const o = i * W, r = recs[i]; if (way[o] < 0) { way[o] = .5; way[o + 1] = high[i * 2]; way[o + 2] = high[i * 2 + 1]; way[o + 3] = 0; way[o + 4] = 1; way[o + 5] = 8; } const never = way[o + 6] < 0; if (never) { way[o + 6] = 1; way[o + 7] = way[o + 1]; way[o + 8] = way[o + 2]; way[o + 11] = 8; }
      let x = x0 + r.s * L * 1.02, z, y = 2.5; const fx = way[o + 7], fz = way[o + 8];
      if (r.part === 4) { x = x0 + .3 * L + r.r * FLIP; z = (r.node >= KB + KC ? -1 : 1) * (15 + r.a); y = 7; }
      else if (r.part === 5) { x = x0 + .965 * L * 1.02 - r.a; z = (r.node >= KB + 3 * KC ? -1 : 1) * r.r * FLUKE; y = 7; }
      else { const phi = Math.atan2(r.b, r.a), P0 = -PI / 2; let al = phi - P0; al = Math.atan2(Math.sin(al), Math.cos(al)); if (Math.abs(al) > PI / 2) al = Math.sign(al) * PI - al; y = r.b < 0 ? 4.8 : 2.5; z = -Math.sign(r.a || 1) * Math.abs(arcOf(r.s, Math.abs(phi)) - arcOf(r.s, PI / 2)); }
      way[o + 7] = x; way[o + 8] = z - 292; way[o + 9] = y; way[o + 10] = Math.max(3.5, Math.sqrt(6 * Math.hypot(x - fx, z - 292 - fz) / 3.2)) / SECONDS;
    }
  }

  // ---- spray: jets drawn as curved strokes. Every light keeps its own column, a jet is a row of columns pointing away
  // from the body, so the rows never cross and the stroke stands up out of the water, leans out and sinks back.
  const JK = 13, JS = 15, ns = n - m, col = new Float32Array(ns * JS), CX = 48, CZ = -302, sg = 1.9 * Math.min(1.4, scale);
  {
    frames(0, .8); const jets = Math.ceil(ns / JK), halfN = [Math.ceil(jets / 2), jets >> 1]; let j = 0;
    for (const back of [0, 1]) for (let e = 0; e < halfN[back]; e++) {
      const sgn = back ? -1 : 1, v = (e + .5) / halfN[back], g0 = (back ? 44 : 106) / 180, g1 = g0 + 30 / 180, a1 = (1 - v) * (1 - g1 + g0), a = PI * (a1 < g0 ? a1 : a1 + g1 - g0), x = lerp(-122, 33, v), odd = (e + back) & 1, right = v > .52, fan = Math.sin((v - .42) * 2.1) * 1.15, fx = Math.sin(fan), fz = Math.cos(fan);
      let near = 1e9, zc = -292; for (let k = 0; k < KB; k++) { const d = Math.abs(F[k * S] - x); if (d < near) { near = d; zc = F[k * S + 2]; } }
      const H1 = odd ? 15 : 23, H2 = (12 + 24 * Math.exp(-(((v - .36) / .30) ** 2))) * (odd ? .78 : 1), jr = R() * .008;
      for (let k = 0; k < JK && j < ns; k++, j++) {
        const f = (k + .5) / JK, h = 1 - (1 - f) ** 1.9, r = 35 + k * sg, c = Math.cos(a), q = Math.sin(a);
        col.set([CX + c * r, CZ + sgn * q * r, (odd ? .14 : .07) + jr + .02 * f, H1 * h + 1.5, x + fx * k * sg, zc + sgn * (27 + fz * k * sg), .748 + .035 * Math.abs(v - .3) + jr + .028 * f, H2 * h + 1.5, right ? .595 : .33 + .05 * v, .8 + .5 * f, R() * 6.28, right ? [.40, .47, .435][e % 3] + jr + .018 * f : 0, right ? (11 + 5 * (e & 1)) * h + 1 : 0, right ? CX - 1 + Math.cos(2 * a) * (19 + k * sg) : CX + c * r, right ? CZ + 1 + sgn * Math.sin(2 * a) * (19 + k * sg) : CZ + sgn * q * r], j * JS);
      }
    }
  }
  const d_floor = new Float32Array(m);
  const spanZ = new Float32Array(m); recs.forEach((r, i) => { if (r.part === 5) spanZ[i] = (r.node >= KB + 3 * KC ? 1 : -1) * r.r * FLUKE; });
  const peel = new Float32Array(m); // sheet laid out a little faster where the body narrows, so rows do not close up
  for (let i = 0; i < m; i++) {
    const r = recs[i]; d_floor[i] = r.two ? 4.8 : 2.5; peel[i] = 1.1; if (r.part > 3) continue;
    const phi = Math.atan2(r.b / wide(r.s), r.a / (r.a > 0 ? back(r.s) : belly(r.s))), p = surf(r.s, phi), g = surf(Math.min(1, r.s + .012), phi); peel[i] = clamp(1.10 + 1.6 * (Math.hypot(p[1], p[2]) - Math.hypot(g[1], g[2])) / (g[0] - p[0]) * -1, 1.0, 1.55);
  }
  const HOP = [3, 12, 7], hopTime = (H) => Math.sqrt(19.74 * H / 5.2) / SECONDS, FL = 7.2; // sine-squared hop that peaks at 5.2 m/s2
  const cover = new Float64Array(2 * KC * 5); // near flippers as discs seen from the eye: direction, cos of angular radius, distance

  // A machine whose place is still under the surface keeps a low lamp on, turned to the water: a long glow that gathers where the whale will
  // come up, and the shape of it lying there after the fall. Written as a negative light, so show.js can give it the colour of deep water.
  const under = (x, z, u) => { const a = (x - 52) / 92, b = (z + 301) / 46, up = 1 - ss(.30, .46, u), e = a * a + b * b; return -Math.max(e < 6 ? .34 * Math.exp(-e) * up : 0, 0) * (n < 3000 ? 1.7 : 1); };

  // ---- the fall: the body becomes its own splash. From the belly up, each machine leaves the body as it nears the water and climbs to a place in a crown
  // around the landing: columns that lean outward, lights dense at the rim, drawn together into points. Every leg is long enough for its distance.
  // cr: base x, z, lean x, z, height, start second, seconds, brightness, phase
  const CW = 9, cr = new Float32Array(n * CW), foam = new Float32Array(n), spray = new Float32Array(n * 3), HX = -32, HZ = -292, IMPACT = 39.6;
  function crown() {
    const at = [new Float32Array(n * 3), new Float32Array(n * 3)], g = new Float32Array(n), e = [-60, 3, -110]; plain(0, .775, at[0], g, e); plain(0, .82, at[1], g, e);
    const A = n < 3000 ? 50 : 84, B = 38, cols = Math.round((n < 3000 ? 279 : 398) / (3.05 * scale)), th = new Float32Array(n), low = Array.from({ length: n }, (_, i) => i), rank = new Float32Array(n), S0 = at[0];
    low.sort((a, b) => S0[a * 3 + 1] - S0[b * 3 + 1]).forEach((i, k) => { rank[i] = k / n; }); for (let i = 0; i < n; i++) th[i] = Math.atan2((S0[i * 3 + 2] - HZ) / 24, (S0[i * 3] - HX) / 95);
    const order = low.slice().sort((a, b) => th[a] - th[b]), POINTS = 15, turn = TAU / POINTS, jet = Array.from({ length: POINTS }, () => [(R() - .5) * .5, R(), R()]);
    // columns are equally spaced along the ellipse, not in angle
    const arc = [0]; for (let i = 1; i <= 720; i++) { const a = (i / 720) * TAU - PI, b = a - TAU / 720; arc.push(arc[i - 1] + Math.hypot(A * (Math.cos(a) - Math.cos(b)), B * (Math.sin(a) - Math.sin(b)))); }
    for (let c = 0, q = 0; c < cols; c++) {
      const end = Math.round(((c + 1) * n) / cols), col = order.slice(q, end).sort((a, b) => rank[b] - rank[a]); q = end; const want = ((c + .5) / cols) * arc[720]; let k = 0; while (k < 719 && arc[k + 1] < want) k++; const a = ((k + (want - arc[k]) / (arc[k + 1] - arc[k])) / 720) * TAU - PI;
      let near = 0, off = 9; for (let q = 0; q < POINTS; q++) { let d = a / turn - (q + jet[q][0]) + POINTS; d = ((d + POINTS / 2) % POINTS) - POINTS / 2; if (Math.abs(d) < Math.abs(off)) { off = d; near = q; } }
      const wide = .24 + .14 * jet[near][2], tip = Math.exp(-((off / wide) ** 2)), back = .5 - .5 * Math.sin(a), H = 34 + 10 * back + 5 * Math.sin(a * 7 + 1) + (20 + 42 * jet[near][1]) * tip;
      col.forEach((i, r) => { const f = (r + .5) / col.length, h = H * (1 - (1 - f) ** 1.18), l = h / 80, wall = r & 1 ? -3.4 : 0, aa = a - clamp(off, -.6, .6) * turn * .62 * Math.min(1, l * l * 1.7) * Math.exp(-((off / .42) ** 4)), out = 5 + h * .34 + 20 * l * l, ex = Math.cos(aa), ez = Math.sin(aa), o = i * CW;
        const x = HX + ex * (A + out + wall), z = HZ + ez * (B + out + wall), loose = r === col.length - 1 ? 9 * R() + 7 * tip : r === col.length - 2 ? 4 * R() : 0, y = 3.2 + h + loose, d = Math.hypot(x - S0[i * 3], y - S0[i * 3 + 1], z - S0[i * 3 + 2]);
        for (let q = 0, k = ss(.25, .95, f); q < 3; q++) spray[i * 3 + q] = lerp([.13, .40, 1][q], [.84, .94, 1][q], k);
        cr.set([x, z, ex, ez, y, IMPACT + 6 * rank[i] ** .8 + .5 * R(), clamp(Math.sqrt(5.77 * d / 3.5), 6, 12.5), .55 + .75 * f ** 3 + (r === col.length - 1 ? .5 * tip : 0), R() * TAU], o); });
    }
  }
  const TAU = PI * 2;
  function pose(t, u, P, G, eye) {
    plain(t, u, P, G, eye); const s = u * SECONDS, spill = ss(DONE, DONE + 9, s); foam.fill(0); if (s < IMPACT) return;
    for (let i = 0, o = 0, j = 0; i < n; i++, o += CW, j += 3) {
      const x = (s - cr[o + 5]) / cr[o + 6]; if (x <= 0) continue; const k = x >= 1 ? 1 : x * x * x * (x * (6 * x - 15) + 10), h = cr[o + 4], sw = Math.sin(t * .9 + cr[o + 8] * .25 + cr[o] * .05), up = h * (1 + .03 * sw) * (1 - .55 * spill), go = spill * (6 + h * .30) + .6 * sw;
      P[j] += (cr[o] + cr[o + 2] * go - P[j]) * k; P[j + 1] += (Math.max(3, up) - P[j + 1]) * k; P[j + 2] += (cr[o + 1] + cr[o + 3] * go - P[j + 2]) * k;
      const c = ss(.02, .30, x); foam[i] = ss(.05, .45, x); const g0 = Math.max(0, G[i]); G[i] = g0 + (cr[o + 7] * (.93 + .14 * Math.sin(t * 2.3 + cr[o + 8])) - g0) * c;
    }
  }
  function plain(t, u, P, G, eye) {
    frames(t, u);
    const ex = eye[0], ey = eye[1], ez = eye[2];
    for (let c = 0, k = 0; c < 2; c++) for (let j = 0; j < KC; j++, k += 5) { const o = (KB + c * KC + j) * S, r = j / (KC - 1), mid = CMID[j], dx = F[o] + F[o + 3] * mid - ex, dy = F[o + 1] + F[o + 4] * mid - ey, dz = F[o + 2] + F[o + 5] * mid - ez, l = Math.sqrt(dx * dx + dy * dy + dz * dz), a = CRAD[j] / l; cover[k] = -dx / l; cover[k + 1] = -dy / l; cover[k + 2] = -dz / l; cover[k + 3] = 1 - a * a / 2; cover[k + 4] = l; }
    for (let i = 0, d = 0, j = 0, o = 0; i < m; i++, d += 10, j += 3, o += W) {
      raw(i); let x = q[0], y = q[1], z = q[2]; const by = y, um = (way[o] + way[o + 6]) * .5, hw = clamp((way[o + 6] - way[o]) * .45, .04, .11); let w = ss(um - hw, um + hw, u), rho = way[o + 5] * (1 - w) + way[o + 11] * w, b0 = 2.5 - .5708 * rho;
      const tail = part[i] === 5; if (tail) { const g = ss(.50, .64, u), e = (KB - 1) * S; w = ss(way[o + 6] - .07, way[o + 6], u); rho = 12; b0 = 2.5 - .5708 * rho; x = lerp(F[e] - dat[d + 1], x, g); z = lerp(F[e + 2] - spanZ[i], z, g); }
      const f0 = d_floor[i], fl = f0 + (way[o + 9] - f0) * w; b0 += fl - 2.5;
      if (by < fl + rho) {
        let out; if (by <= b0) { y = fl; const e = b0 - by; out = rho + e + .12 * e * e / (e + 25); } else { const a = (by - b0) / rho; y = fl + rho * (1 - Math.cos(a)); out = rho * (1 - Math.sin(a)); }
        if (w < 1 && !tail) { const e = (1 - ss(b0 - 10, 2.5 + Math.max(5, rho * .6), by)) * (1 - w); x += (way[o + 1] - x) * e + way[o + 3] * out * peel[i] * (1 - w); z += (way[o + 2] - z) * e + way[o + 4] * out * peel[i] * (1 - w); }
      }
      if (w > 0) { const e = ss(-.5, .5, (u - way[o + 6]) / way[o + 10]) * w; x += (way[o + 7] - x) * e; z += (way[o + 8] - z) * e; }
      P[j] = x; P[j + 1] = y; P[j + 2] = z;
      if (by < 0 || (!tail && (u < way[o] - .02 || u > way[o + 6] + .02))) { G[i] = under(x, z, u); continue; }
      const squeeze = w > 0 && by < fl + rho ? lerp(1, ss(.5, .85, Math.sin(Math.max(0, (by - b0) / rho))), w) : 1; if (squeeze === 0) { G[i] = under(x, z, u); continue; }
      let wx = ex - x, wy = ey - y, wz = ez - z, g = dat[d + 7]; const len = Math.sqrt(wx * wx + wy * wy + wz * wz), two = dat[d + 6]; wx /= len; wy /= len; wz /= len;
      const nx = q[3], ny = q[4], nz = q[5], c = nx * wx + ny * wy + nz * wz;
      if (two === 0) {
        const rim = c < 0 ? 1 : (1 - c) * (1 - c), key = nx * -.55 + ny * .55 + nz * .63; g = (g * (key > 0 ? .30 + .85 * key : .30) + dat[d + 8] * rim * rim) * ss(-.14, .05, c);
        if (g > .02) for (let k = 0; k < cover.length; k += 5) if (cover[k] * wx + cover[k + 1] * wy + cover[k + 2] * wz > cover[k + 3] && cover[k + 4] < len) { g *= .12; break; }
      } else if (two === 2) { const p = node[i]; g *= ss(-.25, .1, F[p + 3] * wx + F[p + 4] * wy + F[p + 5] * wz); } else g *= behind(x, y, z, ex, ey, ez);
      g *= ss(0, 7, by) * squeeze; G[i] = g > 1.6 ? 1.6 : g;
    }
    // spray: two hops round the breach, a dark flight along the water, one tall hop where the body lands
    for (let i = m, c = 0; i < n; i++, c += JS) {
      const j = i * 3, move = ss(0, 1, (u - col[c + 8]) / (.755 - col[c + 8])), ph = col[c + 10]; let y = FL, g = 0;
      for (let h = 0; h < 3; h += 2) { const H = col[c + HOP[h]], a = H ? (u - col[c + HOP[h] - 1]) / hopTime(H) : 0; if (a > 0 && a < 1) { const s = Math.sin(PI * a); y += H * s * s; g = ss(.05, .25, a) * (1 - ss(.5, .95, a)); } }
      const mid = ss(.29, .425, u); P[j] = lerp(lerp(col[c], col[c + 13], mid), col[c + 4], move); P[j + 1] = y + .3 * Math.sin(t * 1.1 + ph); P[j + 2] = lerp(lerp(col[c + 1], col[c + 14], mid), col[c + 5], move); g *= col[c + 9] * (.95 + .12 * Math.sin(t * 2.1 + ph)); G[i] = g > .03 ? g : under(P[j], P[j + 2], u);
    }
  }
  { // parked fin machines: raise one of any pair that would sit too close while dark
    const P = new Float32Array(n * 3), G = new Float32Array(n), fins = []; for (let i = 0; i < m; i++) if (recs[i].two) fins.push(i);
    for (let pass = 0; pass < 2; pass++) for (let k = 0; k < 26; k++) { pose(0, k < 14 ? k * .022 : .3 + (k - 14) * .05, P, G, [0, 3, 10]); for (let a = 0; a < fins.length; a++) for (let b = a + 1; b < fins.length; b++) { const i = fins[a] * 3, j = fins[b] * 3; if (Math.max(0, G[fins[a]]) + Math.max(0, G[fins[b]]) > 0 || (P[i] - P[j]) ** 2 + (P[i + 1] - P[j + 1]) ** 2 + (P[i + 2] - P[j + 2]) ** 2 > 2.9) continue; const up = d_floor[fins[b]] <= d_floor[fins[a]] ? fins[b] : fins[a]; if (d_floor[up] < 11) { d_floor[up] += 2.05; P[up * 3 + 1] += 2.05; } } if (tick()) { yield; y0 = performance.now(); } }
  }
  if (tick()) { yield; y0 = performance.now(); }
  crown();
  // where to look: a slow point near the middle of the lit part, for a camera that has to pan (narrow screens)
  const focus = (u, out = [0, 0, 0]) => { out[0] = evalSpline(SP[ID.ax], u); out[1] = Math.max(24, evalSpline(SP[ID.ay], u)); out[2] = evalSpline(SP[ID.az], u); return out; };
  return { name: 'whale', count: n, size: [270, 150, 120], loop: 0, seconds: SECONDS, tint, foam, spray, part, pose, focus, stats: { lines, skin: bodyCount - lines, spray: n - bodyCount, rowGap: hi } };
}
export function build(n, seed = 1) { const it = buildSteps(n, seed); let r = it.next(); while (!r.done) r = it.next(); return r.value; }

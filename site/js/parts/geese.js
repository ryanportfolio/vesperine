// Geese: a skein of greylag geese drawn by n drones, one light each.
// Each bird is modelled in life-size metres (span 1.64 m, length 0.85 m), scaled up, and flown by a skeleton:
// shoulder, wrist, feather load, twist. Lights sit on outlines and feather lines first, then fill between them.
// build(n, seed, {birds, tall}) -> {name, count, size, loop, seconds, tint, pose(t, u, P, G, eye), birds, bird, kind, side}
// bird[i] = which goose, kind[i] = 0 body, 1 near (right) wing, 2 far wing. tall = the portrait skein, on by itself below 2600 lights.
import { rng } from './gl.js';

const { sin, cos, PI, max, min, hypot, sqrt, exp, abs, floor, round } = Math;
const TAU = PI * 2, SPAN = 1.64, DMIN = 1.74, DBEAT = 1.67, EYE0 = [0, 3, 10];
const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;

// ---------- anatomy, life-size metres, x forward, y up, z to the bird's right, origin between the shoulders ----------
// body: x, centre y, half height, half width
const BODY = [
  [.494, .030, .005, .005], [.466, .034, .013, .011], [.436, .040, .023, .018], [.418, .046, .034, .027], [.388, .050, .040, .033], [.356, .046, .034, .030],
  [.318, .037, .026, .025], [.260, .027, .0275, .0265], [.205, .018, .032, .031], [.155, .009, .042, .040], [.110, .000, .058, .055], [.060, -.008, .072, .069],
  [.000, -.013, .080, .078], [-.070, -.012, .078, .077], [-.140, -.003, .064, .065], [-.200, .008, .046, .051], [-.250, .016, .029, .041], [-.285, .020, .014, .034],
];
const ROOT = { y: .028, z: .050 }, X0 = .10, SMAX = .80, WRIST = .33;
// wing in the plane, stretched flat: s from the shoulder outward, x forward
const LEAD = [[0, .098], [.10, .104], [.20, .126], [.29, .150], [WRIST, .154], [.40, .148], [.48, .134], [.58, .116], [.66, .100], [.755, .080]];
const TRAIL = [[0, -.140], [.08, -.136], [.18, -.124], [.28, -.114], [.38, -.112], [.44, -.112], [.54, -.110]];
// primaries 1..10: base on the hand, tip
const PRIM = [[.440, -.112], [.490, -.115], [.540, -.113], [.592, -.106], [.644, -.091], [.692, -.067], [.734, -.036], [.766, .001], [.780, .041], [.756, .082]]
  .map((t, i) => ({ b: [mix(.34, .485, i / 9), mix(.118, .118, i / 9)], t, i }));
const SEC = Array.from({ length: 13 }, (_, i) => { const k = i / 12, s = mix(.045, .400, k); return { b: [mix(.05, .345, k), mix(.075, .112, k)], t: [s, line(TRAIL, s)], i }; });

function line(tab, s) { let i = 0; while (i < tab.length - 2 && tab[i + 1][0] < s) i++; const a = tab[i], b = tab[i + 1]; return mix(a[1], b[1], (s - a[0]) / (b[0] - a[0])); }
function station(x) { // smooth curve through the stations
  let i = 1; while (i < BODY.length - 2 && BODY[i][0] > x) i++;
  const p0 = BODY[max(0, i - 2)], p1 = BODY[i - 1], p2 = BODY[i], p3 = BODY[min(BODY.length - 1, i + 1)], t = clamp((p1[0] - x) / (p1[0] - p2[0]));
  return [1, 2, 3].map((k) => { const m1 = (p2[k] - p0[k]) / (p0[0] - p2[0] || 1) * (p1[0] - p2[0]), m2 = (p3[k] - p1[k]) / (p1[0] - p3[0] || 1) * (p1[0] - p2[0]); const t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * p1[k] + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * p2[k] + (t3 - t2) * m2; });
}
const BT = Array.from({ length: 401 }, (_, i) => station(mix(-.285, .494, i / 400)));
function body(x) { const f = clamp((x + .285) / .779) * 399.99, i = floor(f), a = BT[i], b = BT[i + 1], t = f - i; return [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)]; }
const skin = (x, a) => { const [c, h, w] = body(x); return [x, c + h * sin(a), w * cos(a)]; };
function skinN(x, a) { const e = .004, p = skin(x + e, a), q = skin(x - e, a), r = skin(x, a + .02), s = skin(x, a - .02), A = [p[0] - q[0], p[1] - q[1], p[2] - q[2]], B = [r[0] - s[0], r[1] - s[1], r[2] - s[2]]; const n = [A[1] * B[2] - A[2] * B[1], A[2] * B[0] - A[0] * B[2], A[0] * B[1] - A[1] * B[0]], l = hypot(...n) || 1; const g = n[1] * sin(a) + n[2] * cos(a) < 0 ? -1 / l : 1 / l; return [n[0] * g, n[1] * g, n[2] * g]; }

// ---------- skein: x, y, z from the skein centre, span, phase (cycles behind the leader) ----------
const SKEINS = {
  5: [[84, -4, 22, 90, 0], [14, 28, 34, 90, .19], [-68, 52, 46, 90, .41], [30, -48, -44, 90, .27], [-52, -40, -70, 90, .52]],
  7: [[96, -8, 22, 90, 0], [32, 22, 34, 90, .17], [-34, 41, 44, 89, .36], [-101, 54, 48, 88, .53], [50, -50, -30, 90, .23], [-22, -49, -54, 90, .45], [-99, -19, -82, 90, .66]],
  9: [[104, -8, 24, 80, 0], [56, 18, 36, 79, .16], [4, 38, 44, 78, .33], [-50, 54, 50, 77, .48], [-106, 66, 56, 77, .66], [62, -46, -34, 79, .21], [6, -46, -58, 79, .40], [-52, -40, -80, 78, .58], [-110, -30, -100, 78, .77]],
};
const TALL = { 3: [[20, -30, 14, 90, 0], [-16, 34, 30, 88, .22], [-12, -84, -40, 90, .38]], 5: [[31, -16, 16, 70, 0], [-2, 29, 22, 69, .19], [-35, 73, 26, 68, .4], [9, -56, -36, 68, .26], [-28, -76, -56, 68, .5]] };

export const M = { arm: .345, wrist: .60, bend: .27, lag: .65, warp: .12, sweep: .26, twist: 1, up: .08, fold: .4 }; // the beat, radians
export const T = 13.8, BEATS = 6; // seconds per wing beat; the slow variation closes after BEATS beats

// skein frame at scroll u: centre, heading (toward the viewer is positive), climb, bank
function flight(u, o) {
  const k = u * u * (3 - 2 * u) * .5 + u * .5;
  o.x = o.tall ? mix(2, -8, k) : mix(-26, 22, k); o.y = mix(121, o.tall ? 118 : 109, k); o.z = mix(-356, -274, k); o.yaw = mix(.72, .47, k); o.pitch = .07; o.roll = mix(.20, .40, k); o.turn = mix(.06, -.08, k); return o;
}

export function* buildSteps(n, seed = 1, opt = {}) {
  const tall = opt.tall ?? n < 2600, count = opt.birds || (tall ? 5 : 7), plan = (tall ? TALL : SKEINS)[count] || SKEINS[7];
  // a bird of span b seats about .0765 b^2 lights at a safe distance: more machines than that need larger birds
  const grow = clamp(sqrt(n / (.0765 * plan.reduce((a, b) => a + b[3] ** 2, 0))), 1, 1.3), lay = plan.map(([x, y, z, b, p]) => [x * grow, y > 0 ? y * mix(1, grow, .5) : y, z * grow, max(b, min(90, b * grow)), p]);
  const R = rng(seed * 7919 + 11), tint = new Float32Array(n * 3), birds = [];
  let area = lay.reduce((a, b) => a + b[3] ** 2, 0), left = n;
  const F = flight(.55, { tall }), eye = EYE0;
  const bird = new Uint8Array(n), side = new Int8Array(n);
  // per light: wing lights keep station k, blend f, chord offset x, layer h, finger lift; body lights keep place and normal
  const A = new Float32Array(n * 8), base = new Float32Array(n), kind = new Uint8Array(n);
  let at = 0;
  for (let bi = 0; bi < lay.length; bi++) {
    const b = lay[bi];
    const N = round(left * b[3] ** 2 / area); area -= b[3] ** 2; // what one bird cannot seat at a safe distance goes to the next
    const B = { i: bi, from: at, to: at, S: b[3] / SPAN, off: b, phase: b[4] + (R() - .5) * .04, amp: 1 + (R() - .5) * .04, w1: R() * TAU, w2: R() * TAU, yaw: (R() - .5) * .07, roll: (R() - .5) * .08, m: new Float32Array(12) };
    // direction to the viewer in this bird's own frame, half way through the scroll
    frame(B, F, 0, .55); const m = B.m, d = [eye[0] - m[9], eye[1] - m[10], eye[2] - m[11]], dl = hypot(...d);
    const v = [0, 3, 6].map((k) => (d[0] * m[k] + d[1] * m[k + 1] + d[2] * m[k + 2]) / dl);
    B.pts = place(B, N, v, R, bi === lay.length - 1); left -= B.pts.length; B.to = at + B.pts.length;
    for (const p of B.pts) {
      const j = at * 8; bird[at] = bi; base[at] = p.g; tint.set(p.c, at * 3);
      if (p.w) { const f = clamp(p.s / SMAX) * (K - 1), k = min(K - 2, floor(f)); kind[at] = p.w > 0 ? 1 : 2; side[at] = p.w; A[j] = k; A[j + 1] = f - k; A[j + 2] = p.x - X0; A[j + 3] = p.h / B.S; A[j + 4] = p.lift || 0; A[j + 5] = p.s; A[j + 6] = p.edge || 0; }
      else { kind[at] = 0; A[j] = p.p[0]; A[j + 1] = p.p[1]; A[j + 2] = p.p[2]; A[j + 3] = p.n[0]; A[j + 4] = p.n[1]; A[j + 5] = p.n[2]; A[j + 6] = p.flat ? 1 : 0; A[j + 7] = .5 * ss(.12, .22, p.p[0]); }
      at++;
    }
    birds.push(B); delete B.pts;
    yield;
  }

  const fl = { tall }, loop = T * BEATS;
  function pose(t, u, P, G, eye = EYE0) {
    flight(u, fl);
    for (const B of birds) {
      frame(B, fl, t, u); wing(B, t);
      const m = B.m, S = B.S, W = B.W, dx = eye[0] - m[9], dy = eye[1] - m[10], dz = eye[2] - m[11];
      const ex = (dx * m[0] + dy * m[1] + dz * m[2]) / S, ey = (dx * m[3] + dy * m[4] + dz * m[5]) / S, ez = (dx * m[6] + dy * m[7] + dz * m[8]) / S;
      const heave = B.heave;
      for (let i = B.from; i < B.to; i++) {
        const j = i * 8; let x, y, z, g = base[i];
        if (kind[i]) {
          const a = A[j] * 9, f = A[j + 1], q = A[j + 2], h = A[j + 3] + A[j + 4] * B.load, sg = kind[i] === 1 ? 1 : -1;
          const cx = W[a + 3] + (W[a + 12] - W[a + 3]) * f, cy = W[a + 4] + (W[a + 13] - W[a + 4]) * f, cz = W[a + 5] + (W[a + 14] - W[a + 5]) * f;
          const nx = W[a + 6] + (W[a + 15] - W[a + 6]) * f, ny = W[a + 7] + (W[a + 16] - W[a + 7]) * f, nz = W[a + 8] + (W[a + 17] - W[a + 8]) * f;
          x = W[a] + (W[a + 9] - W[a]) * f + q * cx + h * nx; y = W[a + 1] + (W[a + 10] - W[a + 1]) * f + q * cy + h * ny; z = (W[a + 2] + (W[a + 11] - W[a + 2]) * f + q * cz + h * nz) * sg;
          // edges catch more light while the wing pushes down
          g *= 1 + A[j + 6] * .30 * B.push;
          const vx = ex - x, vy = ey - y, vz = ez - z;
          g *= behindBody(x, y, z, vx, vy, vz);
          if (g > .001) g *= behindWing(B, W, x, y, z, vx, vy, vz, -sg, .10);
        } else {
          x = A[j]; y = A[j + 1] - heave * ss(.06, .30, x) * .85; z = A[j + 2];
          const vx = ex - x, vy = ey - y, vz = ez - z;
          if (!A[j + 6]) { const l = 1 / sqrt(vx * vx + vy * vy + vz * vz + 1e-9), f = (A[j + 3] * vx + A[j + 4] * vy + A[j + 5] * vz) * l, r = 1 - abs(f); g *= max(clamp((f + .20) * 4), A[j + 7]) * (.62 + .75 * r * r + .30 * max(f, 0)); }
          if (g > .001) g *= behindWing(B, W, x, y, z, vx, vy, vz, 1, .06) * behindWing(B, W, x, y, z, vx, vy, vz, -1, .06);
        }
        const o = i * 3; x *= S; y *= S; z *= S;
        P[o] = m[9] + m[0] * x + m[3] * y + m[6] * z; P[o + 1] = max(2.5, m[10] + m[1] * x + m[4] * y + m[7] * z); P[o + 2] = m[11] + m[2] * x + m[5] * y + m[8] * z;
        G[i] = g > 1.6 ? 1.6 : g;
      }
    }
  }
  return { name: 'geese', count: n, size: tall ? [130, 210, 130] : [270, 170, 190], loop, seconds: 24, tint, pose, birds: lay.length, bird, side, kind, debug: birds };
}
export function build(n, seed = 1, opt = {}) { const it = buildSteps(n, seed, opt); let r = it.next(); while (!r.done) r = it.next(); return r.value; }

// ---------- the beat ----------
const K = 32, DS = SMAX / (K - 1);
// place and attitude of one bird: columns forward, up, right, origin
function frame(B, F, t, u) {
  const w = TAU / (T * BEATS), [ox, oy, oz] = B.off, ct = cos(F.turn), st = sin(F.turn);
  beat(B, t);
  const px = F.x + ox * ct + oz * st + 1.6 * sin(w * t + B.w1), py = F.y + oy + 1.3 * sin(w * t + B.w2) + B.heave * B.S, pz = F.z - ox * st + oz * ct + 1.6 * cos(w * t + B.w1);
  const yaw = F.yaw + B.yaw, pit = F.pitch + B.nod, rol = F.roll + B.roll + .025 * sin(w * 2 * t + B.w2);
  const cy = cos(yaw), sy = sin(yaw), cp = cos(pit), sp = sin(pit), cr = cos(rol), sr = sin(rol), m = B.m;
  m[0] = cy * cp; m[1] = sp; m[2] = sy * cp; // forward
  const ux = -cy * sp, uy = cp, uz = -sy * sp, rx = -sy, rz = cy; // up and right before the bank
  m[3] = ux * cr - rx * sr; m[4] = uy * cr; m[5] = uz * cr - rz * sr; // the near (right) wing rises, belly toward the viewer
  m[6] = rx * cr + ux * sr; m[7] = uy * sr; m[8] = rz * cr + uz * sr;
  m[9] = px; m[10] = py; m[11] = pz;
}
function beat(B, t) {
  const a = TAU * (t / T - B.phase) + .10 * sin(TAU * t / (T * BEATS) + B.w1);
  B.w = a - M.warp * (1 - cos(a)); // the downstroke takes the longer share of the beat
  B.A = B.amp * (1 + .03 * sin(TAU * t / (T * BEATS) + B.w2));
  B.heave = -.030 * sin(B.w - .15) * B.A; B.nod = .022 * cos(B.w + .5); B.push = sin(B.w - .3); B.load = .5 + .5 * B.push;
}
// stations along the wing: spar point, chord direction, normal (bird frame, right wing)
function wing(B) {
  const W = B.W || (B.W = new Float32Array(K * 9)), w = B.w, A = B.A; let X = 0, Y = ROOT.y, Z = ROOT.z, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (let k = 0; k < K; k++) {
    const s = k * DS, o = s / SMAX, l = w - M.lag * o, hand = ss(.20, .46, s), tip = max(0, (s - .36) / .43), dn = sin(l), up = (1 - sin(l + M.fold)) * .5, fold = up * A;
    const th = M.up + M.arm * A * cos(l) - M.wrist * fold * hand + M.bend * dn * tip * tip * A + .16 * hand; // shoulder, wrist folding on the way up, feathers bent by the air
    const sw = (M.sweep * fold - .05 * dn) * ss(.12, .60, s) - .07 * fold * (1 - ss(.0, .24, s)); // hand swept back, wrist pushed forward
    const tw = M.twist * ((-.13 * dn + .16 * fold) * (.25 + .75 * o) + .03); // leading edge down when it pushes, up when it returns
    const ct = cos(th), st = sin(th), cs = cos(sw), sn = sin(sw), ca = cos(tw), sa = sin(tw), a = k * 9;
    W[a] = X0 + X; W[a + 1] = Y; W[a + 2] = Z;
    if (Y < y0) y0 = Y; if (Y > y1) y1 = Y; if (Z < z0) z0 = Z; if (Z > z1) z1 = Z;
    const cy = sn * st, cz = sn * ct; // chord before the twist: forward, and out along the span when swept
    W[a + 3] = ca * cs; W[a + 4] = ca * cy + sa * ct; W[a + 5] = ca * cz - sa * st;
    W[a + 6] = -sa * cs; W[a + 7] = ca * ct - sa * cy; W[a + 8] = -ca * st - sa * cz;
    X -= sn * DS; Y += cs * st * DS; Z += cs * ct * DS;
  }
  B.wy0 = y0; B.wy1 = y1; B.wz0 = z0; B.wz1 = z1;
}

// ---------- what hides what (bird frame, soft edges) ----------
function behindBody(x, y, z, vx, vy, vz) { // ray to the eye against the trunk ellipsoid
  const a = .20, b = .066, c = .066, px = (x + .04) / a, py = (y + .010) / b, pz = z / c, qx = vx / a, qy = vy / b, qz = vz / c;
  const A = qx * qx + qy * qy + qz * qz, Bq = px * qx + py * qy + pz * qz; if (Bq > 0) return 1;
  const d2 = px * px + py * py + pz * pz - Bq * Bq / A; return clamp((d2 - .80) * 3.2);
}
function behindWing(B, W, x, y, z, vx, vy, vz, sg, keep) { // ray against the wing sheet on side sg
  const pz = z * sg, dz = vz * sg;
  if ((pz < B.wz0 && dz <= 0) || (pz > B.wz1 && dz >= 0) || (y < B.wy0 && vy <= 0) || (y > B.wy1 && vy >= 0)) return 1;
  let g = 1;
  for (let k = 1; k < K - 3; k += 3) {
    const a = k * 9, b = a + 27, y0 = W[a + 1] - y, z0 = W[a + 2] - pz, ey = W[b + 1] - W[a + 1], ez = W[b + 2] - W[a + 2], det = vy * ez - dz * ey;
    if (abs(det) < 1e-6) continue; const l = (y0 * ez - z0 * ey) / det; if (l <= 1e-4) continue; const f = (y0 * dz - z0 * vy) / det; if (f < 0 || f >= 1) continue;
    const s = (k + 3 * f) * DS, hx = x + vx * l - (W[a] + (W[b] - W[a]) * f), le = (s < WRIST ? .035 : .035 - (s - WRIST) * .16), te = -.235 + max(0, s - .5) * .42; // chordwise hit, from the spar
    const e = min((le - hx) * 40, (hx - te) * 40, l * 4000 + 1), hit = clamp(e) * clamp((.70 - s) * 12); if (hit > 0) g *= 1 - hit * (1 - keep);
  }
  return g;
}

// ---------- placing the lights ----------
const C = { breast: [1, .79, .54], neck: [1, .75, .48], cheek: [1, .82, .58], bill: [1, .62, .30], back: [.40, .55, .88], tail: [.92, .94, 1], fore: [.78, .87, 1], warm: [1, .84, .64], covert: [.34, .50, .90], shaft: [.30, .48, .98], tip: [1, .95, .88], trail: [.80, .87, 1] };
const lerp3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

function place(B, N, v, R, last) {
  const S = B.S;
  // the trunk's outline as this viewer sees it, upper and lower
  const lv = hypot(v[1], v[2]), cosV = v[2] / lv, sinV = v[1] / lv, mid = Math.atan2(sinV, cosV);
  const edge = (x, sd) => { let best = 0, bv = 9; for (let i = 1; i < 45; i++) { const a = mid + sd * i / 45 * PI, q = skinN(x, a), f = abs(q[0] * v[0] + q[1] * v[1] + q[2] * v[2]); if (f < bv) { bv = f; best = a; } } return best; }, edges = (x) => [edge(x, 1), edge(x, -1)];
  const outline = [1, -1].map((sd) => { const tab = Array.from({ length: 41 }, (_, i) => { const x = mix(.108, -.262, i / 40); return skin(x, edge(x, sd)); }); return (k) => { const i = min(39, floor(k * 40)), f = k * 40 - i; return tab[i].map((e, c) => mix(e, tab[i + 1][c], f)); }; });
  // where a light is at rest and at 24 moments of the beat: spacing is kept through all of them
  const moments = Array.from({ length: 24 }, (_, i) => { const b = { ...B, W: null }; beat(b, i * .29 * T); wing(b); return b; }), Q = 75;
  const where = (p) => {
    const q = new Float32Array(Q);
    if (p.w) { q[0] = p.x * S; q[1] = ROOT.y * S + p.h; q[2] = p.w * (ROOT.z + p.s) * S; } else { q[0] = p.p[0] * S; q[1] = p.p[1] * S; q[2] = p.p[2] * S; }
    moments.forEach((b, i) => {
      const o = i * 3 + 3;
      if (!p.w) { q[o] = q[0]; q[o + 1] = q[1] - b.heave * ss(.06, .30, p.p[0]) * .85 * S; q[o + 2] = q[2]; return; }
      const f = clamp(p.s / SMAX) * (K - 1), k = min(K - 2, floor(f)), e = f - k, a = k * 9, W = b.W, x = p.x - X0, h = p.h / S + (p.lift || 0) * b.load;
      for (let c = 0; c < 3; c++) q[o + c] = (mix(W[a + c], W[a + 9 + c], e) + x * mix(W[a + 3 + c], W[a + 12 + c], e) + h * mix(W[a + 6 + c], W[a + 15 + c], e)) * S * (c === 2 ? p.w : 1);
    });
    p.q = q; return p;
  };
  // squared distance in units of the least allowed: under 1 is too close
  const DMIN2 = DMIN * DMIN, DBEAT2 = DBEAT * DBEAT, CELL = DMIN * 2, INV_C = 1 / CELL, GSIZE = 1024, GMASK = GSIZE - 1;
  const gHead = new Int32Array(GSIZE), gNext = new Int32Array(2048), gKey = (x, y, z) => (((Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)) >>> 0) & GMASK);
  const gap = (a, b) => { const x = a[0] - b[0], y = a[1] - b[1], z = a[2] - b[2]; let m = (x * x + y * y + z * z) / DMIN2; if (m > 4) return m; for (let i = 3; i < Q; i += 3) { const x = a[i] - b[i], y = a[i + 1] - b[i + 1], z = a[i + 2] - b[i + 2], e = (x * x + y * y + z * z) / DBEAT2; if (e < m) m = e; } return m; };
  const closeTo = (q, out) => {
    const cx = Math.floor(q[0] * INV_C), cy = Math.floor(q[1] * INV_C), cz = Math.floor(q[2] * INV_C);
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) {
      for (let i = gHead[gKey(cx + dx, cy + dy, cz + dz)]; i >= 0; i = gNext[i]) if (gap(out[i].q, q) < 1) return true;
    }
    return false;
  };
  const run = (d, need) => {
    gHead.fill(-1);
    const out = [], addOut = (p) => { const idx = out.length, q = p.q, h = gKey(Math.floor(q[0] * INV_C), Math.floor(q[1] * INV_C), Math.floor(q[2] * INV_C)); gNext[idx] = gHead[h]; gHead[h] = idx; out.push(p); };
    const put = (p) => { where(p); if (closeTo(p.q, out)) return false; addOut(p); return true; };
    const wingPt = (sg, s, x, h, g, c, more) => ({ w: sg, s, x, h, g, c, ...more });
    const both = (s, x, h, g, c, more) => { put(wingPt(1, s, x, h, g, c, more)); put(wingPt(-1, s, x, h, g, c, more)); };
    const skinPt = (x, a, g, c) => { const p = skin(x, a); return { p, n: skinN(x, a), g, c }; };
    const H = .87, S0 = .034; // two layers of feathers, H metres either side of the wing's plane; the wing starts at the flank
    const walk = (f, step, from = 0) => { let last = f(0), acc = -from; const res = from ? [] : [[0, last]]; for (let i = 1; i <= 400; i++) { const p = f(i / 400), dx = p[0] - last[0], dy = p[1] - last[1], dz = p.length > 2 ? p[2] - last[2] : 0, l = sqrt(dx * dx + dy * dy + dz * dz) * S; acc += l; last = p; if (acc >= step) { acc -= step; res.push([i / 400, p]); } } return res; };

    // bill, head and neck, trunk: the outline as this viewer sees it, then a strand down the middle of the neck
    const col = (x, a) => { const top = ss(.10, .75, sin(a)); let c = lerp3(C.breast, C.neck, ss(.10, .24, x)); c = lerp3(c, C.cheek, ss(.33, .38, x)); if (x < .16) c = lerp3(c, C.back, top * ss(.18, .08, x)); return x > .424 ? C.bill : c; };
    const lum = (x, a) => (x > .424 ? 1.1 : mix(.55, 1, ss(-.26, .08, x)) * (1 - .62 * ss(.10, .8, sin(a)) * ss(.2, .08, x)));
    put(skinPt(.492, mid, 1.2, C.bill)); put(skinPt(.458, mid, 1.2, C.bill));
    const NECK = .125, ring = []; for (let x = .432; x > NECK; x -= d / S) ring.push(x);
    for (const x of ring) for (const a of edges(x)) put(skinPt(x, a, 1.1 * lum(x, a), col(x, a)));
    for (const x of ring) { const y = x - d / S / 2; if (y > NECK - .02) for (const back of [0, PI]) put(skinPt(y, mid + back, back ? .7 : 1, col(y, mid))); }
    for (const f of outline) for (const [, p] of walk(f, d)) { const x = p[0], [c0, hh, ww] = body(x), a = Math.atan2((p[1] - c0) / hh, p[2] / ww); put(skinPt(x, a, 1.15 * lum(x, a), col(x, a))); }
    // tail: a flat fan, white band at the end
    for (let i = 0; i < 7; i++) { const e = (i - 3) / 3, tx = -.402 + .022 * e * e; for (const [k, p] of walk((k) => [mix(tx, -.262, k), .020, e * mix(.078, .034, k)], d)) put({ p, n: [0, 1, 0], flat: 1, g: k < .05 ? .95 : .22, c: k < .05 ? C.tail : C.back }); }

    // leading edge: two strands, half a step apart, from the shoulder over the wrist to the last primary
    const leadAt = (k) => { const s = mix(S0, .755, k); return [s, line(LEAD, s)]; };
    for (const [, p] of walk(leadAt, d)) both(p[0], p[1], H, mix(.95, .75, p[0] / .74), lerp3(lerp3(C.warm, C.fore, ss(.04, .26, p[0])), C.tip, ss(.5, .7, p[0])), { edge: 1 });
    for (const [, p] of walk(leadAt, d, d / 2)) if (p[0] < .60) both(p[0], p[1] - .008, -H, .75, lerp3(C.warm, C.fore, ss(.04, .26, p[0])), { edge: 1 });
    // primaries: every second one in the lower layer; the outer ones part at the tips and lift under load
    for (const o of [9, 8, 7, 6, 5, 4, 3, 2, 1, 0].map((i) => PRIM[i])) {
      const [bs, bx] = o.b, [ts, tx] = o.t, cx = mix(bx, tx, .5) + .018 * (o.i / 9), cs = mix(bs, ts, .5) + .012, lay = o.i % 2 ? H : -H, slot = ss(3, 8, o.i);
      for (const [k, p] of walk((k) => { const j = 1 - k; return [bs * (1 - j) ** 2 + 2 * cs * j * (1 - j) + ts * j * j, bx * (1 - j) ** 2 + 2 * cx * j * (1 - j) + tx * j * j]; }, d)) { const q = 1 - k; both(p[0], p[1], lay, k < .02 ? 1.1 : mix(.09, .34, q * q), k < .02 ? C.tip : lerp3(C.shaft, C.fore, q * q * .6), { edge: k < .02 ? 1 : .6, lift: slot * (.006 + .026 * (o.i - 4) / 5) * max(0, q - .25) ** 2 * 1.78 }); }
    }
    // trailing edge, then secondaries running up from it
    for (const [, p] of walk((k) => { const s = mix(S0 + .01, .43, k); return [s, line(TRAIL, s)]; }, d)) both(p[0], p[1], H, .55, lerp3(C.warm, C.trail, ss(.04, .26, p[0])), { edge: .6 });
    for (const [, p] of walk((k) => { const s = mix(S0 + .01, .43, k); return [s, line(TRAIL, s) + .004]; }, d, d / 2)) both(p[0], p[1], -H, .40, lerp3(C.warm, C.trail, ss(.04, .26, p[0])), { edge: .6 });
    for (const o of SEC) for (const [k, p] of walk((k) => [mix(o.t[0], o.b[0], k), mix(o.t[1], o.b[1], k)], d, d * .5)) if (k < .62) both(p[0], p[1], o.i % 2 ? -H : H, mix(.14, .07, k), lerp3(C.warm, C.shaft, ss(.0, .24, p[0])));
    // the pale forewing and the line where coverts meet the flight feathers
    for (const [, p] of walk((k) => { const s = mix(S0 + .01, .47, k); return [s, line(LEAD, s) - mix(.105, .070, k)]; }, d)) both(p[0], p[1], -H, .24, lerp3(C.warm, C.fore, ss(.04, .26, p[0])));
    for (const [, p] of walk((k) => { const s = mix(S0 + .01, .42, k); return [s, line(LEAD, s) - .048]; }, d, d * .5)) both(p[0], p[1], H, .26, lerp3(C.warm, C.covert, ss(.0, .24, p[0])));

    // fill, sparser than the lines: flank and breast toward the viewer first, a few on the far side, coverts and vanes
    const lines = out.length;
    if (need && lines < need) { // farthest point first: every new light goes where the gap is widest
      const ox = new Float32Array(lines), oy = new Float32Array(lines), oz = new Float32Array(lines);
      for (let i = 0; i < lines; i++) { const q = out[i].q; ox[i] = q[0]; oy[i] = q[1]; oz[i] = q[2]; }
      const cand = [], push = (p, wt) => {
        where(p); const q = p.q; if (closeTo(q, out)) return;
        const x0 = q[0], y0 = q[1], z0 = q[2]; let m = 1e9, d2m = 1e9;
        for (let i = 0; i < lines; i++) { const dx = ox[i] - x0, dy = oy[i] - y0, dz = oz[i] - z0, d2 = dx * dx + dy * dy + dz * dz; if (d2 < d2m) d2m = d2; }
        m = d2m / DMIN2;
        if (m <= 4) { const cx = Math.floor(x0 * INV_C), cy = Math.floor(y0 * INV_C), cz = Math.floor(z0 * INV_C); for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) for (let i = gHead[gKey(cx + dx, cy + dy, cz + dz)]; i >= 0; i = gNext[i]) { const e = gap(out[i].q, q); if (e < m) m = e; } }
        cand.push({ p, m, wt });
      };
      for (let i = 0; i < 1500; i++) { const x = mix(-.27, .42, R()), [, h, w] = body(x); if (R() > (h + w) / .15) continue; const a = R() * TAU, q = skinN(x, a), f = q[0] * v[0] + q[1] * v[1] + q[2] * v[2]; push(skinPt(x, a, .72 * lum(x, a), col(x, a)), f > -.1 ? 1.5 : .5); }
      for (let i = 0; i < 500; i++) { const x = mix(-.20, .12, R()), a = R() * TAU, o = skinPt(x, a, .5 * lum(x, a), col(x, a)), c0 = body(x)[0]; o.p[1] = c0 + (o.p[1] - c0) * .46; o.p[2] *= .46; push(o, .6); } // the machines inside the trunk
      for (let i = 0; i < 1500; i++) { const s = mix(S0, .45, R()), x = mix(line(TRAIL, s) + .01, line(LEAD, s) - .01, R()), k = (line(LEAD, s) - x) / .24; push(wingPt(1, s, x, R() < .5 ? H : -H, mix(.20, .06, clamp(k * 1.6)), lerp3(C.warm, k < .4 ? C.covert : C.shaft, ss(.0, .24, s))), 1); }
      while (out.length < need) {
        let b = null, bv = 0; for (let i = 0; i < cand.length; i++) { const c = cand[i]; if (c.m >= 1 && c.m * c.wt > bv) { bv = c.m * c.wt; b = c; } }
        if (!b) break; const add = [b.p]; if (b.p.w && out.length + 1 < need) { const p = where(wingPt(-1, b.p.s, b.p.x, b.p.h, b.p.g, b.p.c)); if (!closeTo(p.q, out)) add.push(p); }
        for (const p of add) { addOut(p); const pq = p.q; for (let i = 0; i < cand.length; i++) { const c = cand[i]; if (c.m >= 1) { const e = gap(c.p.q, pq); if (e < c.m) c.m = e; } } }
      }
    }
    out.lines = lines; return out;
  };
  let d = 1.78; while (run(d, 0).length > N * .84) d *= 1.03;
  const out = run(d, N); B.d = d; B.lines = out.lines; B.short = N - out.length;
  // machines the last bird cannot seat fly dark in a sheet behind it
  if (last) for (let i = 0; out.length < N; i++) out.push({ p: [-.62 - 2.4 * floor(i / 12) / S, 0, (i % 12 - 5.5) * 2.4 / S], n: [0, 1, 0], flat: 1, g: 0, c: C.back });
  return out.slice(0, N);
}

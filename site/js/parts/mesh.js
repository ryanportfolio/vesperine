// The Vesperine machine, generated. Design space: millimetres, y = 0 at the ground under the feet, front = -z.
// build(true | false | 'far') returns {pos, nrm, info, idx, opaque:[start,count], blades:[start,count]} in metres with the lamp centre at the origin.
export const MAT = { shell: 0, carbon: 1, bell: 2, poly: 3, steel: 4, copper: 5, dome: 6, rubber: 7, blade: 8, puck: 9, belltop: 10, cavity: 11, led: 12 };
export const MOTOR = 148.5;           // motor axis at x = z = +-148.5 mm: 0.42 m across the diagonal
export const LAMP_Y = 38;             // lamp centre above the ground when parked
export const ROTOR_Y = 106;
export const R_TIP = 100;
// rotor 0..3: [sign x, sign z, spin]
export const ROTORS = [[1, -1, 1], [-1, -1, -1], [-1, 1, 1], [1, 1, -1]];

export const chord = (r) => { const t = (r - 8) / (R_TIP - 8), c = 11 + 13.5 * Math.sin(Math.PI * Math.min(1, Math.pow(Math.max(t, 0), 0.62)) * 0.86) * (1 - 0.18 * t) - 3.2 * t; const e = Math.max(0, (r - 90) / 10); return c * Math.sqrt(Math.max(0.02, 1 - e * e)); };
export const pitch = (r) => Math.min(0.62, Math.atan(104 / (2 * Math.PI * Math.max(r, 12))));

class Mesh {
  constructor() { this.p = []; this.n = []; this.i = []; this.f = []; }
  // rows+1 rings of `cols` points; wrap joins the last column to the first. fn(i, j) -> [x, y, z]
  grid(rows, cols, fn, mat, { wrap = true, rotor = 0, about = null, flag = 0 } = {}) {
    const base = this.p.length / 3, C = wrap ? cols : cols + 1, P = [];
    for (let i = 0; i <= rows; i++) for (let j = 0; j < C; j++) P.push(fn(i, j));
    const N = P.map(() => [0, 0, 0]), T = [];
    const tri = (a, b, c) => {
      const A = P[a], B = P[b], D = P[c], e = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], g = [D[0] - A[0], D[1] - A[1], D[2] - A[2]];
      const x = e[1] * g[2] - e[2] * g[1], y = e[2] * g[0] - e[0] * g[2], z = e[0] * g[1] - e[1] * g[0];
      if (x * x + y * y + z * z < 1e-9) return; T.push(a, b, c);
      for (const k of [a, b, c]) { N[k][0] += x; N[k][1] += y; N[k][2] += z; }
    };
    for (let k = 0; k < cols; k += 8) for (let i = 0; i < rows; i++) for (let j = k; j < Math.min(cols, k + 8); j++) { const a = i * C + j, b = i * C + ((j + 1) % C), c = a + C, d = b + C; tri(a, c, b); tri(b, c, d); }
    // winding: outward from `about` (default: the ring's own centre)
    let s = 0; for (let i = 0; i <= rows; i++) { let c = about; if (!c) { c = [0, 0, 0]; for (let j = 0; j < C; j++) for (let k = 0; k < 3; k++) c[k] += P[i * C + j][k] / C; } for (let j = 0; j < C; j++) { const q = P[i * C + j], n = N[i * C + j]; s += n[0] * (q[0] - c[0]) + n[1] * (q[1] - c[1]) + n[2] * (q[2] - c[2]); } }
    if (s < 0) { for (let k = 0; k < T.length; k += 3) { const t = T[k]; T[k] = T[k + 1]; T[k + 1] = t; } N.forEach((n) => { n[0] = -n[0]; n[1] = -n[1]; n[2] = -n[2]; }); }
    P.forEach((q, k) => { const n = N[k], l = Math.hypot(...n) || 1; this.p.push(...q); this.n.push(n[0] / l, n[1] / l, n[2] / l); this.f.push(mat, rotor, flag, 0); });
    for (const t of T) this.i.push(base + t);
  }
  // surface of revolution about a vertical axis; profile [[r, y], ...] bottom to top
  lathe(profile, cols, cx, cz, mat, o = {}) {
    const top = profile[profile.length - 1][1], bot = profile[0][1];
    this.grid(profile.length - 1, cols, (i, j) => { const a = (j / cols) * Math.PI * 2, [r, y] = profile[i]; return [cx + Math.cos(a) * r, y, cz + Math.sin(a) * r]; }, mat, { about: o.inside ? null : [cx, (top + bot) / 2, cz], ...o });
  }
  // rounded rectangle section swept along stations {c:[x,y,z], a:[..], b:[..], w, h, r}
  loft(st, corner, mat, o = {}) {
    const N = 4 * (corner + 1);
    this.grid(st.length - 1, N, (i, j) => { const s = st[i], q = rr(j, corner, s.w, s.h, s.r); return [0, 1, 2].map((k) => s.c[k] + s.a[k] * q[0] + s.b[k] * q[1]); }, mat, o);
  }
  // round tube through points
  tube(pts, rad, seg, mat, o = {}) {
    const n = pts.length; this.grid(n - 1, seg, (i, j) => {
      const A = pts[Math.max(0, i - 1)], B = pts[Math.min(n - 1, i + 1)], d = nrm([B[0] - A[0], B[1] - A[1], B[2] - A[2]]), s = nrm(cross(d, Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), u = cross(s, d), a = (j / seg) * Math.PI * 2, r = typeof rad === 'function' ? rad(i / (n - 1)) : rad;
      return [0, 1, 2].map((k) => pts[i][k] + (s[k] * Math.cos(a) + u[k] * Math.sin(a)) * r);
    }, mat, o);
  }
}
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const nrm = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); };
const mix = (a, b, t) => a + (b - a) * t, sm = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
// point j of a rounded rectangle with half sizes w, h and corner radius r
function rr(j, corner, w, h, r) {
  r = Math.min(r, w - 0.01, h - 0.01); const q = Math.floor(j / (corner + 1)), t = corner ? (j % (corner + 1)) / corner : 0.5, a = (q + t) * Math.PI / 2, sx = q === 0 || q === 3 ? 1 : -1, sy = q < 2 ? 1 : -1;
  return [sx * (w - r) + Math.cos(a) * r, sy * (h - r) + Math.sin(a) * r];
}
// body outline: rounded rectangle with extra points on the straight sides, so baked shading has somewhere to live
function outline(corner, side) {
  const spec = []; for (let q = 0; q < 4; q++) { for (let k = 0; k <= corner; k++) spec.push([q, k / corner, 0]); for (let k = 1; k < side; k++) spec.push([q, 1, k / side]); }
  const at = (q, t, w, l, r) => { const a = (q + t) * Math.PI / 2, sx = q === 0 || q === 3 ? 1 : -1, sz = q < 2 ? 1 : -1; return [sx * (w - r) + Math.cos(a) * r, sz * (l - r) + Math.sin(a) * r]; };
  return { n: spec.length, pt: (j, w, l, r) => { r = Math.min(r, w - 0.01, l - 0.01); const [q, t, s] = spec[j], A = at(q, t, w, l, r); if (!s) return A; const B = at((q + 1) % 4, 0, w, l, r); return [mix(A[0], B[0], s), mix(A[1], B[1], s)]; } };
}

// The shell leans forward a little: lower and narrower at the nose. Shader features use the same x and z.
const shape = ([x, y, z]) => { const t = sm(20, -72, z); return [x * (1 - 0.1 * t), y > 71 ? y - (y - 71) * 0.17 * t : y, z]; };

function body(m, near) {
  const o = near ? outline(9, 6) : outline(1, 1);
  // [y, half width, half length, corner radius, centre z]
  const up = near ? [
    [71.0, 49.2, 65.2, 27], [71.9, 50.2, 66.2, 28], [73.0, 50.6, 66.6, 28.4], [78, 50.5, 66.5, 28.4], [84, 50, 66, 28], [90, 49, 65, 27.4], [93.4, 48, 64, 26.8],
    [95.2, 47, 63, 26.2], [96.7, 45.4, 61.4, 25.2], [98.6, 42.6, 58.6, 23.6], [100.2, 39.8, 55.8, 22], [101.1, 37.8, 53.8, 20.8], [101.7, 35.6, 51.6, 19.6], [102.1, 33.4, 47.6, 18, -1.5],
    [102.3, 32.0, 44.0, 16.6, -4], [102.1, 31.6, 43.6, 16.3, -4], [100.9, 31.3, 43.3, 16.1, -4], [100.9, 30.6, 42.6, 15.6, -4], [102.5, 30.3, 42.3, 15.4, -4], [103.0, 29.8, 41.8, 15.1, -4], [103.3, 28.6, 40.6, 14.4, -4],
    [103.9, 22, 33, 11, -4], [104.4, 14, 24, 8, -4], [104.7, 6, 14, 5, -4], [104.75, 0.05, 0.05, 0.02, -4],
  ] : [[71, 50.2, 66.2, 28], [92, 48.6, 64.6, 27], [98.6, 42.6, 58.6, 23.6], [102, 34, 49, 18, -2], [104.6, 0.1, 0.1, 0.05, -4]];
  m.grid(up.length - 1, o.n, (i, j) => { const [y, w, l, r, cz = 0] = up[i], q = o.pt(j, w, l, r); return shape([q[0], y, q[1] + cz]); }, MAT.shell, { about: [0, 78, 0] });
  if (near) m.grid(2, o.n, (i, j) => { const q = o.pt(j, [49.3, 48.4, 49.3][i], [65.3, 64.4, 65.3][i], 27); return shape([q[0], [69.2, 70.1, 71.05][i], q[1]]); }, MAT.rubber, { about: [0, 70, 0] });
  const lo = near ? [
    [69.3, 49.2, 65.2, 27], [68.4, 50.2, 66.2, 28], [67.2, 50.5, 66.5, 28.3], [63, 49.8, 65.8, 28], [59, 47.6, 63.6, 26.6], [57, 45.6, 61.6, 25.6], [55.6, 43.9, 59.9, 24.8], [55.1, 42.6, 58.6, 24]] : [[71, 50.2, 66.2, 28], [58, 47, 63, 26], [53, 38, 54, 22], [52.6, 0.1, 0.1, 0.02]];
  m.grid(lo.length - 1, o.n, (i, j) => { const [y, w, l, r] = lo[i], q = o.pt(j, w, l, r); return shape([q[0], y, q[1]]); }, MAT.shell, { about: [0, 62, 0], flag: 1 });
  if (near) { const be = [[55.5, 42.8, 58.8, 24], [54.2, 42.4, 58.4, 23.8], [53.4, 41.4, 57.4, 23.2], [52.9, 39.4, 55.4, 22], [52.7, 34, 48, 19], [52.7, 22, 30, 12], [52.7, 0.1, 0.1, 0.02]]; m.grid(be.length - 1, o.n, (i, j) => { const [y, w, l, r] = be[i], q = o.pt(j, w, l, r); return shape([q[0], y, q[1]]); }, MAT.poly, { about: [0, 60, 0] }); }
}

function screw(m, x, y, z, r = 2.5) {
  m.lathe([[r, y - 1], [r, y + 0.75], [r * 0.93, y + 1.15], [r * 0.6, y + 1.2], [r * 0.52, y + 1.05], [r * 0.5, y - 0.6], [0.02, y - 0.6]], 12, x, z, MAT.steel, { about: [x, y - 3, z] });
}

function arm(m, k, near) {
  const [sx, sz, spin] = ROTORS[k], d = nrm([sx, 0, sz]), s = [-d[2], 0, d[0]], u = [0, 1, 0], at = (r, y, off = 0) => [d[0] * r + s[0] * off, y, d[2] * r + s[2] * off], rot = k + 1;
  const st = (r, y, w, h, c) => ({ c: at(r, y), a: s, b: u, w, h, r: c });
  const mx = sx * MOTOR, mz = sz * MOTOR, L = Math.SQRT2 * MOTOR;
  const ay = (r) => mix(74.5, 76.5, sm(70, L, r)), aw = (r) => mix(10.5, 6.6, sm(74, L - 20, r)) + 3.2 * sm(L - 34, L - 8, r), ah = (r) => mix(6.6, 4.7, sm(74, L - 20, r));
  if (near) {
    // root clamp, moulded into the shell corner
    m.loft([[50, 13.5, 11.5, 4], [62, 14.6, 11.2, 4.2], [70, 14.6, 10.6, 4.2], [82, 13.8, 9.6, 4], [89, 13.2, 9, 3.8], [91, 12.6, 8.4, 3.6], [91.6, 11.4, 7.4, 3.2], [91.6, 9, 5.5, 3]].map(([r, w, h, c]) => st(r, ay(r) + 0.3, w, h, c)), 3, MAT.poly, { flag: 2 });
    for (const [r, off] of [[74, 8.6], [74, -8.6], [85, 0]]) { const p = at(r, ay(r) + mix(10.3, 9.4, (r - 74) / 11), off); screw(m, p[0], p[1] - 0.5, p[2], off ? 2.2 : 2.6); }
    // carbon arm
    const rs = [84, 92, 102, 114, 126, 138, 150, 162, 172, 180, 188, 196, 202]; m.loft(rs.map((r) => st(r, ay(r), aw(r), ah(r), Math.min(aw(r), ah(r)) * 0.55)), 3, MAT.carbon);
    // three motor leads, from the stator back into the arm
    for (const off of [-3.1, 0, 3.1]) { const P = []; for (let i = 0; i <= 7; i++) { const t = i / 7; P.push(at(mix(L - 10, L - 36, t), 84.8 + 2.2 * Math.sin(t * Math.PI * 0.62) - 7.2 * t * t * t, off * mix(1.6, 1, t))); } m.tube(P, 1.25, 6, off ? MAT.rubber : MAT.poly); }
    // motor pod: the cup that carries motor, arm end and leg
    m.lathe([[0.5, 66.5], [10, 66.5], [13, 67.2], [15, 68.8], [16.3, 71], [16.8, 73.5], [16.8, 79], [16.5, 80.4], [15.6, 81.3], [14.4, 81.5], [0.5, 81.5]], 24, mx, mz, MAT.poly);
    // stator base, windings, outrunner bell
    m.lathe([[10, 81.4], [13.4, 81.4], [13.8, 81.9], [13.8, 83.6], [13.3, 84.1], [9, 84.1]], 24, mx, mz, MAT.bell);
    m.grid(3, 60, (i, j) => { const a = (j / 60) * Math.PI * 2, b = Math.pow(Math.abs(Math.cos(a * 6)), 0.6), r = [9.6, 11, 11, 9.6][i] + 1.5 * b; return [mx + Math.cos(a) * r, 84 + i * 1.4, mz + Math.sin(a) * r]; }, MAT.copper, { about: [mx, 86, mz] });
    m.lathe([[12.4, 88.6], [12.4, 86.7], [13.0, 86.2], [13.9, 86.2], [14.3, 86.7], [14.3, 90.2], [14.05, 90.5], [14.05, 90.9], [14.3, 91.2], [14.3, 97.2], [14.0, 98.6], [13.2, 99.8], [12.4, 100.3]], 32, mx, mz, MAT.bell, { inside: false, about: [mx, 93, mz] });
    m.lathe([[12.4, 100.3], [9.4, 100.5], [6.4, 100.7]], 32, mx, mz, MAT.belltop, { about: [mx, 60, mz], flag: k });
    m.lathe([[6.4, 100.7], [6.0, 101.7], [5.4, 102.2], [4.4, 102.4], [4.4, 103.4]], 16, mx, mz, MAT.bell, { about: [mx, 80, mz] });
    // hub, washer, nut
    m.lathe([[6.2, 102.6], [7.1, 103], [7.4, 103.6], [7.4, 108.4], [7.0, 109.2], [6.2, 109.6], [4.8, 109.7]], 20, mx, mz, MAT.blade, { about: [mx, 100, mz], flag: 9 });
    m.lathe([[5.2, 109.6], [5.2, 110.5], [4.9, 110.8], [4.2, 110.8], [4.15, 113.6], [3.7, 114.9], [2.7, 116], [1.4, 116.6], [0.02, 116.8]], 14, mx, mz, MAT.steel, { about: [mx, 108, mz] });
    // legs: an upright under the motor and a brace from the arm, meeting at a rubber foot
    const foot = at(L + 3, 9), up = [], br = [];
    for (let i = 0; i <= 9; i++) { const t = i / 9; up.push({ c: at(mix(L + 5.5, L + 3, t) + 2.5 * Math.sin(t * Math.PI), mix(72, 7, t)), a: s, b: d, w: mix(5.6, 3.6, t), h: mix(3.8, 2.7, t), r: 1.7 }); }
    for (let i = 0; i <= 11; i++) { const t = i / 11, q = 1 - t, X = q * q * (L - 44) + 2 * q * t * (L - 14) + t * t * (L + 2.2), Y = q * q * 75 + 2 * q * t * 60 + t * t * 10; const X2 = -2 * q * (L - 44) + 2 * (q - t) * (L - 14) + 2 * t * (L + 2.2), Y2 = -2 * q * 75 + 2 * (q - t) * 60 + 2 * t * 10, l = Math.hypot(X2, Y2); br.push({ c: at(X, Y), a: s, b: [d[0] * -Y2 / l, X2 / l, d[2] * -Y2 / l], w: mix(4.8, 3.2, t), h: mix(3.1, 2.3, t), r: 1.5 }); }
    m.loft(up, 2, MAT.poly); m.loft(br, 2, MAT.poly);
    m.lathe([[0.3, 0], [3.6, 0], [4.9, 0.8], [5.4, 2.4], [5.4, 9.5], [5.0, 11.4], [3.8, 12.4], [2, 12.8]], 16, foot[0], foot[2], MAT.rubber);
  } else {
    m.loft([[56, 13.8, 10.6, 5], [90, 12, 8.4, 4], [200, 7.4, 4.7, 3]].map(([r, w, h, c]) => st(r, ay(r), w, h, c)), 0, MAT.carbon);
    m.lathe([[0.5, 66.5], [16.2, 70], [15.4, 81], [13.8, 99], [0.5, 100.6]], 6, mx, mz, MAT.bell);
    m.lathe([[6.5, 100.5], [5.5, 112]], 4, mx, mz, MAT.poly, { about: [mx, 104, mz] });
    m.loft([[L + 5.5, 70, 5.6, 3.8], [L + 3, 0, 4.6, 4.2]].map(([r, y, w, h]) => ({ c: at(r, y), a: s, b: d, w, h, r: 1 })), 0, MAT.poly);
    m.loft([[L - 44, 73, 4.6, 3], [L - 14, 48, 4, 2.6], [L + 2, 10, 3.4, 2.4]].map(([r, y, w, h]) => ({ c: at(r, y), a: s, b: nrm([d[0], 0.6, d[2]]), w, h, r: 1 })), 0, MAT.poly);
  }
  return () => { // blades, kept in their own index range
    const S = near ? 18 : 3, C = near ? 12 : 4;
    for (const side of [1, -1]) m.grid(S, C, (i, j) => {
      const t = i / S, r = near ? 5.5 + (R_TIP - 5.5) * (1 - Math.pow(1 - t, 1.25)) : [6, 32, 86, 100][i], c = chord(r) * (near ? 1 : 1.04), b = pitch(r), root = 1 - sm(8, 26, r);
      const a = (j / C) * Math.PI * 2, x = 0.5 + 0.5 * Math.cos(a), th = mix(0.075, 0.145, 1 - t) + 0.3 * root; // x: 1 trailing, 0 leading
      const yt = 5 * th * (0.2969 * Math.sqrt(Math.max(x, 0)) - 0.126 * x - 0.3516 * x * x + 0.2843 * x * x * x - 0.1036 * x * x * x * x), p = 0.42, mc = 0.05, yc = x < p ? (mc / (p * p)) * (2 * p * x - x * x) : (mc / ((1 - p) * (1 - p))) * (1 - 2 * p + 2 * p * x - x * x);
      const q = (x - 0.34 - 0.1 * sm(60, 100, r)) * c, h = (yc + Math.sin(a) * yt) * c, along = side * r, tz = q * Math.cos(b) + h * Math.sin(b), y = -q * Math.sin(b) + h * Math.cos(b);
      // spin +1 turns +x toward -z, so the leading edge faces -z there; the other hand is mirrored
      return [mx + along, ROTOR_Y + y + 1.8 * t * t, mz + side * spin * tz];
    }, MAT.blade, { rotor: rot, flag: 1 });
  };
}

function common(m, near) {
  // collar and diffuser
  const n = near ? 44 : 8;
  if (near) {
    m.lathe([[43.5, 53.4], [43.5, 51.2], [42.8, 49.4], [41.4, 48.2], [38.6, 47.4], [36.6, 47.3], [36.1, 47.9], [35.9, 49.5]], n, 0, 0, MAT.poly, { about: [0, 60, 0], flag: 3 });
    for (let i = 0; i < 4; i++) { const a = (i / 4 + 0.125) * Math.PI * 2; m.lathe([[1.7, 50], [1.7, 47.6], [1.4, 47.2], [0.02, 47.2]], 10, Math.cos(a) * 39.6, Math.sin(a) * 39.6, MAT.steel, { about: [Math.cos(a) * 39.6, 52, Math.sin(a) * 39.6] }); }
  }
  const D = []; const dn = near ? 11 : 2; for (let i = 0; i <= dn; i++) { const a = (i / dn) * Math.PI / 2; D.push([Math.max(0.02, 35.6 * Math.pow(Math.sin(a), 0.92)), 48 - 24.5 * Math.pow(Math.cos(a), 0.92)]); }
  m.lathe(D, n, 0, 0, MAT.dome, { about: [0, 50, 0] });
  // RTK puck on a short mast behind the hatch
  const z = 51; if (near) {
    m.lathe([[9.5, 97], [9.3, 100.4], [8.2, 101.8], [5.6, 102.8], [4.2, 105], [3.7, 109], [3.7, 114], [5.2, 116], [8, 117]], 18, 0, z, MAT.poly, { about: [0, 107, z] });
    m.lathe([[6, 116.8], [15.6, 116.8], [17.3, 117.3], [18.2, 118.4], [18.4, 119.8], [18.4, 124.4], [18, 126.2], [17, 127.6], [15.2, 128.6], [11, 129.4], [5, 129.8], [0.02, 129.9]], 30, 0, z, MAT.puck);
    for (const [x, zz] of [[37.2, 37], [-37.2, 37], [33.5, -45], [-33.5, -45]]) { const q = shape([x, 100.2, zz]); screw(m, q[0], q[1] - 0.6, q[2], 2.5); }
  } else {
    m.lathe([[4.4, 101], [4.4, 117]], 4, 0, z, MAT.poly); m.lathe([[12, 116.8], [18.4, 119], [18.2, 126.5], [0.1, 129.6]], 7, 0, z, MAT.puck);
  }
}

// Under about 45 pixels wide: the same outline in a third of the triangles, blades as thin sheets, seen from both sides.
function thin(m) {
  const o = outline(1, 1), hull = [[52.8, 36, 52, 20], [71, 50.2, 66.2, 28], [98.6, 42.6, 58.6, 23.6], [104.4, 0.1, 0.1, 0.05, -4]];
  m.grid(3, o.n, (i, j) => { const [y, w, l, r, cz = 0] = hull[i], q = o.pt(j, w, l, r); return shape([q[0], y, q[1] + cz]); }, MAT.shell, { about: [0, 78, 0] });
  m.lathe([[0.02, 23.5], [26, 30.5], [35.6, 48]], 6, 0, 0, MAT.dome, { about: [0, 50, 0] }); m.lathe([[4.4, 101], [4.4, 117]], 3, 0, 51, MAT.poly); m.lathe([[12, 116.8], [18.4, 121], [0.1, 129.6]], 5, 0, 51, MAT.puck);
  return ROTORS.map(([sx, sz, spin], k) => {
    const d = nrm([sx, 0, sz]), s = [-d[2], 0, d[0]], at = (r, y) => [d[0] * r, y, d[2] * r], mx = sx * MOTOR, mz = sz * MOTOR, L = Math.SQRT2 * MOTOR, bar = (list, b, mat) => m.loft(list.map(([r, y, w, h]) => ({ c: at(r, y), a: s, b, w, h, r: 1 })), 0, mat);
    bar([[56, 74.5, 13, 9.6], [200, 76.5, 7.4, 4.7]], [0, 1, 0], MAT.carbon); m.lathe([[16, 68], [14, 99], [0.5, 101.5]], 5, mx, mz, MAT.bell); bar([[L + 5.5, 70, 5.6, 3.8], [L + 3, 0, 4.6, 4.2]], d, MAT.poly); bar([[L - 44, 73, 4.6, 3], [L + 2, 10, 3.4, 2.4]], nrm([d[0], 0.6, d[2]]), MAT.poly);
    return () => { for (const side of [1, -1]) m.grid(2, 1, (i, j) => { const r = [6, 56, 100][i], c = chord(r) * 1.04, b = pitch(r), q = (0.62 - 0.87 * j - 0.1 * sm(60, 100, r)) * c, h = 0; return [mx + side * r, ROTOR_Y - q * Math.sin(b) + h * Math.cos(b), mz + side * spin * (q * Math.cos(b) + h * Math.sin(b))]; }, MAT.blade, { rotor: k + 1, flag: 1, wrap: false, about: [mx, 0, mz] }); };
  });
}

export function build(near = true) {
  const m = new Mesh(); if (near !== 'far') { body(m, near); common(m, near); }
  const blades = near === 'far' ? thin(m) : ROTORS.map((_, k) => arm(m, k, near)), cut = m.i.length; blades.forEach((f) => f());
  const n = m.p.length / 3, pos = new Float32Array(n * 3), nrmS = new Int16Array(n * 4), info = new Uint8Array(m.f);
  for (let i = 0; i < n; i++) { pos[i * 3] = m.p[i * 3] / 1000; pos[i * 3 + 1] = (m.p[i * 3 + 1] - LAMP_Y) / 1000; pos[i * 3 + 2] = m.p[i * 3 + 2] / 1000; for (let k = 0; k < 3; k++) nrmS[i * 4 + k] = Math.round(m.n[i * 3 + k] * 32767); }
  return { count: n, pos, nrm: nrmS, info, idx: n > 65535 ? new Uint32Array(m.i) : new Uint16Array(m.i), opaque: [0, cut], blades: [cut, m.i.length - cut], triangles: m.i.length / 3 };
}

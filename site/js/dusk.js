// The second dusk: takeoff in colour. The amber lamp sets the sheet alight, it burns like a sunset, folds into curtains, closes to a dome over the visitor and opens to a crown.
// Everything follows from f, the film second since F.lift, so it runs backward as well. Places in metres, colours linear rgb.
const TAU = Math.PI * 2, clamp = (x) => (x < 0 ? 0 : x > 1 ? 1 : x), smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); }, smoother = (x) => { x = clamp(x); return x * x * x * (x * (6 * x - 15) + 10); };
// When each part begins, in f. LONG.lift in show.js is END.
export const DUSK = { lit: 5, burn: 13, fold: 22, close: 37, open: 53, cool: 57, end: 64 };
const WHITE = [1, 0.70, 0.38], ICE = [0.80, 0.90, 1];
const SUN = [[0, 1, 0.20, 0.02], [0.24, 1, 0.08, 0.05], [0.48, 1, 0.05, 0.26], [0.72, 0.42, 0.06, 0.95], [1, 0.05, 0.14, 0.80]]; // a sunset from the horizon up
const NORTH = [[0, 0.16, 1, 0.42], [0.25, 0.07, 0.90, 0.48], [0.55, 0.05, 0.46, 0.68], [1, 0.36, 0.15, 0.80]]; // northern lights from the lower edge up: green, then a breath of blue and violet
const ROSE = [[0, 1, 0.10, 0.16], [0.28, 0.90, 0.08, 0.55], [0.52, 0.26, 0.12, 1], [0.76, 0.03, 0.55, 0.85], [1, 0.70, 0.92, 1]]; // the dome from the rim up
const ramp = (R, x, o) => { x = clamp(x); let i = 0; while (i < R.length - 2 && x > R[i + 1][0]) i++; const a = R[i], b = R[i + 1], k = smooth((x - a[0]) / (b[0] - a[0])); for (let c = 0; c < 3; c++) o[c] = a[c + 1] + (b[c + 1] - a[c + 1]) * k; };
const hash = (x, y) => { let h = Math.imul(x, 0x9E3779B1) + Math.imul(y, 0x6C62272F) | 0; h = Math.imul(h ^ (h >>> 15), 0x7FB5D329); h = Math.imul(h ^ (h >>> 13), 0x4B1D8E67); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }; // as hash2 in parts/kit.js
const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; };
const wave1 = (x) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return hash(i, 77) * (1 - u) + hash(i + 1, 77) * u; };
const cloud = (x, y) => clamp((noise(x, y) * 0.62 + noise(x * 2.1 + 9, y * 2.1 + 4) * 0.38 - 0.5) * 2 + 0.5);

// square rings become round ones, evenly spaced: s from the middle, a round it
const ring = (x, z) => { const q = Math.PI / 4; return { s: Math.max(Math.abs(x), Math.abs(z)), a: Math.abs(x) > Math.abs(z) ? (x > 0 ? 0 : 4 * q) + q * (z / x) : z === 0 ? 0 : (z > 0 ? 2 : 6) * q - q * (x / z) }; };

// light of one fold of the northern lights at row r and height h: patches that wander, rays that come and go, dying away upward
const foldLight = (fold, r, f, h) => { const o = fold * 13, patch = smooth((wave1(r * 0.085 + o - f * 0.09) - 0.12) / 0.6), ray = wave1(r * 0.52 + o * 1.7 + f * 0.30) * 0.6 + wave1(r * 1.05 + o - f * 0.38) * 0.4; return Math.exp(-h / (0.16 + 0.62 * ray * (0.35 + 0.65 * patch))) * (0.28 + 0.72 * patch) * (0.45 + 0.75 * ray); };

export function createDusk(n, cols, rows, pad, hero, rnd) {
  const narrow = cols < 40, uc = (cols - 1) / 2, vc = (rows - 1) / 2, wide = narrow ? 1.33 : 1, RX = narrow ? 50 : 68, RZ = 68, CZ = 70, hr = (hero / cols) | 0, hc = hero % cols, a = [0, 0, 0], b = [0, 0, 0];
  // what never changes: how far out in the dome a machine is, and which way
  const S = new Float32Array(n), PH = new Float32Array(n), Q = new Float32Array(n), H = new Float32Array(n), SIN1 = Math.sin(1.05), COS1 = Math.cos(1.05);
  for (let i = 0; i < n; i++) {
    const c = i % cols, r = (i / cols) | 0, x = (c - uc) / (uc + 0.5), z = (r - vc) / (vc + 0.5), o = ring(x, z); S[i] = o.s; PH[i] = o.a;
    Q[i] = Math.hypot(c - hc, r - hr); const D = Math.max(6, 156 - (14 + 2 * r)); H[i] = clamp((Math.atan((20 + 0.25 * r) / D) - 0.14) / 0.95); // H: how high in the picture the row stands, seen from the back of the field
  }
  if (narrow) {
    const m = Math.floor(Math.sqrt(n)), k = Math.ceil(n / m), over = m * k - n, slot = []; for (let r = 0, q = 0; r < k; r++) for (let c = 0; c < m; c++) { if (r === k - 1 && ((c * over) / m | 0) !== (((c + 1) * over) / m | 0) && q < over) { q++; continue; } slot.push(ring((c - (m - 1) / 2) / (m / 2), (r - (k - 1) / 2) / (k / 2))); }
    slot.forEach((o) => { o.x = o.s * Math.cos(o.a); o.z = o.s * Math.sin(o.a); }); slot.sort((p, q) => p.x - q.x); for (let c = 0; c < cols; c++) slot.slice(c * rows, (c + 1) * rows).sort((p, q) => p.z - q.z).forEach((o, r) => { const i = r * cols + c; S[i] = o.s; PH[i] = o.a; });
  }
  const leaves = (i) => 1.9 + ((i / cols) | 0) * 0.15 + rnd[i] * 0.2, flat = (r, t) => 21 + 0.25 * r + 1.4 * Math.sin(t * 0.9 - r * 0.2);
  // P: places, G: light, C: colours, up: how far the amber machine's own climb is, floor: the lamp's height on its pad
  return function pose(P, G, C, f, t, up, rest) {
    const D = DUSK, R = 62 * Math.pow(clamp((f - D.lit) / 11), 1.5), burn = smooth((f - D.burn) / 4), turn = 0.7854 * smooth((f - D.close) / (D.end - D.close)), sway = f * 0.35, cool = f - D.cool, lull = 1 - 0.2 * smooth((f - D.close + 1) / 3) * (1 - smooth((f - D.close - 4) / 4));
    // the amber one's own way: up with its row, then to the top of the dome, where all ribs meet, and down below the crown. The others make room for it
    const X0 = pad[hero * 3], Z0 = pad[hero * 3 + 2], y1 = 27.2 + 1.5 * Math.sin(t * 0.9 - hr * 0.2), k0 = smoother((f - D.close + 6) / 12), AX = X0 * (1 - k0), AZ = Z0 - 7 * up + (CZ - Z0 + 7 * up) * k0, y2 = rest + 1.35 + (y1 - rest - 1.35) * up, AY = y2 + (51 + (22 - 51) * smoother((f - D.open - 1.2) / 9.8) - y2) * k0;
    for (let i = 0, j = 0; i < n; i++, j += 3) {
      const r = (i / cols) | 0, at = leaves(i), s = S[i], X = pad[j], Z = pad[j + 2], e = i === hero ? up : smoother((f - at) / 8.2); let x = X, z = Z, y = f > at || i === hero ? rest + 0.06 + (flat(r, t) - rest) * e : rest;
      const wc = smoother((f - D.fold - 0.05 * r) / 9.5), wd = smoother((f - D.close - 0.5 * s) / 10), we = smoother((f - D.open - 1.2 * (1 - s)) / 9.8), p = (TAU * X * wide) / 42 + 0.75 * Math.sin(0.043 * Z - sway * 0.8) + (narrow ? 0.18 : 0.35) * Math.sin(0.093 * Z + 0.045 * X + sway * 0.6 + 1);
      if (wc > 0 && wd < 1) { const cp = Math.cos(p), big = (narrow ? 9 : 13) * (0.84 + 0.16 * Math.sin(0.05 * Z - 0.037 * X + sway * 0.5)); x += (X * wide + 2 * Math.sin(2 * p) - x) * wc; y += (24 + 0.06 * r + big * cp - y) * wc; }
      if (wd > 0) {
        const ph = PH[i] + turn, k = Math.sin(1.05 * s) / SIN1, rib = Math.cos(8 * ph), ca = Math.cos(ph), sa = Math.sin(ph); let dx = RX * k * ca, dz = CZ + RZ * k * sa, dy = 21 + 33 * ((Math.cos(1.05 * s) - COS1) / (1 - COS1)) + 4.5 * s * s * rib;
        if (we > 0) { const cx = (RX + 8) * s * ca, cz = CZ + (RZ + 8) * s * sa, cy = 27 + 21 * Math.pow(s, 1.6) + 7 * s * s * rib; dx += (cx - dx) * we; dz += (cz - dz) * we; dy += (cy - dy) * we; }
        x += (dx - x) * wd; y += (dy - y) * wd; z += (dz - z) * wd;
      }
      if (i === hero) { x = AX; y = AY; z = AZ; } else if (y > rest + 5) { const u = x - AX, v = y - AY, w = z - AZ, d2 = u * u + v * v + w * w; if (d2 < 25) { const g = Math.pow(1 + (14 * Math.min(1, (25 - d2) / 9) * smooth((y - rest - 5) / 4)) / (d2 * d2 + 0.05), 0.25); x = AX + u * g; y = AY + v * g; z = AZ + w * g; } }
      P[j] = x; P[j + 1] = y; P[j + 2] = z;

      // light and colour. First white and low, so that there is something for the colour to beat
      let g = 0.5 * smooth((f - at + 0.9) / 0.35); a[0] = WHITE[0]; a[1] = WHITE[1]; a[2] = WHITE[2];
      const lit = smooth((R - Q[i]) / 6);
      if (lit > 0) { // the ring that runs out from the amber lamp, and the burning sheet behind it
        const cl = cloud(((i % cols) - uc) * (narrow ? 0.075 : 0.052) + 0.06 * f, H[i] * 3.4 - 0.05 * f + 7), h = H[i] * 0.95 + 0.62 * (0.5 - cl), edge = clamp((cl - cloud(((i % cols) - uc) * (narrow ? 0.075 : 0.052) + 0.06 * f, H[i] * 3.4 - 0.05 * f + 7.25)) * 5), d = R - Q[i], w = Math.exp(-d * d / 18) + 0.4 * Math.exp(-((d - 11) ** 2) / 18);
        ramp(SUN, h, b); for (let c = 0; c < 3; c++) a[c] += (b[c] - a[c]) * lit; const under = (0.5 * w + (0.62 * edge + 0.45 * smooth((cl - 0.68) / 0.3) * (1 - 0.6 * H[i])) * burn) * lit; a[0] += (1 - a[0]) * under; a[1] += (0.50 - a[1]) * under; a[2] += (0.30 - a[2]) * under; g = Math.min(1, g * 2) * (0.5 + (0.07 + 1.75 * cl * cl * cl + 0.35 * edge - 0.5) * burn * lit + 0.6 * w * (1 - burn * 0.6) * lit);
      }
      const fc = f - D.fold - 0.095 * r - 0.012 * Math.abs((i % cols) - uc), kc = smooth(fc / 1.1); // the curtains come up green behind a front that runs from the city to the visitor; ahead of it the fire burns down
      if (fc > -3) g *= 1 - 0.55 * smooth((fc + 3) / 3);
      if (kc > 0) { const h = 0.5 + 0.5 * Math.cos(p), q0 = p / TAU, own = Math.floor(q0), u = q0 - own, share = 0.5 * smooth(1 - Math.min(u, 1 - u) / 0.22); let glow = foldLight(own, r, f, h); if (share > 0) glow += (foldLight(u > 0.5 ? own + 1 : own - 1, r, f, h) - glow) * share; ramp(NORTH, h, b); for (let c = 0; c < 3; c++) a[c] += (b[c] - a[c]) * kc; g += (0.04 + 1.05 * glow + 0.7 * Math.exp(-(((fc - 0.7) / 0.55) ** 2)) - g) * kc; }
      const fd = f - D.close - 1.5 - 6.5 * (1 - s), kd = smooth(fd / 1.3); // from the rim up, in at the keystone last
      if (kd > 0) { const star = Math.cos(8 * (PH[i] + 0.10 * Math.sin(f * 0.23))), wave = 0.5 + 0.5 * Math.sin(9.5 * s - 0.95 * f + 1.5 * star * s), arm = 0.5 + 0.5 * Math.cos(16 * PH[i] + 5 * s + 0.5 * f), h = clamp(1 - s + 0.30 * (wave - 0.5) + 0.10 * star); ramp(ROSE, h, b); for (let c = 0; c < 3; c++) a[c] += (b[c] - a[c]) * kd; g += (0.30 + 2.5 * wave * wave * wave * (0.4 + 0.6 * arm) + 0.3 * (1 - s) + 1.2 * Math.exp(-(((fd - 0.8) / 0.7) ** 2)) - g) * kd; }
      const fx = cool - 4.5 * s, kx = smooth(fx / 1.6); if (kx > 0) { for (let c = 0; c < 3; c++) a[c] += (ICE[c] - a[c]) * kx; g += (0.7 + 0.9 * Math.exp(-(((fx - 0.9) / 0.7) ** 2)) - g) * kx; } // from the heart out it turns to the white of the birds
      g *= lull; if (f > D.lit) g *= 1 - 0.88 * Math.exp(-(Q[i] * Q[i]) / 11) * (1 - kd) * smooth((f - D.lit) / 1.5); // room for the one amber lamp
      G[i] = g; C[j] = a[0]; C[j + 1] = a[1]; C[j + 2] = a[2];
    }
  };
}

// The far shore: an invented harbour city, generated once. Everything a viewer in front of z = -850 can see, nothing else.
// buildCity() -> { verts (32 byte vertices), index, lines (thin members), lights (windows, lamps, beacons) }
//
// Plan, left to right as seen from the bank: suspension bridge leaving to the left, gasholder frame, old port with gables
// and a church spire, a low quiet middle (the swarm flies above it), the business district, container cranes, power station.
import { rng } from './gl.js';

export const SHORE = -900, QUAY = 2.6;
const MATTE = 0, MASONRY = 1, GLASS = 2, RIBBON = 3, LAND = 4;
const TAU = Math.PI * 2, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), gauss = (x, m, s) => Math.exp(-((x - m) * (x - m)) / (2 * s * s));

// linear lamp colours
const K27 = [1, 0.54, 0.21], K30 = [1, 0.63, 0.31], K35 = [1, 0.74, 0.46], K40 = [0.98, 0.83, 0.62], K55 = [0.8, 0.92, 1], TV = [0.4, 0.58, 1], SODIUM = [1, 0.5, 0.15], RED = [1, 0.045, 0.02];

export function buildCity({ seed = 11, bank = true } = {}) {
  let R = rng(seed);
  const U = (a, b) => a + (b - a) * R(), pick = (a) => a[(R() * a.length) | 0], chance = (p) => R() < p, logn = (s) => Math.exp(s * (R() + R() + R() - 1.5) * 1.6);

  // ---- mesh buffers
  let cap = 1 << 16, nv = 0, ab = new ArrayBuffer(cap * 32), F = new Float32Array(ab), I8 = new Int8Array(ab), B = new Uint8Array(ab), ix = new Uint32Array(1 << 18), ni = 0;
  const lines = [], lights = [], lamps = [];
  const m = { seed: 0, style: MATTE, glow: 0, lamp: 0, alb: 0.3, tone: 0.5, fh: 3.4, bw: 3 };
  const mat = (o) => Object.assign(m, { seed: R(), style: MATTE, glow: 0, lamp: 0, alb: 0.3, tone: 0.5, fh: 3.4, bw: 3 }, o);
  const vert = (x, y, z, n, u, w, lamp = m.lamp) => {
    if (nv === cap) { cap *= 2; const nb = new ArrayBuffer(cap * 32); new Uint8Array(nb).set(B); ab = nb; F = new Float32Array(ab); I8 = new Int8Array(ab); B = new Uint8Array(ab); }
    const o = nv * 8, b = nv * 32; F[o] = x; F[o + 1] = y; F[o + 2] = z; I8[b + 12] = n[0] * 127; I8[b + 13] = n[1] * 127; I8[b + 14] = n[2] * 127; F[o + 4] = u; F[o + 5] = w;
    B[b + 24] = m.seed * 255; B[b + 25] = m.style; B[b + 26] = clamp(m.glow) * 255; B[b + 27] = clamp(lamp) * 255; B[b + 28] = m.alb * 255; B[b + 29] = m.tone * 255; B[b + 30] = (m.fh - 2.5) / 2.5 * 255; B[b + 31] = (m.bw - 1) / 7 * 255;
    return nv++;
  };
  const tri = (a, b, c) => {
    if (ni + 3 > ix.length) { const n = new Uint32Array(ix.length * 2); n.set(ix); ix = n; }
    const ao = a * 8, bo = b * 8, co = c * 8, ab = a * 32;
    const ux = F[bo] - F[ao], uy = F[bo + 1] - F[ao + 1], uz = F[bo + 2] - F[ao + 2], vx = F[co] - F[ao], vy = F[co + 1] - F[ao + 1], vz = F[co + 2] - F[ao + 2];
    if ((uy * vz - uz * vy) * I8[ab + 12] + (uz * vx - ux * vz) * I8[ab + 13] + (ux * vy - uy * vx) * I8[ab + 14] < 0) { const t = b; b = c; c = t; }
    ix[ni++] = a; ix[ni++] = b; ix[ni++] = c;
  };
  const line = (a, b, r) => lines.push(a[0], a[1], a[2], b[0], b[1], b[2], r);
  // light: position, width, height, yaw (99 = faces the camera), colour, blink (0 steady, >0 phase, <0 moves along x with that speed)
  const light = (x, y, z, w, h, yaw, c, k, blink = 0) => lights.push(x, y, z, w, h, yaw, c[0] * k, c[1] * k, c[2] * k, blink);
  const beacon = (x, y, z, k = 1) => light(x, y, z, 0.55, 0.55, 99, RED, 30 * k, 0.05 + 0.9 * R());

  // ---- local frame of the building being made
  const T = { x: 0, z: 0, c: 1, s: 0, y: QUAY, a: 0 };
  const at = (x, z, yaw = 0, y = QUAY) => { T.x = x; T.z = z; T.c = Math.cos(yaw); T.s = Math.sin(yaw); T.y = y; T.a = yaw; };
  const W = (lx, lz) => [T.x + lx * T.c + lz * T.s, T.z - lx * T.s + lz * T.c];
  const face = (p, u) => { // polygon p of [x,y,z] world, flat normal pointing away from the inside, hidden ones dropped
    const e = [p[1][0] - p[0][0], p[1][1] - p[0][1], p[1][2] - p[0][2]], q = p[p.length - 1], f = [q[0] - p[0][0], q[1] - p[0][1], q[2] - p[0][2]];
    let n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]; const l = Math.hypot(...n) || 1; n = n.map((v) => v / l);
    return { n, add: () => { const id = p.map((v, i) => vert(v[0], v[1], v[2], n, u ? u[i][0] : v[0], u ? u[i][1] : v[2])); for (let i = 1; i + 1 < id.length; i++) tri(id[0], id[i], id[i + 1]); } };
  };
  // vertical prism; poly is counter-clockwise seen from above with +z toward the viewer: [x,z]. y1 may be an array (sloped top).
  const prism = (poly, y0, y1, { top = poly, cap = true, prog = null, base = 0 } = {}) => {
    const n = poly.length, Y = (i) => (Array.isArray(y1) ? y1[i % n] : y1); let run = 0;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, a = W(...poly[i]), b = W(...poly[j]), ta = W(...top[i]), tb = W(...top[j]), len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const nz = -(b[0] - a[0]) / (len || 1) * -1; // outward normal z for this winding
      if (len > 0.01 && nz > -0.12) {
        const h0 = y0 - base, f = face([[a[0], T.y + y0, a[1]], [b[0], T.y + y0, b[1]], [tb[0], T.y + Y(j), tb[1]], [ta[0], T.y + Y(i), ta[1]]], [[run, h0], [run + len, h0], [run + len, Y(j) - base], [run, Y(i) - base]]);
        f.add(); if (prog) lit(a, b, T.y + y0, T.y + Math.min(Y(i), Y(j)), f.n, prog, y0 - base < 1, ta, tb);
      }
      run += len;
    }
    if (cap) { const s = m.style, g = m.glow; m.style = MATTE; m.glow = 0; face(top.map((p, i) => { const w = W(...p); return [w[0], T.y + Y(i), w[1]]; })).add(); m.style = s; m.glow = g; }
  };
  const rect = (w, d, ox = 0, oz = 0) => [[ox - w / 2, oz + d / 2], [ox + w / 2, oz + d / 2], [ox + w / 2, oz - d / 2], [ox - w / 2, oz - d / 2]];
  const cham = (w, d, c, ox = 0, oz = 0) => [[-w / 2 + c, d / 2], [w / 2 - c, d / 2], [w / 2, d / 2 - c], [w / 2, -d / 2 + c], [w / 2 - c, -d / 2], [-w / 2 + c, -d / 2], [-w / 2, -d / 2 + c], [-w / 2, d / 2 - c]].map((p) => [p[0] + ox, p[1] + oz]);
  const ngon = (r, n, ox = 0, oz = 0, ph = 0, rz = r) => Array.from({ length: n }, (_, i) => [ox + Math.sin(ph + i / n * TAU) * r, oz + Math.cos(ph + i / n * TAU) * rz]);
  const box = (w, d, y0, y1, ox = 0, oz = 0, o) => prism(rect(w, d, ox, oz), y0, y1, o);
  const plain = (fn) => { const s = m.style, g = m.glow; m.style = MATTE; m.glow = 0; fn(); m.style = s; m.glow = g; };
  const gable = (w, d, y, h, along = 'z', ox = 0, oz = 0, over = 0.4) => plain(() => { // ridge along local z (gable end faces the viewer) or x
    const p = (x, yy, z) => { const q = W(ox + x, oz + z); return [q[0], T.y + yy, q[1]]; }, a = w / 2 + (along === 'z' ? over : 0), b = d / 2 + (along === 'x' ? over : 0);
    if (along === 'z') { face([p(-a, y, b), p(a, y, b), p(0, y + h, b)]).add(); face([p(a, y, b), p(a, y, -b), p(0, y + h, -b), p(0, y + h, b)]).add(); face([p(-a, y, -b), p(-a, y, b), p(0, y + h, b), p(0, y + h, -b)]).add(); }
    else { face([p(-a, y, b), p(a, y, b), p(a, y + h, 0), p(-a, y + h, 0)]).add(); face([p(a, y, b), p(a, y, -b), p(a, y + h, 0)]).add(); face([p(-a, y, -b), p(-a, y, b), p(-a, y + h, 0)]).add(); face([p(a, y, -b), p(-a, y, -b), p(-a, y + h, 0), p(a, y + h, 0)]).add(); }
  });
  const hip = (w, d, y, h, tw, td, ox = 0, oz = 0) => plain(() => prism(rect(w, d, ox, oz), y, y + h, { top: rect(tw, td, ox, oz), cap: tw > 0.5 }));
  const mast = (lx, y0, y1, r = 0.35, lz = 0) => { const p = W(lx, lz); line([p[0], T.y + y0, p[1]], [p[0], T.y + y1, p[1]], r); return [p[0], T.y + y1, p[1]]; };
  const clutter = (w, d, y, k = 1) => plain(() => { // what really sits on roofs: lift overruns, plant, tanks, aerials
    m.alb *= 0.8; const n = 1 + ((R() * 2.6 * k) | 0);
    for (let i = 0; i < n; i++) { const bw = w * U(0.14, 0.42), bd = d * U(0.25, 0.6), h = U(1.8, 4.6) * (0.7 + 0.3 * k); box(bw, bd, y, y + h, U(-0.5, 0.5) * (w - bw) * 0.86, U(-0.5, 0.5) * (d - bd) * 0.8); }
    if (chance(0.45 * k)) for (let i = 0, c = 1 + R() * 3; i < c; i++) mast(U(-0.4, 0.4) * w, y, y + U(4, 11), U(0.08, 0.16));
  });

  // ---- lit windows. A wall from a to b (world x,z), floors from y0 to y1. Few, and in groups that have a reason.
  const lit = (a, b, y0, y1, n, prog, ground, ta = a, tb = b) => {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]), fh = m.fh, bays = Math.max(1, Math.floor(len / m.bw)), bw = len / bays, floors = Math.floor((y1 - y0 - 1) / fh); if (floors < 1 || n[2] < -0.05) return;
    const yaw = Math.atan2(n[0], n[2]);
    const win = (i, f, w, h, c, k, up = 0.5) => { const s = (i + 0.5) / bays, y = (f + up) * fh, q = y / (y1 - y0), lx = a[0] + (ta[0] - a[0]) * q, lz = a[1] + (ta[1] - a[1]) * q, rx = b[0] + (tb[0] - b[0]) * q, rz = b[1] + (tb[1] - b[1]) * q; light(lx + (rx - lx) * s + n[0] * 0.2, y0 + y, lz + (rz - lz) * s + n[2] * 0.2, w, h, yaw, c, k); };
    if (prog.homes) { // homes: stacks of kitchens and living rooms, most dark
      const mood = prog.homes * logn(0.7), col = Array.from({ length: bays }, () => pick([0, 0.3, 0.8, 1.2, 2.4]));
      for (let f = ground ? 1 : 0; f < floors; f++) for (let i = 0; i < bays; i++) if (R() < 0.075 * mood * col[i]) {
        const c = R() < 0.06 ? TV : pick([K27, K27, K30, K30, K35, K40]), wide = chance(0.25); win(i, f, wide ? bw * 0.8 : Math.min(1.5, bw * 0.5), wide ? 1.9 : 1.5, c, 0.62 * logn(0.8) * (c === TV ? 0.35 : 1));
      }
    }
    if (prog.office) { // offices: a floor left on, a team working late, otherwise dark glass
      const c0 = pick([K30, K35, K35, K40, K40, K55]);
      for (let k = 0; k < prog.office * floors / 14; k++) if (chance(0.62)) {
        const f = (R() * floors) | 0, whole = chance(0.4), i0 = whole ? 0 : (R() * bays * 0.7) | 0, i1 = whole ? bays : Math.min(bays, i0 + 2 + R() * bays * 0.45), g = 0.42 * logn(0.6);
        for (let i = i0; i < i1; i++) if (R() > 0.1) win(i, f, bw * 0.84, 1.8, c0, g * U(0.55, 1.15), 0.55);
      }
      for (let k = 0; k < floors * bays * 0.006 * prog.office; k++) win((R() * bays) | 0, (R() * floors) | 0, bw * 0.84, 1.7, pick([K30, K35, K40]), 0.5 * logn(0.7), 0.55);
    }
    if (prog.stair && len > 7) { const i = Math.min(bays - 1, (bays * (0.2 + 0.6 * R())) | 0), c = pick([K30, K35, [0.9, 0.96, 0.66]]), k = 0.24 * logn(0.8) * prog.stair; for (let f = 0; f < floors; f++) if (R() > 0.2) win(i, f, 0.8, 1, c, k * U(0.7, 1.2), 0.95); }
    if (prog.shop && ground && n[2] > 0.3) for (let i = 0; i < bays; i++) if (R() < prog.shop) win(i, 0, bw * U(0.4, 0.85), U(1.6, 2.5), pick([K27, K27, K30, K35]), 0.5 * logn(1.1), U(0.4, 0.5));
    if (prog.crown) { const w = len - 1; light((a[0] + b[0]) / 2 + n[0] * 0.3, y1 - 0.9, (a[1] + b[1]) / 2 + n[2] * 0.3, w, 0.5, yaw, prog.crownC || K40, prog.crown); }
  };

  // ---- quay lamps first: trees, wall and promenade are lit by them
  const LAMPZ = SHORE - 5.5;
  for (let x = -1760; x < 1500; x += 27) if (R() < 0.45 + 0.5 * Math.sin(x * 0.011 + 1) ** 2) lamps.push([x + U(-3, 3), QUAY + U(5.4, 7), LAMPZ, x > 660 ? K40 : pick([SODIUM, K27, K27, K30]), 0.8 * logn(0.9)]);
  const lampAt = (x, y, z, n) => { let e = 0; for (const l of lamps) { const dx = l[0] - x; if (dx > 45 || dx < -45) continue; const dy = l[1] - y, dz = l[2] - z, q = dx * dx + dy * dy + dz * dz + 5; e += l[4] * Math.max(0.12, n ? (dx * n[0] + dy * n[1] + dz * n[2]) / Math.sqrt(q) : 0.5) / q; } return clamp(e * 24); };
  for (const l of lamps) { light(l[0], l[1], l[2], 0.42, 0.42, 99, l[3], 26 * l[4]); line([l[0], QUAY, l[2]], [l[0], l[1], l[2]], 0.09); }

  // land and quay wall
  mat({ style: LAND, alb: 0.12 }); at(0, 0);
  const flat = (x0, z0, x1, z1, y) => { const n = [0, 1, 0], k = [vert(x0, y, z0, n, x0, z0), vert(x1, y, z0, n, x1, z0), vert(x1, y, z1, n, x1, z1), vert(x0, y, z1, n, x0, z1)]; tri(k[0], k[1], k[2]); tri(k[0], k[2], k[3]); };
  flat(-3600, SHORE - 14, 3600, -3700, QUAY);
  for (let x = -1800; x < 1800; x += 9) { // wall and promenade carry the lamp pools
    const n = [0, 0, 1], e = [0, 1, 0], L = (xx, y, z, q) => lampAt(xx, y, z, q);
    const a = vert(x, -0.4, SHORE, n, x, 0, L(x, 0, SHORE, n)), b = vert(x + 9, -0.4, SHORE, n, x + 9, 0, L(x + 9, 0, SHORE, n)), c = vert(x + 9, QUAY + 0.5, SHORE, n, x + 9, 3, L(x + 9, 2, SHORE + 1, n)), d = vert(x, QUAY + 0.5, SHORE, n, x, 3, L(x, 2, SHORE + 1, n)); tri(a, b, c); tri(a, c, d);
    const g = vert(x, QUAY, SHORE - 1, e, x, 0, L(x, QUAY, SHORE - 5, e)), h = vert(x + 9, QUAY, SHORE - 1, e, x + 9, 0, L(x + 9, QUAY, SHORE - 5, e)), i = vert(x + 9, QUAY, SHORE - 14, e, x + 9, 14, L(x + 9, QUAY, SHORE - 14, e)), j = vert(x, QUAY, SHORE - 14, e, x, 14, L(x, QUAY, SHORE - 14, e)); tri(g, h, i); tri(g, i, j);
  }
  mat({ style: LAND, alb: 0.14 });
  for (const s of [-1, 1]) { const x0 = s < 0 ? -3600 : 1800, x1 = s < 0 ? -1800 : 3600, n = [0, 0, 1], a = vert(x0, -0.4, SHORE, n, 0, 0), b = vert(x1, -0.4, SHORE, n, 0, 0), c = vert(x1, 3, SHORE, n, 0, 3), d = vert(x0, 3, SHORE, n, 0, 3); tri(a, b, c); tri(a, c, d); flat(x0, SHORE, x1, SHORE - 14, QUAY); }

  // ---- trees: clumps of lumpy crowns, lit from below by the lamps
  const ICO = (() => { // icosahedron, one subdivision
    const t = (1 + Math.sqrt(5)) / 2; let v = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map((p) => { const l = Math.hypot(...p); return p.map((q) => q / l); });
    let f = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
    const mid = {}, o = []; const M = (a, b) => { const k = a < b ? a + '_' + b : b + '_' + a; if (mid[k] == null) { const p = v[a].map((q, i) => q + v[b][i]), l = Math.hypot(...p); mid[k] = v.push(p.map((q) => q / l)) - 1; } return mid[k]; };
    for (const [a, b, c] of f) { const x = M(a, b), y = M(b, c), z = M(c, a); o.push([a, x, z], [b, y, x], [c, z, y], [x, y, z]); } return { v, f }; // the 20 plain faces: a crown is 4 pixels wide at the nearest
  })();
  const lump = (x, y, z, rx, ry, rz, rough = 0.34) => {
    const lit = m.lampLit, id = ICO.v.map((p, i) => { const k = (1 + (R() - 0.5) * 2 * rough * 0.62) * 1.09; if (i > 11) return 0; const q = [x + p[0] * rx * k, y + p[1] * ry * k, z + p[2] * rz * k]; return vert(q[0], q[1], q[2], p, 0, 0, lit ? lampAt(q[0], q[1], q[2], p) * 0.8 : 0); });
    for (const f of ICO.f) if (ICO.v[f[0]][2] + ICO.v[f[1]][2] + ICO.v[f[2]][2] > (m.front ?? -0.9)) tri(id[f[0]], id[f[1]], id[f[2]]);
  };
  const tree = (x, z, h, y = QUAY) => { const r = h * U(0.24, 0.34), n = 3 + (R() * 2 | 0); for (let i = 0; i < n; i++) { const a = R() * TAU, q = i ? r * 0.72 : 0; lump(x + Math.cos(a) * q, y + h * (i ? U(0.42, 0.72) : 0.68), z + Math.sin(a) * q * 0.7, r * U(0.6, 0.9), r * U(0.55, 0.95), r * 0.7); } line([x, y, z], [x, y + h * 0.5, z], 0.16); };
  mat({ alb: 0.1, tone: 0.3 }); m.lampLit = true;
  for (let x = -640; x < 660; x += U(8, 15)) { const g = gauss(x, -170, 90) + gauss(x, 60, 70) + gauss(x, 420, 60) + gauss(x, -560, 50); if (R() < 0.25 + 0.75 * g) tree(x, SHORE - U(8, 12), U(6, 10.5)); }
  for (let x = -1700; x < -640; x += U(14, 60)) tree(x, SHORE - U(8, 16), U(6, 12));
  for (let i = 0; i < 26; i++) tree(U(-30, 118), SHORE - U(16, 62), U(8, 14)); // the park in the middle
  m.lampLit = false;

  // ---- building types
  const flats = (w, d, h, o = {}) => { mat({ style: MASONRY, alb: U(0.16, 0.34), tone: U(0.3, 0.75), fh: U(2.9, 3.3), bw: U(2.6, 3.6), glow: U(0.3, 0.8), ...o }); box(w, d, 0, h, 0, 0, { prog: { homes: o.homes ?? 0.6, stair: chance(0.2) ? 1 : 0, shop: o.shop ?? 0.06 } }); };
  const oldHouse = (w, d, h) => { // port house: gable to the water, or ridge along it with dormers and chimneys
    flats(w, d, h, { bw: U(2.2, 2.9), shop: chance(0.3) ? 0.4 : 0.03, homes: 0.85, glow: U(0.4, 0.95) }); const t = R(); m.alb *= 0.6;
    if (t < 0.4) gable(w, d, h, w * U(0.45, 0.72), 'z'); else if (t < 0.8) { const rh = U(3.4, 6); gable(w, d, h, rh, 'x'); if (w > 11) for (let i = 0; i < 2; i++) box(1.8, 2.4, h + 0.4, h + rh * 0.62, (i - 0.5) * w * 0.44, d * 0.24); } else { hip(w + 0.4, d + 0.4, h, 3.4, w - 3, d - 4); clutter(w * 0.6, d * 0.5, h + 3.4, 0.5); }
    plain(() => { for (let i = 0; i < 1 + R() * 2; i++) box(U(1, 1.8), 1.2, h, h + U(4.4, 7.4), pick([-0.42, 0.42, 0.2]) * w, U(-0.2, 0.2) * d); });
  };
  const midrise = (w, d, h, o = {}) => { // offices and flats of 6 to 18 floors, often with a stepped top
    const office = o.office ?? chance(0.5); mat({ style: office ? pick([RIBBON, GLASS, MASONRY]) : MASONRY, alb: U(0.14, 0.34), tone: U(0.25, 0.7), fh: office ? 3.7 : 3.1, bw: U(2.6, 4.2), glow: U(0.3, 0.8) });
    const prog = office ? { office: 0.8, stair: chance(0.16) ? 1 : 0, shop: 0.1 } : { homes: 0.55, stair: chance(0.2) ? 1 : 0, shop: 0.07 }, t = R();
    if (t < 0.35 && h > 18) { const h1 = h * U(0.68, 0.85); box(w, d, 0, h1, 0, 0, { prog }); const w2 = w * U(0.5, 0.75), ox = (R() - 0.5) * (w - w2); box(w2, d * 0.7, h1, h, ox, -d * 0.1, { prog: { ...prog, shop: 0 }, base: 0 }); clutter(w2, d * 0.6, h, 0.6); }
    else if (t < 0.55 && w > 24) { const cw = w * 0.2; box(w, d * 0.62, 0, h, 0, -d * 0.19, { prog }); box(cw, d * 0.4, 0, h + U(2.5, 5), pick([-0.4, 0, 0.4]) * w, d * 0.3, { prog: { stair: 1.2 } }); clutter(w * 0.8, d * 0.5, h); }
    else { box(w, d, 0, h, 0, 0, { prog }); clutter(w, d, h); }
  };
  const slab = (w, d, h) => { mat({ style: MASONRY, alb: U(0.2, 0.36), tone: U(0.3, 0.6), fh: 2.9, bw: 3.3, glow: 0.4 }); box(w, d, 0, h, 0, 0, { prog: { homes: 0.75, stair: 1 } }); box(5, 3, 0, h + 4, U(-0.3, 0.3) * w, d / 2 + 1, { prog: { stair: 0.8 } }); clutter(w, d, h, 0.7); };
  const shed = (w, d, h) => { mat({ alb: 0.2, tone: 0.4, glow: 0.45 }); box(w, d, 0, h); const n = Math.max(1, Math.round(w / 16)); for (let i = 0; i < n; i++) gable(w / n, d, h, 3.6, 'z', (i + 0.5 - n / 2) * w / n, 0, 0.1); };
  const crane = (x, z, h, jib, yaw, y = QUAY) => { // tower crane: lattice drawn as chords and braces
    const s = 1.1, c = Math.cos(yaw), k = Math.sin(yaw), p = (u, yy, v = 0) => [x + c * u - k * v, y + yy, z - k * u - c * v]; for (const e of [-s, s]) line(p(e, 0), p(e, h + 1), 0.16);
    for (let yy = 0, i = 0; yy < h - 4; yy += 4.4, i++) line(p(i & 1 ? s : -s, yy), p(i & 1 ? -s : s, yy + 4.4), 0.09);
    const ap = p(0, h + 9); line(p(-s, h), ap, 0.14); line(p(s, h), ap, 0.14); line(p(-jib * 0.32, h + 1.2), p(jib, h + 1.2), 0.2); line(p(0, h + 3.1), p(jib * 0.94, h + 3.1), 0.12); line(ap, p(jib * 0.66, h + 3.1), 0.07); line(ap, p(-jib * 0.3, h + 1.6), 0.07);
    for (let u = 1; u < jib * 0.94; u += 3.4) { line(p(u, h + 1.2), p(u + 1.7, h + 3.1), 0.07); line(p(u + 1.7, h + 3.1), p(u + 3.4, h + 1.2), 0.07); }
    line(p(jib * 0.55, h + 1.2), p(jib * 0.55, h * 0.45), 0.06); at(x, z, yaw, y); mat({ alb: 0.2 }); box(4, 2.6, h - 2.2, h + 1.2, -jib * 0.29, 0); beacon(ap[0], ap[1] + 0.6, ap[2], 0.7);
  };

  // ---- business district, placed by hand
  const tower = {
    slab(w, d, h) { mat({ style: RIBBON, alb: 0.24, tone: 0.45, fh: 3.8, bw: 3.2, glow: 0.6 }); box(w, d, 0, h, 0, 0, { prog: { office: 0.9, stair: 0.7, shop: 0.4 } }); box(w * 0.6, d * 0.6, h, h + 5); clutter(w * 0.5, d * 0.5, h + 5, 0.5); },
    deco(w, d, h, spire = 0) { // brick setbacks, piers, crown, needle
      mat({ style: MASONRY, alb: 0.3, tone: 0.72, fh: 3.7, bw: 2.8, glow: 0.7 }); const s = [[1, 0.42], [0.78, 0.66], [0.58, 0.84], [0.4, 0.95], [0.24, 1]]; let y = 0;
      s.forEach(([k, q], i) => { const yy = h * q; box(w * k, d * k, y, yy, 0, 0, { prog: { office: 0.75, shop: i ? 0 : 0.5, stair: i === 1 ? 0.8 : 0 } }); if (i < 3) for (const e of [-1, 1]) box(w * k * 0.2, d * k * 1.03, y, yy + 3, e * w * k * 0.4, 0); y = yy; });
      hip(w * 0.24, d * 0.24, h, h * 0.05, 0.6, 0.6); if (spire) { mast(0, h * 1.03, h + spire, 0.45); const p = W(0, 0); beacon(p[0], T.y + h + spire + 0.5, p[1], 1.2); }
    },
    wedge(w, d, h, cut = 0.16) { mat({ style: GLASS, alb: 0.12, tone: 0.3, fh: 4, bw: 3, glow: 0.7 }); const b = rect(w, d), t = rect(w * 0.86, d * 0.86), H = [h * (1 - cut), h, h, h * (1 - cut)]; prism(b, 0, H, { top: t, prog: { office: 0.85, shop: 0.6 } }); const p = W(w * 0.4, 0); beacon(p[0], T.y + h + 1, p[1]); },
    round(r, h) { mat({ style: RIBBON, alb: 0.18, tone: 0.4, fh: 3.9, bw: 3, glow: 0.6 }); prism(ngon(r, 18), 0, h, { prog: { office: 0.35 } }); prism(ngon(r * 0.8, 18), h, h + 7); plain(() => prism(ngon(r * 0.98, 18), h + 7, h + 8)); mast(0, h + 8, h + 21, 0.2); },
    twin(w, d, h) { mat({ style: GLASS, alb: 0.13, tone: 0.35, fh: 3.9, bw: 3, glow: 0.6 }); box(w * 0.42, d, 0, h, -w * 0.27, 0, { prog: { office: 0.9 } }); box(w * 0.42, d, 0, h * 0.86, w * 0.27, -d * 0.12, { prog: { office: 0.7 } }); mat({ alb: 0.16 }); box(w * 0.14, d * 0.5, 0, h * 0.93, 0, 0, { prog: { stair: 1 } }); clutter(w * 0.3, d * 0.5, h * 0.93, 0.4); },
    notch(w, d, h) { mat({ style: GLASS, alb: 0.12, tone: 0.25, fh: 4, bw: 3, glow: 0.7 }); prism(cham(w, d, w * 0.18), 0, h * 0.86, { prog: { office: 0.7, shop: 0.5 } }); for (const e of [-1, 1]) prism(rect(w * 0.3, d * 0.6, e * w * 0.27), h * 0.86, e < 0 ? h : h * 0.94, { prog: { office: 0.4 } }); const p = W(-w * 0.27, 0); beacon(p[0], T.y + h + 1, p[1]); },
    pyramid(w, d, h) { mat({ style: MASONRY, alb: 0.28, tone: 0.65, fh: 3.8, bw: 3, glow: 0.6 }); box(w, d, 0, h * 0.8, 0, 0, { prog: { office: 0.8, shop: 0.4, crown: 0.16, crownC: K30 } }); box(w * 0.86, d * 0.86, h * 0.8, h * 0.85); hip(w * 0.86, d * 0.86, h * 0.85, h * 0.17, 0.5, 0.5); const p = W(0, 0); beacon(p[0], T.y + h * 1.03, p[1], 0.8); },
    frame(w, d, h, done) { // under construction: bare floors above the clad part, sky between them
      mat({ style: GLASS, alb: 0.14, tone: 0.4, fh: 3.9, bw: 3, glow: 0.4 }); box(w, d, 0, h * done, 0, 0, { prog: { stair: 0.6 } }); mat({ alb: 0.22 }); box(w * 0.3, d * 0.4, h * done, h + 5); for (let y = h * done + 3.9; y <= h; y += 3.9) box(w, d, y - 0.45, y);
      for (let i = 0; i <= 5; i++) { const p = W((i / 5 - 0.5) * w * 0.96, d * 0.46); line([p[0], T.y + h * done, p[1]], [p[0], T.y + h, p[1]], 0.3); } for (let y = h * done + 3.9, i = 0; y < h; y += 7.8, i++) { const p = W((i % 3 - 1) * w * 0.3, d * 0.3); light(p[0], T.y + y - 1.2, p[1], 0.25, 0.25, 99, K40, 5); }
    },
  };
  const HERO = [
    [176, -1190, 0.1, 'slab', 34, 22, 88], [226, -1268, 0.08, 'deco', 40, 34, 132, 0], [270, -1186, 0.14, 'frame', 30, 26, 112, 0.66], [312, -1296, 0.05, 'wedge', 38, 34, 184], [356, -1204, 0.12, 'round', 17, 146], [398, -1336, 0.1, 'deco', 48, 42, 186, 34],
    [444, -1222, 0.16, 'twin', 46, 24, 126], [478, -1318, 0.08, 'notch', 36, 34, 168], [526, -1198, 0.2, 'slab', 40, 20, 92], [566, -1286, 0.12, 'pyramid', 36, 34, 136], [622, -1232, 0.1, 'slab', 30, 24, 78], [128, -1296, 0.05, 'pyramid', 28, 28, 82], [672, -1330, 0.1, 'wedge', 30, 26, 104],
    [336, -1492, 0.05, 'notch', 40, 36, 172], [446, -1534, 0.1, 'slab', 44, 30, 150], [252, -1506, 0.1, 'wedge', 34, 30, 126], [548, -1570, 0.05, 'round', 18, 132], [176, -1590, 0.1, 'slab', 40, 24, 98], [636, -1606, 0.1, 'pyramid', 34, 30, 116], [90, -1500, 0.05, 'slab', 36, 22, 66],
  ];
  for (const h of HERO) h[0] -= 36;
  for (const [x, z, yaw, kind, ...a] of HERO) { at(x, z, yaw); tower[kind](...a); }
  crane(256, -1188, 132, 46, 0.55); crane(-128, -1128, 58, 40, 2.5); crane(604, -1168, 74, 42, -0.5);

  // ---- landmarks
  { // church: nave, west tower, slender spire
    at(-206, -1004, -0.2); mat({ alb: 0.24, tone: 0.62, glow: 0.7 }); box(15, 44, 0, 17, 0, -22); gable(15, 44, 17, 12, 'z', 0, -22); box(24, 12, 0, 14, 0, -36); gable(12, 24, 14, 10, 'x', 0, -36);
    box(10.5, 10.5, 0, 36, 0, 5); box(9.6, 9.6, 36, 41, 0, 5); for (const e of [-1, 1]) for (const f of [0, 10]) hip(1.8, 1.8, 41, 6, 0.1, 0.1, e * 4.2, f); m.alb = 0.15; plain(() => { prism(ngon(4.7, 8, 0, 5, 0.39), 41, 50, { top: ngon(3.2, 8, 0, 5, 0.39), cap: false }); prism(ngon(3.2, 8, 0, 5, 0.39), 50, 82, { top: ngon(0.12, 8, 0, 5, 0.39), cap: false }); });
    const p = W(0, 5); line([p[0], T.y + 82, p[1]], [p[0], T.y + 87, p[1]], 0.12); light(...((q) => [q[0], T.y + 32, q[1]])(W(0, 10.5)), 2.6, 2.6, T.a, K30, 0.5); // the clock is lit
  }
  { // town hall tower with a lantern
    at(-92, -1034, 0.05); mat({ style: MASONRY, alb: 0.26, tone: 0.7, fh: 4.4, bw: 3.4, glow: 0.7 }); box(56, 24, 0, 22, 0, 0, { prog: { office: 0.5, shop: 0.2 } }); hip(56.6, 24.6, 22, 8, 46, 6); box(9, 9, 0, 50, 0, 4); plain(() => { box(10.4, 10.4, 50, 52, 0, 4); prism(ngon(3.6, 8, 0, 4), 52, 60); for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI / 2, b = (i + 1) / 4 * Math.PI / 2; prism(ngon(4.2 * Math.cos(a), 12, 0, 4), 60 + 4.6 * Math.sin(a), 60 + 4.6 * Math.sin(b), { top: ngon(Math.max(0.1, 4.2 * Math.cos(b)), 12, 0, 4), cap: false }); } }); mast(0, 64, 73, 0.14, 4);
    const p = W(0, 8.6); light(p[0], T.y + 45, p[1], 3, 3, T.a, K30, 0.45); const q = W(0, 7.8); light(q[0], T.y + 56, q[1], 3.4, 4.6, T.a, K27, 0.4);
  }
  { // gasholder: the empty guide frame against the last light
    const gx = -436, gz = -948, r = 27, n = 22, H = 46; at(gx, gz); mat({ alb: 0.16, tone: 0.45, glow: 0.3 }); prism(ngon(r - 2, 28), 0, 11); plain(() => prism(ngon(r - 2, 28), 11, 14, { top: ngon(4, 28) }));
    const p = (i, y) => [gx + Math.sin(i / n * TAU) * r, QUAY + y, gz + Math.cos(i / n * TAU) * r]; for (let i = 0; i < n; i++) { line(p(i, 0), p(i, H), 0.32); for (const y of [15.3, 30.6, H]) line(p(i, y), p(i + 1, y), y === H ? 0.3 : 0.2); for (const y of [0, 15.3, 30.6]) { line(p(i, y), p(i + 1, y + 15.3), 0.07); line(p(i + 1, y), p(i, y + 15.3), 0.07); } }
  }
  { // television tower
    at(-492, -1606); mat({ alb: 0.26, tone: 0.5 }); prism(ngon(6.5, 12), 0, 60, { top: ngon(3.6, 12), cap: false }); prism(ngon(3.6, 12), 60, 138, { top: ngon(2.4, 12), cap: false }); prism(ngon(4, 16), 138, 143, { top: ngon(10.5, 16), cap: false }); prism(ngon(10.5, 16), 143, 149); prism(ngon(10.5, 16), 149, 153, { top: ngon(4, 16) }); prism(ngon(2, 10), 153, 176, { top: ngon(1.3, 10) }); mast(0, 176, 214, 0.5);
    for (let i = -3; i <= 3; i++) { const a = i * 0.36, p = W(Math.sin(a) * 10.7, Math.cos(a) * 10.7); light(p[0], T.y + 146, p[1], 2.4, 1.1, a, K30, 0.5); } for (const y of [214, 153, 96]) beacon(T.x, T.y + y + 1, T.z + (y === 214 ? 0 : 5), 1.1);
  }
  { // power station: hall, two stacks
    at(772, -1096, 0.12); mat({ style: MASONRY, alb: 0.2, tone: 0.66, fh: 9, bw: 7, glow: 0.4 }); box(96, 34, 0, 34, 0, 0, { prog: { stair: 1 } }); box(70, 22, 34, 43, -6, -4); mat({ alb: 0.26, tone: 0.55 });
    for (const e of [-28, 24]) { prism(ngon(4.6, 14, e, -26), 0, 104, { top: ngon(3, 14, e, -26) }); const p = W(e, -23); beacon(p[0], T.y + 105, p[1], 1); beacon(p[0], T.y + 62, p[1], 0.7); }
  }
  { // container berth: ship-to-shore cranes, one boom down
    const gantry = (x, up) => { const z0 = SHORE - 4, z1 = SHORE - 30, w = 9, y = QUAY; for (const e of [-w, w]) { for (const z of [z0, z1]) line([x + e, y, z], [x + e * 0.8, y + 48, z], 0.62); line([x + e, y + 16, z0], [x + e, y + 16, z1], 0.5); line([x + e * 0.8, y + 34, z1 - 16], [x + e * 0.8, y + 34, z0], 0.55); line([x + e, y + 16, z0], [x + e * 0.85, y + 34, z1], 0.24); }
      for (const z of [z0, z1]) { line([x - w, y + 15, z], [x + w, y + 15, z], 0.6); line([x - w * 0.8, y + 48, z], [x + w * 0.8, y + 48, z], 0.4); line([x - w, y + 15, z], [x + w * 0.85, y + 34, z], 0.16); } const top = [x, y + 62, z0 - 3]; for (const e of [-7, 7]) { line([x + e, y + 48, z0], top, 0.36); line(top, [x + e * 0.8, y + 34, z1 - 16], 0.14); const tip = up ? [x + e * 0.5, y + 84, z0 + 18] : [x + e * 0.6, y + 34, z0 + 46]; line([x + e * 0.8, y + 34, z0], tip, 0.5); line(top, up ? [x + e * 0.5, y + 70, z0 + 13] : [x + e * 0.6, y + 34, z0 + 30], 0.12); }
      at(x, SHORE - 26); mat({ alb: 0.2 }); box(9, 8, 34, 40); beacon(x, y + 63, z0 - 3, 0.8); light(x, y + 33, z0 - 8, 0.45, 0.45, 99, K40, 9); };
    gantry(676, true); gantry(742, false); gantry(824, true); gantry(930, true);
    for (let i = 0; i < 46; i++) { const n = 1 + (R() * 4 | 0); at(U(650, 1060), SHORE - U(36, 92)); mat({ alb: U(0.1, 0.3), tone: R() }); box(12.2, 4.9, 0, 2.6 * n); } for (let x = 660; x < 1080; x += 84) { line([x, QUAY, -950], [x, QUAY + 28, -950], 0.2); light(x, QUAY + 28, -950, 0.6, 0.5, 99, K40, 17); }
  }
  { // suspension bridge: leaves the city behind the gasholder and runs out of the picture on the left
    const A = [-430, -992], D = [-2350, -812], len = Math.hypot(D[0] - A[0], D[1] - A[1]), dx = (D[0] - A[0]) / len, dz = (D[1] - A[1]) / len, nx = -dz, nzz = dx, P = (s, o, y) => [A[0] + dx * s + nx * o, y, A[1] + dz * s + nzz * o], yaw = Math.atan2(-dz, dx);
    const T1 = 268, T2 = 868, E1 = 60, E2 = 1076, top = 119, dk = (s) => 40 - 26 * clamp((150 - s) / 300) ** 1.4 + 4 * gauss(s, 568, 240); mat({ alb: 0.2, tone: 0.45 });
    for (let s = -120; s < 3140; s += 20) { const a = dk(s), b = dk(s + 20), q = [[P(s, 11, a), P(s + 20, 11, b), P(s + 20, 11, b + 3.4), P(s, 11, a + 3.4)], [P(s, -11, a + 3.4), P(s + 20, -11, b + 3.4), P(s + 20, -11, b), P(s, -11, a)], [P(s, 11, a + 3), P(s + 20, 11, b + 3), P(s + 20, -11, b + 3), P(s, -11, a + 3)], [P(s, -11, a), P(s + 20, -11, b), P(s + 20, 11, b), P(s, 11, a)]]; q.forEach((f) => face(f).add());
      if ((s < E1 || s > E2) && (s / 20) % 2 === 0) for (const o of [-7, 7]) { const p = P(s, o, 0); at(p[0], p[2], yaw, 0); box(2.6, 2.4, 0, a); } }
    for (const s of [T1, T2]) for (const o of [-13, 13]) { const p = P(s, o, 0); at(p[0], p[2], yaw, 0); prism(rect(8, 6), -1, top, { top: rect(5, 4.4) }); prism(rect(17, 12), -1, 5); beacon(p[0], top + 2, p[2], 1.1); }
    for (const s of [T1, T2]) { const p = P(s, 0, 0); at(p[0], p[2], yaw, 0); for (const y of [30, 72, 108]) box(4, 24, y, y + 5); }
    const cy = (s) => (s < T1 ? dk(E1) + 3 + (top - dk(E1) - 3) * ((s - E1) / (T1 - E1)) ** 1.25 : s > T2 ? dk(E2) + 3 + (top - dk(E2) - 3) * ((E2 - s) / (E2 - T2)) ** 1.25 : dk(568) + 8 + (top - dk(568) - 8) * ((s - 568) / 300) ** 2);
    for (const o of [-12, 12]) for (let s = E1; s < E2 - 1; s += 16) { const e = Math.min(E2, s + 16); line(P(s, o, cy(s)), P(e, o, cy(e)), 0.42); if (cy(s) - dk(s) > 6) line(P(s, o, cy(s)), P(s, o, dk(s) + 3), 0.09); }
    for (let s = -60; s < 3100; s += 46) if (R() > 0.24) { const o = (s / 46 | 0) & 1 ? 9 : -9, p = P(s, o, dk(s) + 9.4); line(P(s, o, dk(s) + 3), p, 0.07); light(p[0], p[1], p[2], 0.34, 0.34, 99, K27, 13 * logn(0.6)); }
  }
  { // marina and the ferry
    for (let i = 0; i < 30; i++) { const x = U(-392, -286), z = SHORE + U(6, 30), h = U(9, 17); line([x, 0.8, z], [x + U(-0.2, 0.2), h, z], 0.09); line([x - 1.5, h * 0.55, z], [x + 1.5, h * 0.55, z], 0.05); at(x, z, U(-0.4, 0.4), 0); mat({ alb: U(0.2, 0.5) }); prism(ngon(4.4, 8, 0, 0, 0, 1.4), 0, 1.3); }
    at(-6, SHORE + 12, 0.02, 0); mat({ alb: 0.36, tone: 0.45, glow: 0.2, fh: 3, bw: 3 }); const hull = [[-41, 0], [-37, 7], [34, 7], [46, 0], [34, -7], [-37, -7]]; prism(hull, 0, 6.4); m.style = RIBBON; box(66, 12, 6.4, 9.6, -4, 0, { prog: { homes: 5.4 } }); box(50, 11, 9.6, 12.6, -6, 0, { prog: { homes: 3 } }); m.style = MATTE; box(10, 10, 12.6, 15.4, 14, 0); box(5, 4, 12.6, 18.5, -16, 0); mast(12, 15.4, 24, 0.14); light(T.x + 12, 24.4, T.z, 0.2, 0.2, 99, K55, 9); for (let i = 0; i < 7; i++) light(T.x - 34 + i * 10, 9, T.z + 7.2, 0.2, 0.2, 99, K35, 6);
  }
  for (const [x, z, c, ph] of [[-196, -590, [0.05, 1, 0.42], -20.2], [178, -640, RED, -20.6]]) { at(x, z, 0, 0); mat({ alb: 0.2 }); prism(ngon(1.3, 8), 0, 1, { top: ngon(0.9, 8) }); line([x, 1, z], [x, 4, z], 0.16); light(x, 4.4, z, 0.2, 0.2, 99, c, 16, ph); } // channel marks

  // ---- the ordinary city, row by row
  const blocked = (x, z, w) => { for (const h of HERO) if (Math.abs(h[0] - x) < 26 + w / 2 && Math.abs(h[1] - z) < 40) return true; const sx = -430 - x; if (x < -300 && Math.abs(z - (-992 + (sx / 1920) * 180)) < 24) return true;
    return (Math.abs(x + 206) < 22 + w / 2 && z > -1070 && z < -985) || (Math.abs(x + 92) < 34 + w / 2 && z > -1070 && z < -1005) || (Math.abs(x + 436) < 32 + w / 2 && z > -985) || (Math.abs(x - 772) < 60 + w / 2 && Math.abs(z + 1096) < 50) || (x > 640 && x < 1090 && z > -1000) || (x > -46 - w / 2 && x < 128 + w / 2 && z > -968); };
  const row = (z, d, x0, x1, wmin, wmax, street, make, dens = 1) => { let x = x0, run = 0, every = U(80, 130); while (x < x1) { const w = U(wmin, wmax); if (run > every) { x += street; run = 0; every = U(80, 130); } const cx = x + w / 2, cz = z + U(-5, 5); if (!blocked(cx, cz, w) && R() < dens) make(cx, cz, w - U(0, 1.2), d * U(0.85, 1.1)); x += w; run += w; } };
  const gap = (x, z) => 1 - 0.68 * gauss(Math.atan2(x, -z), -0.45, 0.085) - 0.25 * gauss(Math.atan2(x, -z), -0.18, 0.05); // the skyline drops where the last light is, so the gasholder and the spire stand clear
  const grid = (x) => (x < 60 ? -0.1 : 0.09) + (R() - 0.5) * 0.07;
  row(-930, 17, -640, -46, 9, 19, 15, (x, z, w, d) => { at(x, z, U(-0.03, 0.03)); oldHouse(w, d, U(12, 19)); });
  row(-934, 22, 132, 640, 20, 46, 18, (x, z, w, d) => { at(x, z, U(-0.02, 0.05)); midrise(w, d, U(17, 34) + 12 * gauss(x, 400, 120)); }, 0.9);
  row(-972, 18, -620, 130, 11, 26, 13, (x, z, w, d) => { at(x, z, grid(x)); x < -380 ? oldHouse(w, d, U(9, 14)) : chance(0.6) ? oldHouse(w, d, U(13, 21)) : midrise(w, d, U(15, 25)); }, 0.94);
  row(-1000, 24, 130, 640, 22, 44, 16, (x, z, w, d) => { at(x, z, grid(x)); midrise(w, d, U(24, 50)); }, 0.92);
  row(-1062, 26, -720, 700, 18, 42, 16, (x, z, w, d) => { at(x, z, grid(x)); midrise(w, d, x < -330 ? U(13, 20) : U(18, 34) + 26 * gauss(x, 380, 170)); }, 0.92);
  row(-1120, 28, -760, 720, 20, 46, 16, (x, z, w, d) => { at(x, z, grid(x)); midrise(w, d, x < -330 ? U(14, 24) : U(20, 40) + 34 * gauss(x, 360, 160)); }, 0.88);
  row(-1210, 30, -900, 900, 24, 50, 18, (x, z, w, d) => { at(x, z, grid(x)); midrise(w, d, U(18, 38) * gap(x, z) + 34 * gauss(x, 380, 170)); }, 0.8);
  row(-1330, 34, -1000, 1000, 26, 54, 20, (x, z, w, d) => { at(x, z, grid(x)); midrise(w, d, U(20, 44) * gap(x, z) + 40 * gauss(x, 380, 190)); }, 0.74);
  row(-1470, 36, -1150, 1150, 26, 58, 24, (x, z, w, d) => { at(x, z, grid(x)); midrise(w, d, (U(24, 54) + 14 * gauss(x, -200, 120)) * gap(x, z) + 46 * gauss(x, 380, 210)); }, 0.68);
  row(-1640, 40, -1300, 1300, 30, 64, 28, (x, z, w, d) => { at(x, z, grid(x)); midrise(w, d, (U(28, 66) + 20 * gauss(x, -200, 140)) * gap(x, z) + 44 * gauss(x, 340, 240)); }, 0.62);
  for (const [x, z, w, h, a] of [[-1010, -1236, 56, 58, 0.5], [-944, -1290, 56, 64, 0.5], [-1080, -1330, 58, 61, 0.5], [-150, -1440, 46, 72, -0.25], [-70, -1520, 44, 66, -0.25], [18, -1430, 40, 58, -0.2]]) { at(x, z, a); slab(w, 14, h); }
  row(-930, 14, -1720, -760, 10, 26, 30, (x, z, w, d) => { at(x, z, U(-0.1, 0.1)); oldHouse(w, d, U(6, 12)); }, 0.42);
  row(-1010, 18, -1720, -780, 14, 30, 30, (x, z, w, d) => { at(x, z, U(-0.2, 0.2)); chance(0.5) ? oldHouse(w, d, U(7, 13)) : midrise(w, d, U(12, 26)); }, 0.4);
  row(-1130, 20, 720, 1700, 20, 60, 30, (x, z, w, d) => { at(x, z, U(-0.1, 0.1)); chance(0.45) ? shed(w, 30, U(8, 13)) : midrise(w, d, U(12, 28)); }, 0.55);
  row(-935, 24, 1100, 1700, 30, 70, 20, (x, z, w) => { at(x, z, 0); shed(w, 30, U(9, 14)); }, 0.6);

  // street lamps inland: seen as dotted lines from above, as a glow between the blocks from the bank
  for (const x of [-560, -330, -205, -40, 150, 330, 505, 650]) for (let z = -950, s = 1; z > -1560; z -= 34, s = -s) if (R() > 0.3) light(x + s * 7 + (z + 950) * 0.05, QUAY + 7, z, 0.34, 0.34, 99, pick([SODIUM, K27, K27, K30]), 14 * U(0.5, 1));
  for (const z of [-951, -1036, -1160]) for (let x = -620; x < 700; x += 38) if (R() > 0.4) light(x, QUAY + 7, z, 0.32, 0.32, 99, pick([SODIUM, K27, K30]), 12 * U(0.5, 1));
  for (let i = 0; i < 6; i++) light(U(-600, 600), QUAY + 1.2, SHORE - 13 - (i & 1) * 3, 0.24, 0.24, 99, i & 1 ? K55 : RED, 5, i & 1 ? 6 + i : -6 - i); // a few late cars

  // ---- hills all round the bay, and scattered houses on them
  const ridge = (r, h, k, s0) => { mat({ style: LAND, alb: 0.07, seed: s0 }); let p = null; const n = 1500, oct = [[3, 0.3], [7, 0.19], [13, 0.09], [23, 0.06], [41, 0.036], [71, 0.022], [127, 0.013], [211, 0.009], [359, 0.007], [601, 0.006]].map(([f, g]) => [f, g, R() * TAU, R() * TAU]), H = (a) => h * Math.max(0.03, 0.42 + oct.reduce((q, [f, g, u, v]) => q + g * Math.sin(a * f + u + 1.3 * Math.sin(a * f * 0.37 + v)), 0)) ** k * (1 - 0.6 * gauss(a, 3.55, 0.3)); // low where the last light is
    for (let i = 0; i <= n; i++) { const a = i / n * TAU, x = Math.sin(a) * r, z = Math.cos(a) * r, y = Math.max(3, H(a)), nn = [-Math.sin(a), 0, -Math.cos(a)], q = [vert(x, -2, z, nn, 0, 0), vert(x, y, z, nn, 0, y)]; if (p) { tri(p[0], q[0], q[1]); tri(p[0], q[1], p[1]); } p = q; } return H; };
  ridge(5150, 330, 1.2, 0.71); ridge(4300, 190, 1.35, 0.23); const h1 = ridge(3500, 105, 1.4, 0.52);
  for (let i = 0; i < 110; i++) { const a = Math.PI + U(-1.25, 1.25), y = h1(a) * U(0.06, 0.6); light(Math.sin(a) * 3480, 6 + y, Math.cos(a) * 3480, 1.1, 1.1, 99, pick([K27, K30, SODIUM, K40]), U(0.6, 2.4)); }

  if (bank) { // near shore beyond the launch field: dark ground and a tree line, so a camera over the water has something behind it
    mat({ style: LAND, alb: 0.1 }); const n = [0, 0, -1]; for (const s of [-1, 1]) { const a = s < 0 ? -3600 : 90, b = s < 0 ? -90 : 3600; flat(a, 6, b, 175, 1.15); const k = [vert(a, -0.4, 6, n, 0, 0), vert(b, -0.4, 6, n, 0, 0), vert(b, 1.15, 6, n, 0, 1), vert(a, 1.15, 6, n, 0, 1)]; tri(k[0], k[1], k[2]); tri(k[0], k[2], k[3]); } flat(-3600, 175, 3600, 3700, 1.15);
    // two rows of crowns as one outline each: only ever seen far off and against the sky
    for (const [z, h, a] of [[232, 15, 0.05], [196, 10, 0.03]]) { mat({ alb: a, tone: 0.35 }); const c = []; for (let x = -1300; x < 1300; x += U(3, 9) * (chance(0.06) ? 4 : 1)) c.push([x, h * U(0.45, 1.05), U(3.5, 7.5)]); let p = null, i0 = 0;
      for (let x = -1300; x <= 1300; x += 1.6) { while (i0 < c.length && c[i0][0] < x - 9) i0++; let y = 1.4; for (let i = i0; i < c.length && c[i][0] < x + 9; i++) { const q = (x - c[i][0]) / c[i][2]; if (q * q < 1) y = Math.max(y, c[i][1] * (0.35 + 0.65 * Math.sqrt(1 - q * q))); } y += 1.1 + U(-0.5, 0.5) * Math.min(1, y * 0.2);
        const zz = z + Math.abs(x) * 0.05, q = [vert(x, 1, zz, n, x, 0), vert(x, y, zz, n, x, y)]; if (p) { tri(p[0], q[0], q[1]); tri(p[0], q[1], p[1]); } p = q; } }
  }
  return { verts: new Uint8Array(ab, 0, nv * 32), nv, index: ix.subarray(0, ni), lines: new Float32Array(lines), lights: new Float32Array(lights) };
}

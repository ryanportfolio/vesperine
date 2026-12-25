// A word as places in the air, one for each drone. The font must be loaded first: await document.fonts.load('400 40px "Mona"').
//
//   const word = buildText('Vesperine', { font: 'Mona', weight: 320, n: 2703, width: 250, center: [0, 74, -300] });
//   word.rest: x, y, z of every light in metres; word.kind: 0 outline, 1 hairline, 2 fill. '\n' in the text starts a new line.
//
// How the lights are placed:
//  - Heavy strokes: a line of lights just inside each outline, one light exactly on every corner, plus a relaxed even fill.
//  - Hairlines thinner than `thin` metres: one line of lights along the middle, run out to the very end of the stroke.
//  - One spacing for all outlines and one for all fills, solved so that the total is exactly n: every letter gets equal density.
//  - Lights sit closer together on the sky than drones may fly. Neighbours are therefore set at different depths, each one
//    moved along its own line of sight from the bank, so the letter stays sharp from there and no two machines are nearer than `gap`.
import { rng } from '../site/js/parts/gl.js';

function distance2(mask, w, h) { // exact squared distance (pixels) to the nearest zero of mask, two passes of the parabola method
  const INF = 1e12, f = new Float64Array(Math.max(w, h)), out = new Float64Array(w * h), v = new Int32Array(Math.max(w, h)), z = new Float64Array(Math.max(w, h) + 1);
  const line = (n, off, step) => {
    let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF; for (let q = 0; q < n; q++) f[q] = out[off + q * step];
    for (let q = 1; q < n; q++) { let s; for (;;) { const p = v[k]; s = (f[q] + q * q - f[p] - p * p) / (2 * (q - p)); if (s <= z[k] && k > 0) k--; else break; } k++; v[k] = q; z[k] = s; z[k + 1] = INF; }
    k = 0; for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; const d = q - v[k]; out[off + q * step] = d * d + f[v[k]]; }
  };
  for (let i = 0; i < w * h; i++) out[i] = mask[i] ? INF : 0;
  for (let x = 0; x < w; x++) line(h, x, w);
  for (let y = 0; y < h; y++) line(w, y * w, 1);
  return out;
}

function raster(text, { font, weight, style, stretch, tracking, leading, width }, W) { // coverage 0..1 on a canvas whose ink is W pixels wide
  const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }), lines = text.split('\n'), em = 400; g.fontStretch = stretch;
  g.font = `${style} ${weight} ${em}px "${font}"`;
  const box = lines.map((s) => { // letter by letter for tracking, prefix widths keep the font's own kerning
    const xs = [...s].map((ch, i) => g.measureText(s.slice(0, i + 1)).width - g.measureText(ch).width + i * tracking * em), last = g.measureText(s.at(-1)), first = g.measureText(s[0]), m = g.measureText(s);
    return { s, xs, l: -first.actualBoundingBoxLeft, r: xs.at(-1) + last.actualBoundingBoxRight, up: m.actualBoundingBoxAscent, down: m.actualBoundingBoxDescent };
  });
  const span = Math.max(...box.map((b) => b.r - b.l)), k = W / span, pad = 8, lh = leading * em * k, up = box[0].up * k, H = Math.ceil(up + (lines.length - 1) * lh + box.at(-1).down * k + pad * 2);
  c.width = Math.ceil(W + pad * 2); c.height = H; g.font = `${style} ${weight} ${em * k}px "${font}"`; g.fillStyle = '#fff';
  box.forEach((b, j) => { const x0 = pad + (W - (b.r - b.l) * k) / 2 - b.l * k; [...b.s].forEach((ch, i) => g.fillText(ch, x0 + b.xs[i] * k, pad + up + j * lh)); });
  const d = g.getImageData(0, 0, c.width, H).data, a = new Float32Array(c.width * H); for (let i = 0; i < a.length; i++) a[i] = d[i * 4 + 3] / 255;
  return { a, w: c.width, h: H, em: em * k };
}

function contours(a, w, h) { // closed loops of the half-coverage line, ink on the left of travel (screen sense), sub-pixel
  const next = new Int32Array(w * h * 2).fill(-1), T = (x, y) => (y * w + x) * 2, L = (x, y) => (y * w + x) * 2 + 1;
  for (let y = 0; y < h - 1; y++) for (let x = 0; x < w - 1; x++) {
    const i = y * w + x, c = (a[i] >= 0.5 ? 1 : 0) | (a[i + 1] >= 0.5 ? 2 : 0) | (a[i + w + 1] >= 0.5 ? 4 : 0) | (a[i + w] >= 0.5 ? 8 : 0); if (c === 0 || c === 15) continue;
    const t = T(x, y), r = L(x + 1, y), b = T(x, y + 1), l = L(x, y);
    if (c === 1) next[l] = t; else if (c === 2) next[t] = r; else if (c === 4) next[r] = b; else if (c === 8) next[b] = l;
    else if (c === 3) next[l] = r; else if (c === 6) next[t] = b; else if (c === 12) next[r] = l; else if (c === 9) next[b] = t;
    else if (c === 14) next[t] = l; else if (c === 13) next[r] = t; else if (c === 11) next[b] = r; else if (c === 7) next[l] = b;
    else if (c === 5) { next[l] = t; next[r] = b; } else { next[t] = r; next[b] = l; }
  }
  const at = (e) => { const i = e >> 1, x = i % w, y = (i / w) | 0, p = a[i], q = e & 1 ? a[i + w] : a[i + 1], s = (0.5 - p) / (q - p || 1e-6); return e & 1 ? [x, y + s] : [x + s, y]; };
  const loops = [];
  for (let e = 0; e < next.length; e++) if (next[e] >= 0) { const pts = []; let q = e; while (next[q] >= 0) { pts.push(at(q)); const n = next[q]; next[q] = -1; q = n; } if (pts.length > 12) loops.push(pts); }
  return loops;
}

function thinning(mask, w, h) { // Zhang and Suen 1984: strokes worn down to one-pixel lines
  const m = Uint8Array.from(mask), P = [-w, -w + 1, 1, w + 1, w, w - 1, -1, -w - 1]; let live = []; for (let i = 0; i < m.length; i++) if (m[i]) live.push(i);
  for (let round = 0, gone = true; gone && round < 200; round++) {
    gone = false;
    for (let pass = 0; pass < 2; pass++) {
      const off = [];
      for (const i of live) {
        let n = 0, t = 0, prev = m[i + P[7]]; for (let k = 0; k < 8; k++) { const v = m[i + P[k]]; n += v; if (v && !prev) t++; prev = v; }
        if (n < 2 || n > 6 || t !== 1) continue;
        const N = m[i - w], E = m[i + 1], S = m[i + w], Q = m[i - 1];
        if (pass ? N && Q && (E || S) : E && S && (N || Q)) continue;
        off.push(i);
      }
      if (off.length) { gone = true; for (const i of off) m[i] = 0; live = live.filter((i) => m[i]); }
    }
  }
  return m;
}

function centreLines(skel, keep, w) { // one-pixel lines (where keep[i]) as polylines; ends that were cut by keep are marked
  const N8 = [-w, 1, w, -1, -w + 1, w + 1, w - 1, -w - 1], on = (i) => skel[i] && keep[i], used = new Uint8Array(skel.length), out = [];
  const near = (i) => N8.filter((d) => on(i + d)).map((d) => i + d), cut = (i) => N8.some((d) => skel[i + d] && !keep[i + d]);
  const walk = (s, first) => { const line = [s]; let p = s, c = first; used[s] = 1; while (c >= 0) { line.push(c); if (near(c).length > 2) break; used[c] = 1; const nx = near(c).filter((q) => q !== p && !line.slice(-3).includes(q) && (!used[q] || near(q).length > 2)); p = c; c = nx.length ? nx[0] : -1; } return line; };
  const nodes = []; for (let i = 0; i < skel.length; i++) if (on(i) && near(i).length !== 2) nodes.push(i);
  for (const s of nodes) for (const q of near(s)) if (!used[q] || near(q).length > 2) { if (near(q).length > 2 && q < s) continue; out.push(walk(s, q)); }
  for (let i = 0; i < skel.length; i++) if (on(i) && !used[i] && near(i).length === 2) out.push(walk(i, near(i)[0]));
  const seen = new Set();
  return out.filter((l) => { const k = [l[0], l.at(-1), l.length].sort((a, b) => a - b).join(); if (seen.has(k)) return false; seen.add(k); return true; }).map((l) => {
    const free = (i) => near(i).length <= 1 && !cut(i);
    return { px: l, free0: free(l[0]), free1: free(l.at(-1)) };
  }).filter((l) => l.px.length > 6 || !(l.free0 || l.free1)); // stubs that thinning leaves in corners
}

const along = (pts) => { const s = new Float64Array(pts.length); for (let i = 1; i < pts.length; i++) s[i] = s[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return s; };
function even(pts, s, count, closed) { // count points at equal steps; both ends included unless closed
  const L = s.at(-1), out = []; let j = 0;
  for (let i = 0; i < count; i++) { const d = closed ? (L * i) / count : count === 1 ? L / 2 : (L * i) / (count - 1); while (j < s.length - 2 && s[j + 1] < d) j++; const k = (d - s[j]) / (s[j + 1] - s[j] || 1); out.push([pts[j][0] + (pts[j + 1][0] - pts[j][0]) * k, pts[j][1] + (pts[j + 1][1] - pts[j][1]) * k]); }
  return out;
}

export function buildText(text, { font, weight = 400, style = 'normal', stretch = 'normal', n = 4096, width = 250, center = [0, 110, -300], seed = 1, bank = [0, 3, 10], gap = 1.88, thin = 1.75, inset = 0.42, fillRatio = 1.15, tracking = 0, leading = 0.95 } = {}) {
  const R = rng(seed), k = Math.min(12, 1300 / width), { a, w, h } = raster(text, { font, weight, style, stretch, tracking, leading }, Math.round(width * k));
  const X = (x) => (x - (w - 1) / 2) / k, Y = (y) => ((h - 1) / 2 - y) / k, ink = Uint8Array.from(a, (v) => (v >= 0.5 ? 1 : 0)), D2 = distance2(ink, w, h);
  const cover = (x, y) => { const i = Math.floor(x), j = Math.floor(y); if (i < 0 || j < 0 || i >= w - 1 || j >= h - 1) return 0; const u = x - i, v = y - j, o = j * w + i; return (a[o] * (1 - u) + a[o + 1] * u) * (1 - v) + (a[o + w] * (1 - u) + a[o + w + 1] * u) * v; };

  // 1. outlines of heavy strokes, cut at corners, as pieces of polyline already moved `inset` inside
  const pieces = [], corners = [], q = Math.max(2, Math.round(0.42 * k)), ins = inset * k;
  for (const loop of contours(a, w, h)) {
    const m = loop.length, at = (i) => loop[((i % m) + m) % m], turn = new Float32Array(m), nx = new Float32Array(m), ny = new Float32Array(m), heavy = new Uint8Array(m);
    for (let i = 0; i < m; i++) {
      const p = at(i - q), c = at(i), e = at(i + q), ax = c[0] - p[0], ay = c[1] - p[1], bx = e[0] - c[0], by = e[1] - c[1]; turn[i] = Math.atan2(ax * by - ay * bx, ax * bx + ay * by);
      const tx = e[0] - p[0], ty = e[1] - p[1], l = Math.hypot(tx, ty) || 1; nx[i] = ty / l; ny[i] = -tx / l; // ink side
    }
    const corner = []; for (let i = 0; i < m; i++) { const v = Math.abs(turn[i]); if (v < 0.75) continue; let top = true; for (let j = -q; j <= q && top; j++) { const o = Math.abs(turn[(((i + j) % m) + m) % m]); if (o > v || (o === v && j < 0)) top = false; } if (top) corner.push(i); }
    for (let i = 0; i < m; i++) { let s = ins * 1.5; const c = at(i); while (s < thin * k && cover(c[0] + nx[i] * s, c[1] + ny[i] * s) >= 0.5) s += 0.5; heavy[i] = s >= thin * k ? 1 : 0; }
    for (const c of corner) { const v = heavy[(c + q + 1) % m] | heavy[(c - q - 1 + m) % m]; for (let j = -q; j <= q; j++) heavy[(((c + j) % m) + m) % m] = v; }
    for (let i = 0; i < m; i++) if (heavy[i]) { let r = 1; while (r < m && heavy[(i + r) % m] && r < 40) r++; let l = 1; while (l < m && heavy[(i - l + m) % m] && l < 40) l++; if (r + l < 0.9 * k) heavy[i] = 0; } // specks
    const isCorner = new Uint8Array(m); corner.forEach((c) => { isCorner[c] = 1; });
    const moved = loop.map((c, i) => { const f = isCorner[i] ? Math.min(1.6, 1 / Math.max(0.5, Math.cos(turn[i] / 2))) : 1; return [c[0] + nx[i] * ins * f, c[1] + ny[i] * ins * f]; });
    let start = 0; while (start < m && heavy[start] && !isCorner[start]) start++;
    if (start === m) { pieces.push({ pts: [...moved, moved[0]], closed: true }); continue; }
    let run = [];
    const flush = () => { if (run.length > 1) pieces.push({ pts: run, closed: false }); run = []; };
    for (let s = 0; s <= m; s++) {
      const i = (start + s) % m;
      if (!heavy[i]) { flush(); continue; }
      if (run.length && !isCorner[i]) { let near = false; for (let j = 1; j <= Math.ceil(ins * 0.9); j++) if (isCorner[(i + j) % m] || isCorner[(i - j + m) % m]) near = true; if (near) continue; } // the inset line folds over itself next to a corner
      run.push(moved[i]); if (isCorner[i]) { corners.push(moved[i]); flush(); run.push(moved[i]); }
    }
    flush();
  }
  // 2. hairlines
  const half2 = (thin * k * 0.5) ** 2, slim = new Uint8Array(w * h); for (let i = 0; i < slim.length; i++) slim[i] = D2[i] < half2 ? 1 : 0;
  const hairs = centreLines(thinning(ink, w, h), slim, w).map(({ px, free0, free1 }) => {
    let p = px.map((i) => [i % w, (i / w) | 0]); const c = p;
    p = c.map((_, i) => { const r = Math.min(4, i, c.length - 1 - i); let x = 0, y = 0; for (let j = -r; j <= r; j++) { x += c[i + j][0]; y += c[i + j][1]; } return [x / (2 * r + 1), y / (2 * r + 1)]; });
    const grow = (pts) => { const e = pts[0], b = pts[Math.min(pts.length - 1, Math.round(1.1 * k))], l = Math.hypot(e[0] - b[0], e[1] - b[1]) || 1, dx = (e[0] - b[0]) / l, dy = (e[1] - b[1]) / l; let s = 0; while (s < 2 * k && cover(e[0] + dx * (s + ins), e[1] + dy * (s + ins)) >= 0.5) s += 0.5; if (s) pts.unshift([e[0] + dx * s, e[1] + dy * s]); return pts; };
    if (free0) p = grow(p); if (free1) p = grow(p.reverse()); return { pts: p, closed: false };
  });
  const lenOf = (list) => { for (const l of list) { l.s = along(l.pts); l.L = l.s.at(-1); } return list.reduce((v, l) => v + l.L, 0); }, Le = lenOf(pieces), Lh = lenOf(hairs);

  // 3. one spacing for the whole word, so that outlines + hairlines + fill come to n
  const place = (e) => { // [x, y, kind] in pixels
    const pts = [], cell = new Map(), min = [(0.55 * e) ** 2, (0.4 * e) ** 2], step = 2 * e;
    const add = (p, kind) => { const cx = Math.floor(p[0] / step), cy = Math.floor(p[1] / step); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const o of cell.get((cy + j) * 4096 + cx + i) || []) if ((o[0] - p[0]) ** 2 + (o[1] - p[1]) ** 2 < min[kind]) return; const v = [p[0], p[1], kind], id = cy * 4096 + cx; pts.push(v); cell.has(id) ? cell.get(id).push(v) : cell.set(id, [v]); };
    corners.forEach((c) => add(c, 0));
    for (const l of pieces) even(l.pts, l.s, l.closed ? Math.max(3, Math.round(l.L / e)) : Math.max(2, Math.round(l.L / e) + 1), l.closed).forEach((p) => add(p, 0));
    for (const l of hairs) even(l.pts, l.s, Math.max(1, Math.round(l.L / e) + 1), false).forEach((p) => add(p, 1));
    return pts;
  };
  const inner = (e) => { const d = (ins + e * fillRatio * 0.72) ** 2; let c = 0; for (let i = 0; i < D2.length; i++) if (D2[i] >= d) c++; return c; };
  let lo = 0.2 * k, hi = 6 * k;
  for (let i = 0; i < 22; i++) { const e = (lo + hi) / 2, c = (Le + Lh) / e + inner(e) / (0.866 * (e * fillRatio) ** 2); if (c > n) lo = e; else hi = e; }
  let e = hi, slots = place(e); while (slots.length > n) { e *= 1.01; slots = place(e); }
  const nf = n - slots.length, lines = slots.length;
  // 4. fill: even points over the inner area, relaxed (Lloyd), kept off the outlines
  if (nf > 0) {
    const d = (ins + e * fillRatio * 0.72) ** 2, stride = Math.max(1, Math.floor((e * fillRatio) / 5)); let area = [];
    for (let need = d; area.length < nf * 3 && need > 1; need *= 0.7) { area = []; for (let y = 0; y < h; y += stride) for (let x = 0; x < w; x += stride) if (D2[y * w + x] >= need) area.push(x, y); }
    const m = area.length / 2, fx = new Float64Array(nf), fy = new Float64Array(nf), sx = new Float64Array(nf), sy = new Float64Array(nf), sc = new Float64Array(nf);
    for (let i = 0; i < nf; i++) { const j = Math.min(m - 1, Math.floor(((i + R()) / nf) * m)); fx[i] = area[j * 2] + R() - 0.5; fy[i] = area[j * 2 + 1] + R() - 0.5; }
    const cs = e * fillRatio * 1.2, gw = Math.ceil(w / cs) + 1, gh = Math.ceil(h / cs) + 1, head = new Int32Array(gw * gh), nxt = new Int32Array(nf);
    for (let it = 0; it < 34; it++) {
      head.fill(-1); sx.fill(0); sy.fill(0); sc.fill(0);
      for (let i = 0; i < nf; i++) { const c = Math.max(0, Math.floor(fy[i] / cs)) * gw + Math.max(0, Math.floor(fx[i] / cs)); nxt[i] = head[c]; head[c] = i; }
      for (let j = 0; j < m; j++) {
        const x = area[j * 2], y = area[j * 2 + 1], cx = Math.floor(x / cs), cy = Math.floor(y / cs); let b = 1e9, id = -1;
        for (let r = 1; r <= 3 && id < 0; r++) for (let v = Math.max(0, cy - r); v <= Math.min(gh - 1, cy + r); v++) for (let u = Math.max(0, cx - r); u <= Math.min(gw - 1, cx + r); u++) for (let i = head[v * gw + u]; i >= 0; i = nxt[i]) { const z = (fx[i] - x) ** 2 + (fy[i] - y) ** 2; if (z < b) { b = z; id = i; } }
        if (id >= 0) { sx[id] += x; sy[id] += y; sc[id]++; }
      }
      for (let i = 0; i < nf; i++) if (sc[i]) { const over = it < 26 ? 1.5 : 1; fx[i] += (sx[i] / sc[i] - fx[i]) * over; fy[i] += (sy[i] / sc[i] - fy[i]) * over; } else { const j = Math.floor(R() * m); fx[i] = area[j * 2]; fy[i] = area[j * 2 + 1]; }
    }
    for (let i = 0; i < nf; i++) slots.push([fx[i], fy[i], 2]);
  }

  // 5. depth: each light takes the depth nearest to the letter's plane that keeps it `gap` away from all lights placed before it
  const rest = new Float32Array(n * 3), kind = new Uint8Array(n), g2 = gap * gap, cell = new Map(), size = 2.5; let deep = 0;
  for (let i = 0; i < n; i++) {
    const px = center[0] + X(slots[i][0]), py = center[1] + Y(slots[i][1]), pz = center[2], dz = pz - bank[2], dx = (px - bank[0]) / dz, dy = (py - bank[1]) / dz, dd = dx * dx + dy * dy + 1;
    const cx = Math.floor(px / size), cy = Math.floor(py / size), ban = [];
    for (let u = -2; u <= 2; u++) for (let v = -2; v <= 2; v++) for (const j of cell.get((cy + v) * 8192 + cx + u) || []) {
      const ex = px - rest[j * 3], ey = py - rest[j * 3 + 1], ez = pz - rest[j * 3 + 2], b = (ex * dx + ey * dy + ez) / dd, c = (ex * ex + ey * ey + ez * ez - g2) / dd, s = b * b - c; if (s > 0) { const r = Math.sqrt(s); ban.push([-b - r, -b + r]); }
    }
    ban.sort((p, r) => p[0] - r[0]); let up = 0, down = 0; // nearest free depth on either side of the plane
    for (const [p, r] of ban) if (p < up && r > up) up = r;
    for (let j = ban.length - 1, again = true; again;) { again = false; for (j = ban.length - 1; j >= 0; j--) if (ban[j][0] < down && ban[j][1] > down) { down = ban[j][0]; again = true; } }
    const z = up < -down || (up === -down && i & 1) ? up : down; deep = Math.max(deep, Math.abs(z));
    rest[i * 3] = px + dx * z; rest[i * 3 + 1] = py + dy * z; rest[i * 3 + 2] = pz + z; kind[i] = slots[i][2];
    const id = cy * 8192 + cx; cell.has(id) ? cell.get(id).push(i) : cell.set(id, [i]);
  }
  return {
    rest, kind, size: [width, h / k, deep * 2],
    info: { outline: lines, fill: nf, spacing: +(e / k).toFixed(2), fillSpacing: +((e / k) * fillRatio).toFixed(2), depth: +(deep * 2).toFixed(1), height: +(h / k).toFixed(1) },
  };
}

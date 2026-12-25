// From the crown to the geese. The swarm flies out over the harbour as one, and on the way the crown opens into the skein: every part of it closes into a bird, nose first. Then the birds wheel round into their places.
// All machines change shape in step, on the shortest ways: that is what keeps them apart (see parts/match.js). Who becomes what is baked (tools/replan-geese.mjs). Everything follows from s, the film second since F.out.
const clamp = (x) => (x < 0 ? 0 : x > 1 ? 1 : x), smoother = (x) => { x = clamp(x); return x * x * x * (x * (6 * x - 15) + 10); }, area = (u) => { u = clamp(u); return u * u * u * (1 - u / 2); }, wrap = (a) => (a > Math.PI ? a - 2 * Math.PI : a < -Math.PI ? a + 2 * Math.PI : a);
// how far along at x, 0 to 1: speeds up over the share a of the time, cruises, brakes over the share b
export const cruise = (x, a, b) => (a * area(x / a) + clamp((x - a) / (1 - a - b)) * (1 - a - b) + b * (0.5 - area((1 - x) / b))) / (1 - (a + b) / 2);
// For seven birds and for five. soft: shares of the way out in which the flock speeds up and brakes. open: when the crown begins to change into birds, and over how long. beat: when the wings begin to beat; until then the birds only take shape.
// slide: when the flock changes from its order on the way out to the skein. turn, lag: when the first bird wheels round, and how much later the last. swing: metres the flock goes wide for it. room: how much of it the amber machine gets. rest: seconds before the end all are in place
// Chosen by trial, so that nobody comes near anybody and the wing tips do not have to be much faster than a machine can fly.
export const OUT = {
  7: { rest: 0.6, soft: [0.12, 0.45], open: [1, 22], beat: [15, 9], slide: [12, 28], turn: [22, 19], lag: 0, swing: 6, room: 9 },
  5: { rest: 0.6, soft: [0.12, 0.45], open: [1, 25], beat: [15, 9], slide: [19, 21], turn: [22, 17], lag: 0, swing: 0, room: 9 },
};

// The order in which they fly out, metres from the middle of the amber one's bird (the second), for seven and for five: some ahead, where the camera beside the amber machine looks, and all on one level. x to the right, y up, z toward the field
export const AIR = { 7: [[63, -6, 14], [0, 0, 0], [-68, 7, 16], [-132, 10, 24], [14, -14, -96], [-46, -14, -106], [-112, -4, -130]], 5: [[47, -6, 10], [0, 0, 0], [-48, 6, 10], [2, -12, -78], [-38, -10, -112]] };
// from the middle of the flock, not of the bird
export function order(geese) { const L = AIR[geese.birds], M = [0, 0, 0]; geese.debug.forEach((b, k) => { for (let c = 0; c < 3; c++) M[c] += (L[k][c] * (b.to - b.from)) / geese.count; }); return L.map((p) => p.map((x, c) => x - M[c])); }

// Where a bird stands: d its frame (forward 0 to 2, middle 9 to 11). way: from the middle of the crown to the middle of the skein. a: how far it is turned while it flies out, so that it faces the way it goes
export function skein(geese) { const M = [0, 0, 0]; geese.debug.forEach((b) => { for (let c = 0; c < 3; c++) M[c] += (b.m[9 + c] * (b.to - b.from)) / geese.count; }); return M; }
export const facing = (d, way) => wrap(Math.atan2(way[0], way[2]) - Math.atan2(d[0], d[2]));

// A: the crown, 3 numbers a machine. B0: the geese at rest, geese.pose(0, ...) called just before. slot: its place in the geese. late: when its bird wheels, 0 to 1. all: length of this part in film seconds. hero: the others make room for it
export function createDepart(n, geese, slot, late, A, B0, all, hero) {
  const m = geese.birds, O = OUT[m], own = Uint8Array.from(slot, (s) => geese.bird[s]), C = [0, 0, 0], after = new Float64Array(m), rest = skein(geese), air = order(geese), now = Array.from({ length: m }, () => ({})), still = Float32Array.from({ length: n * 3 }, (_, i) => B0[i] - geese.debug[geese.bird[(i / 3) | 0]].m[9 + (i % 3)]);
  for (let i = 0; i < n; i++) { after[own[i]] = late[i]; for (let c = 0; c < 3; c++) C[c] += A[i * 3 + c] / n; } const way = rest.map((x, c) => x - C[c]);
  // B: the geese as they stand at this moment. T: places. each(i, slot, shape, turned) is asked for light and colour
  return function pose(s, B, T, each) {
    const x = clamp(s / (all - O.rest)), e = cruise(x, ...O.soft), k = smoother((s - O.open[0]) / O.open[1]), f = 1 - k, q = clamp((x - 0.4) / 0.6), bump = 16 * q * q * (1 - q) * (1 - q), sw = -O.swing * bump, l = smoother((s - O.slide[0]) / O.slide[1]), d0 = geese.debug[0].m, X = C[0] + way[0] * e + d0[0] * sw, Y = C[1] + way[1] * e, Z = C[2] + way[2] * e + d0[2] * sw;
    for (let b = 0; b < m; b++) { const d = geese.debug[b].m, r = smoother((s - O.turn[0] - O.lag * after[b]) / O.turn[1]), a = facing(d, way) * (1 - r), o = now[b]; o.r = r; o.cos = Math.cos(a); o.sin = Math.sin(a); o.x = d[9]; o.y = d[10]; o.z = d[11]; o.ax = air[b][0] + (o.x - rest[0] - air[b][0]) * l; o.ay = air[b][1] + (o.y - rest[1] - air[b][1]) * l; o.az = air[b][2] + (o.z - rest[2] - air[b][2]) * l; }
    const g = smoother((s - O.beat[0]) / O.beat[1]), place = (i, j) => { const o = now[own[i]], r = slot[i] * 3, u = still[r] + (B[r] - o.x - still[r]) * g, v = still[r + 1] + (B[r + 1] - o.y - still[r + 1]) * g, w = still[r + 2] + (B[r + 2] - o.z - still[r + 2]) * g; T[j] = X + (A[j] - C[0]) * f + (o.ax + u * o.cos + w * o.sin) * k; T[j + 1] = Y + (A[j + 1] - C[1]) * f + (v + o.ay) * k; T[j + 2] = Z + (A[j + 2] - C[2]) * f + (o.az + w * o.cos - u * o.sin) * k; };
    const h = hero * 3, room = O.room * 4 * k * f; place(hero, h); const hx = T[h], hy = T[h + 1], hz = T[h + 2];
    for (let i = 0, j = 0; i < n; i++, j += 3) {
      if (i !== hero) { place(i, j); if (room > 0.01) { const u = T[j] - hx, v = T[j + 1] - hy, w = T[j + 2] - hz, d2 = u * u + v * v + w * w; if (d2 < 25) { const g = Math.pow(1 + (room * Math.min(1, (25 - d2) / 12)) / (d2 * d2 + 0.05), 0.25); T[j] = hx + u * g; T[j + 1] = hy + v * g; T[j + 2] = hz + w * g; } } }
      each(i, slot[i], k, now[own[i]].r);
    }
  };
}

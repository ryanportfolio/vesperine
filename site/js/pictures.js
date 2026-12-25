// What the spare machines draw round the name (flock.js says who, when and where). Each picture is made once for its number of machines (make: gives every slot its numbers)
// and is then a function of time: frame(s) once a picture, put(i) for each slot, which leaves place, light and colour in `o`. s: seconds since the first machines set out for it.
// Metres and seconds as the visitor sees them; the machines have two flight seconds for each of those, so 30 m/s and 25 m/s2 are the most a slot may ask for.
export const o = { x: 0, y: 0, z: 0, g: 0, r: 0, v: 0, b: 0 };
const TAU = Math.PI * 2, GOLDEN = Math.PI * (3 - Math.sqrt(5)), { sin, cos, sqrt, abs, min, max, floor, exp } = Math;
const clamp = (x) => (x < 0 ? 0 : x > 1 ? 1 : x), smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
const bump = (x, k) => exp(-x * x * k);
export const hash = (i) => { const s = sin(i * 91.345 + 2.3) * 43758.5453; return s - floor(s); };
const tint = (a, b, k) => { o.r = a[0] + (b[0] - a[0]) * k; o.v = a[1] + (b[1] - a[1]) * k; o.b = a[2] + (b[2] - a[2]) * k; }, three = (a, b, c, k) => (k < 0.5 ? tint(a, b, k * 2) : tint(b, c, k * 2 - 1));
const GOLD = [1, 0.62, 0.2], PEACH = [1, 0.55, 0.34], ROSE = [1, 0.22, 0.34], VIOLET = [0.52, 0.26, 1], BLUE = [0.2, 0.48, 1], ICE = [0.5, 0.78, 1], PEARL = [1, 0.84, 0.7], TEAL = [0.1, 0.85, 0.66], GREEN = [0.24, 1, 0.42];
const SETS = [[GOLD, ROSE, VIOLET], [PEARL, PEACH, ROSE], [ICE, BLUE, VIOLET], [GOLD, PEACH, ROSE]];

// a: { m, at: [x, y, z], to, side, size, hue, live, In, r: [random numbers] }. Every maker returns { frame, put, first: Float32Array, when each slot sets out, 0 to 1, last: the same for leaving }
const base = (m) => ({ first: new Float32Array(m), last: new Float32Array(m) });

// A jellyfish: the bell closes and opens and lifts it a little each time; light runs down its threads.
function jelly(a) {
  const { m, at, size: k } = a, A = base(m), bell = floor(m * 0.5), arms = floor(m * 0.1), T = m < 700 ? 9 : 13, per = Math.ceil((m - bell - arms) / T), U = new Float32Array(m), Q = new Float32Array(m), R = 27 * k, L = 66 * k; let p = 0, lift = 0, lean = 0, s = 0;
  for (let i = 0; i < m; i++) { if (i < bell) { U[i] = Math.acos(1 - 1.16 * ((i + 0.5) / bell)) / 1.732; Q[i] = i * GOLDEN; } else if (i < bell + arms) { const j = i - bell; U[i] = (floor(j / 4) + 0.5) / (arms / 4); Q[i] = (j % 4) * (TAU / 4) + 0.4; } else { const j = i - bell - arms; U[i] = (floor(j / T) + 0.6) / per; Q[i] = ((j % T) * TAU) / T; } A.first[i] = i < bell ? 0.35 * U[i] : 0.35 + 0.65 * U[i]; A.last[i] = i < bell ? 0.5 + 0.5 * hash(i) : 0.6 * (1 - U[i]); }
  A.frame = (t) => { s = t; p = (t * TAU) / 4.2; lift = 1.9 * t + 2.4 * sin(p - 1.1); lean = 0.2 * sin(t * 0.37 + a.r[0] * 6) + 0.1 * a.side; };
  A.put = (i) => {
    const u = U[i], q = Q[i] + 0.12 * s * a.side; let r, y, c; if (i < bell) { const e = u * 1.732; c = 0.5 + 0.5 * sin(p - u * 1.1); r = R * sin(e) * (1 - 0.27 * c * u * u); y = R * 0.86 * cos(e) + 5 * k * c * u * u; o.g = 0.34 + 0.75 * u * u * u * (0.5 + 0.8 * c) + 0.25 * exp(-((u - 0.3) ** 2) * 60); three(PEARL, SETS[a.hue][1], VIOLET, smooth(u * 1.05)); }
    else { c = 0.5 + 0.5 * sin(p - 1.1); const thread = i >= bell + arms, w = thread ? R * 0.985 * (1 - 0.27 * c) : R * 0.42; r = w * (1 - (thread ? 0.42 : 0.5) * u) + (thread ? 4.5 : 3) * u * sin(p * 0.5 - u * 5 + Q[i] * 2); y = (thread ? -R * 0.14 + 5 * k * c * (1 - u) : R * 0.2) - L * (thread ? u : u * 0.62); const run = ((u * 1.4 - s * 0.42 + hash(Q[i])) % 1 + 1) % 1; o.g = 0.2 + 0.75 * exp(-((run - 0.5) ** 2) * 70) * (1 - 0.4 * u); if (thread) tint(VIOLET, BLUE, smooth(u * 1.3)); else tint(ROSE, VIOLET, u); }
    const x = r * cos(q), z = r * sin(q) * 0.92, l = lean + 0.1 * sin(s * 0.8 - y * 0.03); o.x = at[0] + x * cos(l) - y * sin(l); o.y = at[1] + lift + x * sin(l) * 0.6 + y * cos(l); o.z = at[2] + z;
  };
  return A;
}

// A manta that swims under the name, its back turned a little to the bank. Whoever finds no room on it follows as its wake.
function manta(a) {
  const { m, at, to, size: k } = a, A = base(m), body = floor(480 * k * k), tail = 34, U = new Float32Array(m), Q = new Float32Array(m), H = new Float32Array(m), D = a.live + a.In, span = 35 * k, chord = 38 * k, C = [0, 0, 0], F = [0, 0, 0]; let p = 0, s = 0, roll = 0, cr = 1, sr = 0;
  const lead = (u) => 0.5 - 0.62 * Math.pow(u, 1.25), back = (u) => 0.5 - 0.62 * Math.pow(u, 1.25) - 0.98 * Math.pow(1 - u, 0.72) - 0.02; { let n = 0; for (let i = 1; n < body; i++) { const u = ((i * 0.7548776662) % 1) * 2 - 1, q = ((i * 0.5698402910) % 1) * 1.75 - 1.1, w = abs(u); if (q < lead(w) - 0.02 * w && q > back(w)) { U[n] = u; Q[n] = q; H[n] = (n & 1 ? 1 : -1) * 2.1 * k * (1 - w) * (1 - w); n++; } } }
  for (let i = body; i < m; i++) { if (i < body + tail) { U[i] = 0; Q[i] = -0.55 - ((i - body) / tail) * 1.7; } else { const j = i - body - tail; Q[i] = 0.35 + 5.2 * ((j + 0.5) / (m - body - tail)); U[i] = j * GOLDEN; } A.first[i] = i < body + tail ? 0.3 * hash(i) : 0.4 + 0.12 * Q[i]; A.last[i] = i < body + tail ? 0.3 * hash(i) : 0.1 + (0.9 * Q[i]) / 5.6; }
  const way = (t, c) => { let x = t / D; if (x > 0.94) x = 0.94 + 0.06 * (1 - exp((0.94 - x) / 0.06)); const q = x - 0.5; c[0] = at[0] + (to[0] - at[0]) * x; c[1] = at[1] + (to[1] - at[1]) * x + 5 * sin(t * 0.55 + a.r[0] * 6); c[2] = at[2] + (to[2] - at[2]) * x + a.deep * (1 - 4 * q * q); };
  A.frame = (t) => { s = t; p = (t * TAU) / 3.9; roll = 0.72 + 0.2 * sin(t * 0.45 + a.r[1] * 6); cr = cos(roll); sr = sin(roll); };
  A.put = (i) => {
    const wake = i >= body + tail, w = abs(U[i]), late = wake ? Q[i] : 0; way(s - late, C); way(s - late + 0.2, F); let hx = F[0] - C[0], hy = F[1] - C[1], hz = F[2] - C[2]; const l = sqrt(hx * hx + hy * hy + hz * hz) || 1; hx /= l; hy /= l; hz /= l; const rl = sqrt(hx * hx + hz * hz), rx = -hz / rl, rz = hx / rl; // rx, rz: to its right
    if (wake) { const r = (3 + 3.2 * late) * (0.5 + 0.5 * hash(i)), q = U[i] + s * 0.7; o.x = C[0] + rx * r * cos(q); o.y = max(5, C[1] + r * 0.8 * sin(q)); o.z = C[2] + rz * r * cos(q); o.g = (0.52 * exp(-late * 0.42) + 0.06) * (0.7 + 0.6 * sin(s * 3 + i * 1.7)); tint(ICE, VIOLET, clamp(late / 5)); return; }
    const flap = 9.5 * k * Math.pow(w, 1.6) * sin(p - w * 1.5) + (Q[i] < -0.55 ? 3 * sin(p * 0.7 + Q[i] * 3) : 0) + H[i], f = Q[i] * chord, r = U[i] * span * (1 - 0.06 * w * (1 + sin(p - 1.5))), side = r * cr - flap * sr * a.side, up = (r * sr * a.side + flap * cr);
    o.x = C[0] + hx * f + rx * side; o.y = C[1] + hy * f + up; o.z = C[2] + hz * f + rz * side; const edge = i < body ? smooth(1 - (lead(w) - Q[i]) * 5) : 0.3, glint = bump((((Q[i] + s * 0.55) % 1.6) + 1.6) % 1.6 - 0.8, 22); o.g = 0.30 + 0.6 * edge + 0.55 * glint * (1 - w); if (edge > 0.5) tint(ICE, PEARL, edge * 2 - 1); else tint(BLUE, ICE, edge + 0.3 * w + 0.3 * glint);
  };
  return A;
}

// A comet behind the letters: the light of its head comes through between them.
function comet(a) {
  const { m, at, to, size: k } = a, A = base(m), head = floor(m * 0.15), Q = new Float32Array(m), U = new Float32Array(m), D = a.live + a.In - 1, C = [0, 0, 0], F = [0, 0, 0]; let s = 0;
  for (let i = 0; i < m; i++) { U[i] = i * GOLDEN; Q[i] = i < head ? 0 : 0.36 + 5.4 * Math.pow((i - head + 0.5) / (m - head), 1.25); A.first[i] = i < head ? 0.1 * hash(i) : Q[i] / 5.8; A.last[i] = i < head ? 0.06 * hash(i) : Q[i] / 5.8; }
  const way = (t, c) => { let x = t / D; if (x > 0.94) x = 0.94 + 0.06 * (1 - exp((0.94 - x) / 0.06)); /* comes to rest at the end */ const u = x + 0.015 * sin(TAU * x), q = u - 0.5; c[0] = at[0] + (to[0] - at[0]) * u; c[1] = at[1] + (to[1] - at[1]) * u + a.deep * (1 - 4 * q * q); c[2] = at[2] + (to[2] - at[2]) * u; };
  A.frame = (t) => { s = t; };
  A.put = (i) => {
    const q = Q[i], h = hash(i); way(s - q, C); if (i < head) { const y = 1 - (2 * (i + 0.5)) / head, r = 9.5 * k * Math.cbrt(0.2 + 0.8 * h), w = sqrt(1 - y * y), e = U[i] + s * 0.9; o.x = C[0] + r * w * cos(e); o.y = C[1] + r * y; o.z = C[2] + r * w * sin(e); o.g = 1.15 + 0.35 * sin(s * 5 + i); tint(PEARL, GOLD, h * 0.7); return; }
    way(s - q + 0.1, F); const r = (3.2 + 3.4 * Math.pow(q, 1.15)) * k * sqrt(0.08 + 0.92 * h), e = U[i] + s * 0.25, dx = F[0] - C[0], dy = F[1] - C[1], l = sqrt(dx * dx + dy * dy) || 1; o.x = C[0] + (-dy / l) * r * cos(e); o.y = C[1] + (dx / l) * r * cos(e) - 0.35 * q * q; o.z = C[2] + r * sin(e);
    const f = q / 5.8; o.g = 1.05 * exp(-f * 1.6) * (0.62 + 0.5 * sin(s * 4.2 + i * 2.4)) + 0.05; three(GOLD, SETS[a.hue][1], VIOLET, Math.pow(f, 0.7));
  };
  return A;
}

// A planet with rings, coming up behind the name. The inner rings go round faster.
function planet(a) {
  const { m, at, to, size: k } = a, A = base(m), ball = floor(m * 0.42), lanes = m < 700 ? [27, 31, 38, 42] : [26.5, 30, 33.5, 39.5, 43], sum = lanes.reduce((p, q) => p + q, 0), R = 16.5 * k, U = new Float32Array(m), Q = new Float32Array(m), D = a.live + a.In; let s = 0, tl = 0, ct = 1, st = 0, cw = 1, sw = 0, cx = 0, cy = 0, cz = 0;
  for (let i = 0; i < m; i++) { if (i < ball) { U[i] = 1 - (2 * (i + 0.5)) / ball; Q[i] = i * GOLDEN; A.first[i] = 0.3 * (0.5 + 0.5 * U[i]); A.last[i] = 0.6 + 0.4 * hash(i); } else { let j = i - ball, l = 0; const n = m - ball; for (; l < lanes.length - 1; l++) { const c = Math.round((n * lanes[l]) / sum); if (j < c) break; j -= c; } const c = l < lanes.length - 1 ? Math.round((n * lanes[l]) / sum) : n - lanes.slice(0, -1).reduce((p, q) => p + Math.round((n * q) / sum), 0); U[i] = lanes[l]; Q[i] = (j / c) * TAU; A.first[i] = 0.3 + 0.7 * ((Q[i] / TAU + l * 0.13) % 1); A.last[i] = 0.7 * ((Q[i] / TAU + l * 0.13) % 1); } }
  A.frame = (t) => { s = t; const x = smooth(t / D); cx = at[0] + (to[0] - at[0]) * x; cy = at[1] + (to[1] - at[1]) * x; cz = at[2] + (to[2] - at[2]) * x; tl = 0.42 + 0.1 * sin(t * 0.3 + a.r[0] * 6); ct = cos(tl); st = sin(tl); const w = (0.3 + 0.06 * sin(t * 0.21)) * a.side; cw = cos(w); sw = sin(w); };
  A.put = (i) => {
    let x, y, z; if (i < ball) { const r = sqrt(1 - U[i] * U[i]), e = Q[i] + s * 0.4 * a.side; x = r * cos(e); y = U[i]; z = r * sin(e); const lit = max(0, -0.66 * a.side * x + 0.25 * y + 0.7 * z), band = 0.5 + 0.5 * sin(y * 9 + 0.5 * sin(e * 2)); o.g = 0.08 + 1.1 * lit * lit; three(SETS[a.hue][0], PEACH, ROSE, 0.75 * band + 0.25 * (1 - lit)); x *= R; y *= R; z *= R; }
    else { const r = U[i] * k, e = Q[i] + (a.side * s * 11) / U[i] * sqrt(30 / U[i]), run = 0.5 + 0.5 * cos(e - s * 1.1); x = r * cos(e); y = 0.6 * sin(e * 2 + s); z = r * sin(e); o.g = 0.30 + 0.6 * run * run * run * run; tint(U[i] > 36 ? VIOLET : ICE, PEARL, 0.55 * run * run); if (z < 0 && x * x + (z * st) ** 2 < R * R * 0.94) o.g *= 0.04; } // its far side is behind the ball
    const Y = y * ct - z * st * -1, Z = z * ct - y * st; o.x = cx + x * cw - Y * sw; o.y = cy + x * sw + Y * cw; o.z = cz + Z;
  };
  return A;
}

// A ribbon that winds round the name: low in front of it, high behind it.
function ribbon(a) {
  const { m, at, size: k } = a, A = base(m), LANES = m < 700 ? 4 : 5, per = Math.ceil(m / LANES), U = new Float32Array(m), Q = new Float32Array(m), N = 400, L = new Float64Array(N + 1), [ax, ay, az] = a.loop; let s = 0, whole = 0;
  const on = (e, c) => { c[0] = at[0] + ax * cos(e); c[1] = at[1] - ay * sin(e) - a.low * (0.5 - 0.5 * cos(2 * e)) * max(0, sin(e)); c[2] = at[2] + az * sin(e); }, C = [0, 0, 0], F = [0, 0, 0]; { on(0, C); for (let i = 1; i <= N; i++) { on((i / N) * TAU, F); L[i] = L[i - 1] + Math.hypot(F[0] - C[0], F[1] - C[1], F[2] - C[2]); C[0] = F[0]; C[1] = F[1]; C[2] = F[2]; } whole = L[N]; }
  const angle = (d) => { d = ((d % whole) + whole) % whole; let lo = 0, hi = N; while (hi - lo > 1) { const c = (lo + hi) >> 1; if (L[c] > d) hi = c; else lo = c; } return ((lo + (d - L[lo]) / (L[hi] - L[lo])) / N) * TAU; };
  for (let i = 0; i < m; i++) { U[i] = (floor(i / LANES) + 0.5 * (i & 1)) / per; Q[i] = (i % LANES) - (LANES - 1) / 2; A.first[i] = U[i]; A.last[i] = U[i]; } const long = min(per * 3.0, whole * 0.66), start = a.side > 0 ? 0 : whole / 2;
  let grow = 1; A.frame = (t) => { s = t; grow = (0.14 + 0.86 * smooth(t / 14)) * (1 - 0.72 * smooth((t - a.In - a.live + 3) / 8)); };
  A.put = (i) => {
    const u = U[i], d = start + a.side * (15 * s + (0.5 - u) * long * grow), e = angle(d), tw = 1.0 * sin(d * 0.021 + s * 0.35), w = Q[i] * 2.4 * k * (0.35 + 0.65 * smooth(min(u, 1 - u) * 9)); on(e, C); const wave = 2.6 * sin(d * 0.045 - s * 1.2), se = sin(e); 
    o.x = C[0] + cos(e) * w * sin(tw); o.y = C[1] + w * cos(tw) + wave * (1 - 0.5 * smooth((se - 0.1) / 0.4)); o.z = C[2] + w * sin(tw) * 0.9 * se; const run = ((u * 2.2 + s * 0.33) % 1 + 1) % 1; o.g = 0.40 + 0.75 * exp(-((run - 0.5) ** 2) * 50) + 0.3 * (1 - u) ** 6; three(a.hue & 1 ? ROSE : ICE, a.hue & 1 ? VIOLET : VIOLET, a.hue & 1 ? BLUE : ROSE, u);
  };
  return A;
}

// Northern lights: a curtain low over the skyline, folds and rays moving through it.
function aurora(a) {
  const { m, at, size: k } = a, A = base(m), rows = m < 700 ? 13 : 16, cols = Math.ceil(m / rows), wide = a.wide, U = new Float32Array(m), Q = new Float32Array(m); let s = 0, grow = 1;
  for (let i = 0; i < m; i++) { const c = floor(i / rows); U[i] = ((c + 0.5) / cols) * 2 - 1; Q[i] = ((i % rows) + 0.6 * hash(c * 3.1)) / rows; A.first[i] = 0.75 * abs(U[i]) + 0.25 * Q[i]; A.last[i] = 0.5 * (1 - Q[i]) + 0.5 * hash(c); }
  A.frame = (t) => { s = t; grow = (0.35 + 0.65 * smooth(t / (a.In + 3))) * (1 - 0.68 * smooth((t - a.In - a.live + 3) / 8)); };
  A.put = (i) => {
    const u = U[i], v = Q[i], x = u * wide * grow, w = x * 0.021, f = sin(w * 1.3 + s * 0.42) + 0.55 * sin(w * 2.9 - s * 0.6 + 1), tall = (54 + 16 * sin(w * 1.7 - s * 0.35 + 2)) * k; o.x = at[0] + x + 9 * cos(w * 1.3 + s * 0.42) + 4 * v * sin(s * 0.5 + w); o.z = at[2] + 24 * f - 8 * v; o.y = at[1] + 5 * sin(w * 1.1 + s * 0.3) + tall * v;
    const ray = 0.5 + 0.5 * sin(u * 41 + 3 * sin(s * 0.7 + u * 7)) * sin(u * 17 - s * 1.5), sweep = 0.5 + 0.5 * sin(u * 5 - s * 0.9 + a.r[0] * 6), edge = smooth((1 - abs(u)) * 5); o.g = edge * (0.10 + 0.95 * ray * (0.35 + 0.65 * sweep)) * exp(-v * 1.5) * 1.5 + 0.02; three(a.hue & 1 ? TEAL : GREEN, a.hue & 1 ? BLUE : TEAL, VIOLET, v);
  };
  return A;
}

// Flowers that open one after the other at different depths, small and far to large and near. blooms: [x, y, z, size, share of the machines]
function flowers(a) {
  const { m, blooms } = a, A = base(m), n = blooms.length, W = new Uint8Array(m), E = new Float32Array(m * 3), F = new Float32Array(m), K = new Float32Array(m), C = [], late = 1.7; let s = 0, i = 0, sum = 0;
  blooms.forEach(([x, y, z, big, share], w) => {
    sum += share; const end = w === n - 1 ? m : floor(m * sum), c = end - i, P = c > 300 ? 9 : c > 170 ? 7 : 6, tiers = c > 300 ? [[84, P, 1], [50, 6, 0.56]] : [[82, P, 1], [44, 4, 0.42]], all = tiers.reduce((p, q) => p + q[1] * q[2] * q[2], 0), from = i; let done = 0, p = 0;
    tiers.forEach(([deg, k, long], t) => { for (let q = 0; q < k; q++, p++) { done += (long * long) / all; const stop = min(end, from + Math.round(c * done)), g = stop - i, b = (TAU * (q + 0.5 * (t & 1))) / k + a.r[w % 3] * 2, d = ((deg + 6 * (hash(p + w * 31) - 0.5)) * Math.PI) / 180; for (let j = 0; j < g; j++, i++) { const u = 0.2 + 0.8 * Math.pow((j + 0.5) / g, 0.8), wd = (1.45 / k) * long * Math.pow(sin(Math.PI * Math.pow(u, 1.35)), 0.8) + 0.012, e = j % 5 < 4 ? (j & 1 ? 1 : -1) : 0, /* the edges and the rib */ l = u * long; E[i * 3] = sin(d) * cos(b) * l - sin(b) * e * wd; E[i * 3 + 1] = sin(d) * sin(b) * l + cos(b) * e * wd; E[i * 3 + 2] = cos(d) * l * 0.8 + (j & 1 ? 0.03 : -0.03); W[i] = w; F[i] = u * (0.45 + 0.55 * long); K[i] = 0.12 * hash(p + w * 17); } } }); while (i < end) { E[i * 3] = E[(i - 1) * 3]; E[i * 3 + 1] = E[(i - 1) * 3 + 1] + 0.06; W[i] = w; F[i] = 1; i++; }
    C.push([x, y, z, big, SETS[(a.hue + w) % SETS.length], -0.35 * a.side + 0.25 * (a.r[w % 3] - 0.5)]); });
  for (let j = 0; j < m; j++) { A.first[j] = (W[j] / n) * 0.7 + 0.3 * hash(j); A.last[j] = (W[j] / n) * 0.55 + 0.45 * (1 - F[j]); }
  A.frame = (t) => { s = t; };
  A.put = (i) => {
    const c = C[W[i]], w = W[i], t = s - a.In * 0.62 - w * late, open = 0.62 + 0.38 * smooth(t / 3.4), f = F[i], hang = max(0, t - 4) * 0.35, turn = 0.05 * t * a.side, ex = E[i * 3], ey = E[i * 3 + 1], ez = E[i * 3 + 2], cu = cos(turn), su = sin(turn), x = (ex * cu - ey * su) * open, y = (ex * su + ey * cu) * open, z = ez + (1 - open) * f * 0.8, cy = cos(c[5]), sy = sin(c[5]);
    o.x = c[0] + (x * cy + z * sy) * c[3]; o.y = max(4, c[1] + y * c[3] - hang * f * f * 5 + 0.8 * sin(s * 0.7 + w * 2)); o.z = c[2] + (z * cy - x * sy) * c[3];
    const d = (1.35 * smooth(t / 1.9) - f - K[i]) / 0.13, lit = smooth(d), breath = 0.85 + 0.25 * sin(t * 1.7 - f * 5); o.g = lit * (0.5 * breath + 1.0 * exp(-0.5 * (d - 1) * (d - 1))) + 0.02; three(c[4][0], c[4][1], c[4][2], smooth((f - 0.2) / 0.75));
  };
  return A;
}

// Rings that run out over the water: standing half circles, and the water makes them whole.
function rings(a) {
  const { m, at, size: k } = a, A = base(m), rad = [16, 31, 46, 61].map((r) => r * k), sum = rad.reduce((p, q) => p + q, 0), U = new Float32Array(m), Q = new Float32Array(m), W = new Uint8Array(m); let s = 0, i = 0; rad.forEach((r, w) => { const c = w === 3 ? m - i : Math.round((m * r) / sum); for (let j = 0; j < c; j++, i++) { U[i] = 0.03 + 0.94 * ((j + 0.5) / c); Q[i] = ((j % 3) - 1) * 2.4; W[i] = w; A.first[i] = 0.75 * (1 - w / 4) + 0.25 * abs(U[i] - 0.5) * 2; A.last[i] = 0.7 * (1 - w / 4) + 0.3 * hash(i); } });
  A.frame = (t) => { s = t; };
  A.put = (i) => { const w = W[i], grow = 0.3 + 0.7 * smooth((s - 1.2 + (3 - w) * -0.7) / 6), r = rad[w] * grow + 0.9 * sin(s * 1.5 - w * 1.3), e = U[i] * Math.PI, pulse = (((s * 0.42 - w * 0.23) % 1) + 1) % 1, b = exp(-((pulse - 0.3) ** 2) * 26); o.x = at[0] + r * cos(e); o.y = at[1] + r * sin(e); o.z = at[2] + Q[i] - w * 4; o.g = 0.20 + 0.95 * b; three(SETS[a.hue][0], SETS[a.hue][1], SETS[a.hue][2], w / 3); };
  return A;
}

// A butterfly, open to the bank, that never flies straight.
function butterfly(a) {
  const { m, at, to, size: k } = a, A = base(m), trunk = floor(m * 0.06), feel = 14, wing = m - trunk - feel, U = new Float32Array(m), Q = new Float32Array(m), D = a.live + a.In; let s = 0, th = 0, ct = 1, st = 0, cx = 0, cy = 0, cz = 0, bk = 0;
  const inside = (x, y) => { const a1 = ((x - 0.52) * 0.8 + (y - 0.36) * 0.6) / 0.56, b1 = (-(x - 0.52) * 0.6 + (y - 0.36) * 0.8) / 0.36, a2 = ((x - 0.36) * 0.72 - (y + 0.4) * 0.69) / 0.44, b2 = ((x - 0.36) * 0.69 + (y + 0.4) * 0.72) / 0.3; const p = 1 - a1 * a1 - b1 * b1, q = 1 - a2 * a2 - b2 * b2; return x > 0.06 ? max(p, q) : -1; }; { let n = 0; for (let i = 1; n < wing; i += 1) { const x = ((i * 0.7548776662) % 1) * 1.1, y = ((i * 0.5698402910) % 1) * 1.8 - 0.86; if (inside(x, y) > 0.0) { U[n] = x * (n & 1 ? 1 : -1); Q[n] = y; n++; if (n < wing) { U[n] = x * (n & 1 ? 1 : -1); Q[n] = y; n++; } } } }
  for (let i = 0; i < m; i++) { if (i >= wing) { const j = i - wing; U[i] = 0; Q[i] = j < trunk ? 0.42 - (0.95 * j) / trunk : 0; } A.first[i] = i < wing ? 0.7 * abs(U[i]) + 0.2 * hash(i) : 0.1; A.last[i] = 0.4 + 0.6 * hash(i) - 0.4 * abs(U[i]); }
  A.frame = (t) => { s = t; const x = t / D, p = (t * TAU) / 3.6; th = 0.62 + 0.52 * sin(p); ct = cos(th); st = sin(th); cx = at[0] + (to[0] - at[0]) * x + 9 * sin(t * 0.8 + 1); cy = at[1] + (to[1] - at[1]) * x + 4.5 * sin(t * 1.15) - 2.6 * sin(p - 0.4); cz = at[2] + (to[2] - at[2]) * x + 6 * sin(t * 0.5); bk = 0.2 * sin(t * 0.8 + 2.4) - 0.12 * a.side; };
  A.put = (i) => {
    let x, y, z; if (i < wing) { const w = abs(U[i]); x = U[i] * ct * 29 * k; z = w * st * 29 * k; y = Q[i] * 29 * k; const e = inside(w, Q[i]), rim = 1 - smooth(e * 4), eye = exp(-((w - 0.74) ** 2 + (Q[i] - 0.52) ** 2) * 90) + exp(-((w - 0.45) ** 2 + (Q[i] + 0.55) ** 2) * 110), vein = 0.5 + 0.5 * cos(Math.atan2(Q[i] - 0.02, w) * 16); o.g = 0.22 + 0.5 * vein * (1 - rim) + 0.5 * rim + 0.9 * eye; if (eye > 0.35) tint(ICE, PEARL, 0.3); else three(SETS[a.hue][0], SETS[a.hue][1], SETS[a.hue][2], clamp(w * 0.6 + rim * 0.5)); }
    else if (i < wing + trunk) { x = 1.1 * (i & 1 ? 1 : -1); y = Q[i] * 29 * k; z = 0; o.g = 0.6; tint(PEARL, PEARL, 0); } else { const j = i - wing - trunk, q = floor(j / 2) / 7; x = (j & 1 ? 1 : -1) * (1.6 + 8 * q * q + 1.5 * q) * k; y = (13 + 15 * q) * k; z = 2 * q; o.g = 0.6; tint(PEARL, PEARL, 0); }
    const c = cos(bk), d = sin(bk); o.x = cx + x * c - y * d; o.y = cy + x * d + y * c * 0.96; o.z = cz + z + y * 0.25;
  };
  return A;
}

// A spiral galaxy, far away, tipped toward the bank.
function galaxy(a) {
  const { m, at, size: k } = a, A = base(m), core = floor(m * 0.2), U = new Float32Array(m), Q = new Float32Array(m), H = new Float32Array(m), R = 40 * k; let s = 0, c1 = 1, s1 = 0, c2 = 1, s2 = 0;
  for (let i = 0; i < m; i++) { if (i < core) { U[i] = 0.2 * Math.cbrt((i + 0.5) / core); Q[i] = i * GOLDEN; H[i] = (1 - (2 * ((i * 0.618) % 1))) * 0.09; } else { const j = (i - core + 0.5) / (m - core), arm = i & 1; U[i] = 0.2 + 0.8 * Math.pow(j, 0.62); Q[i] = arm * Math.PI + 4.1 * Math.log(U[i] / 0.2 + 0.25) + ((((i >> 1) % 4) - 1.5) * 0.24 + (hash(i) - 0.5) * 0.26) / (0.45 + U[i]); H[i] = (hash(i + 7) - 0.5) * 0.09; } A.first[i] = U[i]; A.last[i] = 1 - U[i]; }
  A.frame = (t) => { s = t; const tip = 0.62 + 0.14 * sin(t * 0.25 + a.r[0] * 6), w = 0.45 * a.side; c1 = cos(tip); s1 = sin(tip); c2 = cos(w); s2 = sin(w); };
  A.put = (i) => { const u = U[i], e = Q[i] - a.side * s * 0.34 + (a.side < 0 ? 0 : 0), r = u * R * (0.72 + 0.28 * smooth(s / 9)), x = a.side * r * cos(e), z = r * sin(e), h = H[i] * R, y = z * s1 + h * c1, Z = z * c1 - h * s1; o.x = at[0] + x * c2 - y * s2; o.y = at[1] + x * s2 + y * c2; o.z = at[2] + Z; const w = 0.6 + 0.6 * sin(s * 2.1 + i * 2.7); o.g = i < core ? 0.75 + 0.2 * w : (0.22 + 0.5 * w * w) * (1.15 - 0.5 * u) + 0.35 * bump((((u * 1.3 - s * 0.2) % 1) + 1) % 1 - 0.5, 60); three(GOLD, a.hue & 1 ? ROSE : BLUE, a.hue & 1 ? VIOLET : ICE, smooth((u - 0.12) / 0.75)); };
  return A;
}

// A feather that comes down, from one side to the other and back.
function feather(a) {
  const { m, at, to, size: k } = a, A = base(m), quill = floor(m * 0.075), U = new Float32Array(m), Q = new Float32Array(m), D = a.live + a.In, L = 80 * k; let s = 0, n = quill, dx = 0, dy = 0, dz = 0, c = 1, d = 0, twist = 0;
  const wide = (u) => 0.185 * Math.pow(sin(Math.PI * Math.pow(clamp((u - 0.16) / 0.84), 0.62)), 0.7); for (let i = 0; i < quill; i++) { U[i] = (i + 0.5) / quill; Q[i] = 0; } for (let i = 1; n < m; i++) { const u = 0.17 + 0.83 * ((i * 0.7548776662) % 1), q = ((i * 0.5698402910) % 1) * 0.5 - 0.25; if (abs(q) < wide(u) && abs(q) > 0.012) { U[n] = u; Q[n] = q; n++; } }
  for (let i = 0; i < m; i++) { A.first[i] = 0.8 * U[i] + 0.2 * hash(i); A.last[i] = 0.7 * (1 - U[i]) + 0.3 * hash(i); }
  A.frame = (t) => { s = t; const x = t / D, p = t * 0.95 + a.r[0]; dx = at[0] + (to[0] - at[0]) * x + 13 * a.sway * sin(p); dy = at[1] + (to[1] - at[1]) * x + 3.2 * cos(2 * p); dz = at[2] + 5 * cos(p); const e = 0.75 * a.side + 0.42 * cos(p); c = cos(e); d = sin(e); twist = 0.35 + 0.5 * sin(p + 0.6); };
  A.put = (i) => { const u = U[i], q = Q[i], y = (u - 0.5) * L - abs(q) * L * 0.55, bend = 9 * k * (u - 0.4) * (u - 0.4) * 2 + q * L * cos(twist) + 0.7 * sin(s * 2 - u * 7), z = q * L * sin(twist); o.x = dx + bend * c - y * d; o.y = dy + bend * d + y * c; o.z = dz + z; const barb = 0.5 + 0.5 * cos((u + abs(q) * 0.8) * 95), gleam = bump((((u - s * 0.24) % 1.3) + 1.3) % 1.3 - 0.65, 40); o.g = i < quill ? 0.8 : 0.24 + 0.34 * barb + 0.6 * gleam; three(PEARL, SETS[a.hue][1], a.hue & 1 ? VIOLET : BLUE, smooth(0.15 + abs(q) * 3 + 0.35 * (1 - u))); };
  return A;
}

export const MAKE = { jelly, manta, comet, planet, ribbon, aurora, flowers, rings, butterfly, galaxy, feather };

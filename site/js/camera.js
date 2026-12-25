// One designed camera path over the film, with weight. Keys are [film second, eye, look, vertical fov at 16:9].
import { FILM as F, smoother, tempoAt, tripAt } from './show.js';
import { view } from './opening.js';

// Near passes: in a figure change the camera may leave its path and fly with one machine, about three metres off, so its neighbours hang near the lens.
// on: film seconds [from where it may join, by where it has to let go, by where the path's own picture must stand again], back: the same for a film that runs backward.
// who, by swarm size: [machine, bearing, pitch, metres] of the view in degrees, 0 faces the city: close to where the path looks at that moment, so joining is a move forward and hardly a turn.
// join: its own rate for flying up to the machine, where the way is long. rise: metres the camera keeps higher on the way in and out, to clear the parked machines.
// way: where the machine stands in the picture when the camera arrives and where it has drifted to six seconds later, [side, down]. Side 1.75 is the left edge, -1.75 the right, down 1.1 the upper edge.
export const PASSES = [
  { join: 1.75, rise: 1.5, on: [F.home + 2, F.one - 4, F.one + 2], back: [F.one - 1, F.home + 12, F.home + 1], way: [[-0.6, 0.45], [0.5, 0.1]], who: { 4096: [1188, -30, 8, 1.9], 1792: [520, -2, -4, 2.3] } },
  { on: [F.out + 1, F.geese - 8, F.geese + 1], back: [F.geese + 1, F.out + 8, F.out - 1], way: [[0.7, 0], [-0.5, 0.3]], who: { 4096: [1188, -25, 0, 1.7], 1792: [520, -10, -4, 1.7] } },
  { join: 1.75, on: [F.seed + 13, F.seed + 24.5, F.seed + 34], back: [F.seed + 25, F.seed + 15, F.seed + 3], way: [[-0.5, 0.3], [0.5, 0.3]], who: { 4096: [1188, -40, 4, 1.7], 1792: [520, -40, 4, 1.7] } }, // one machine in the gust, after the shape has been seen torn
];
// "Follow a drone" picks one of these: lit in every figure (chosen again after every bake)
export const RIDERS = {"1792":[89,130,159,186,188,311,368,370,748,860,861,918,1216,1244,1265,1293,1296,1297,1303,1328,1349,1350,1352,1356,1359,1379,1392,1411,1413,1435,1436,1437,1439,1463,1467,1469,1470,1495,1496,1497],"4096":[338,518,582,596,646,770,775,898,904,964,967,1027,1029,1093,1094,1096,1222,1287,1608,2790,2856,2919,2982,2985,3115,3286,3287,3288,3311,3342,3343,3344,3345,3348,3350,3351,3352,3355,3368,3410]};
// How far the camera swings out from a followed machine once it holds its place, in metres: far enough to see what it is a part of.
export const SWING = { name: 85, one: 6, geese: 80, whale: 125, seed: 95, dark: 6 };
// between these film seconds the view rides on the real height of the one drone
export const LIFTED = [F.one, F.one + 2, F.one + 16, F.lift + 4];
export const RIDE = { fov: 38, join: 2.1, leave: 2.3, need: 4.3, go: 2.5, path: 4.2, clock: 4.6, lead: 4, turn: 38, follow: 2.2, swing: 1.7 }; // the weights: rates per second of the three-stage lags below (95 percent after 6.3 / rate seconds). need: seconds a pass must have ahead of it to begin, go: seconds before its end at which it lets go
// One path; tall: the same for portrait screens, where the figure has to fit the width.
export function cameraKeys(pad, tall = false) {
  const [hx, hy, hz] = pad, X = (wide, up) => (tall ? up : wide);
  return [
    [0, [0, 3.7, 4.5], [0, 20.5, -300], 42],
    [F.home, [0, 4, 2.5], [0, 22, -300], 42],
    [F.home + 11, [4, 8, 30], [0, 40, -260], 47],
    [F.home + 25, [hx + 4, 5.5, hz + 15], [hx - 6, 11, hz - 60], 50],
    // the one drone: on its pad, eye level with the lamp; then round it while it climbs (engine.js adds its real height, see LIFTED)
    [F.one, [hx + 0.62, hy + 0.15, hz + 1.25], [hx + 0.02, hy + 0.10, hz], 34],
    [F.one + 6, [hx + 0.44, hy + 0.11, hz + 1.08], [hx + 0.01, hy + 0.07, hz], 34],
    [F.one + 10.2, [hx + 0.86, hy + 0.02, hz + 1.06], [hx, hy - 0.05, hz], 36],
    [F.one + 13.8, [hx + 1.18, hy - 0.20, hz + 0.72], [hx, hy - 0.10, hz], 36],
    // the amber one leaves alone: back from it and up after it, then the rows light
    [F.one + 15, [hx + 1.35, hy + 0.05, hz + 1.3], [hx + 0.22, hy + 0.06, hz], 38],
    [F.lift + 1, [hx + 2.6, hy + 0.5, hz + 8], [hx + 0.4, hy + 5, hz - 3], 48],
    [F.lift + 4.5, [hx + 4.6, hy + 0.8, hz + 20], [hx - 1, hy + 11, hz - 14], 54],
    // back over the field while the rows leave: they lift past the lens, and at the end the whole sheet hangs in the picture
    [F.lift + 11, [hx + 1, 3.4, 110], [0, 16, 15], 56],
    // the second dusk: the burning sheet from the back of the field, then under the curtains, then inside the dome, and out from under the crown
    [F.lift + 18, [3, 4.6, X(158, 172)], [0, X(27, 32), 40], 60],
    [F.lift + 25, [1, 4.2, X(154, 168)], [0, X(28, 33), 36], 60],
    [F.lift + 35, [0, 3.2, 124], [0, 27, 20], 66],
    [F.lift + 47, [0, 3, 110], [0, X(40, 47), 22], X(74, 66)],
    [F.lift + 54, [0, 3, 106], [0, X(42, 49), 22], X(74, 66)],
    [F.lift + 63, [1, 8, X(182, 168)], [0, 32, 60], 62],
    [F.out + 18, [4, 9, 60], [0, 62, -190], 54],
    // geese: from the bank, wide, their light on the water under them. Then up and out to meet them, until one bird crosses the picture from wingtip to wingtip
    [F.geese, [-34, 4, -36], [X(-8, -10), X(83, 75), -300], X(60, 51)],
    [F.geese + 5, [-35, 4.5, -40], [X(-4, -10), X(86, 76), -300], X(60, 51)],
    [F.geese + 10, [X(-6, -30), 60, X(-150, -136)], [X(34, -8), X(126, 118), -290], X(58, 52)],
    [F.turn - 2.4, [X(13, -20), X(120, 117), X(-232, -226)], [X(39, -4), X(137, 147), X(-276, -285)], X(61, 58)],
    [F.turn + 1, [X(14, -20), X(120, 117), X(-233, -227)], [X(41, -4), X(137, 147), X(-278, -286)], X(61, 58)],
    // down with the geese, then still, low over the dark water, while the whale swims underneath
    [F.turn + 6, [X(11, -20), X(106, 108), X(-226, -222)], [X(80, 62), X(92, 96), -350], X(60, 58)],
    [F.turn + 12, [X(-13, -26), 64, X(-180, -186)], [X(70, 78), 14, -350], 58],
    [F.turn + 17, [X(-28, -30), X(28, 34), X(-138, -140)], [X(52, 74), X(-16, -20), -330], X(56, 54)],
    [F.turn + 20.5, [X(-36, -34), X(18, 24), X(-113, -110)], [X(48, 74), X(-14, -26), -300], X(56, 54)],
    [F.whale + 2.5, [X(-37, -35), X(17, 23), X(-112, -110)], [X(50, 74), X(-12, -24), -300], X(56, 54)],
    // whale: low and close while it rises out of the top of the picture. Back for the fall, so the whole of it is seen, and still for the splash
    [F.whale + 9, [X(-52, -46), 4, X(-160, -150)], [X(28, 34), X(42, 48), -299], X(60, 54)],
    ...(tall ? [[F.whale + 17, [-34, 2.8, -178], [22, 66, -299], 56], [F.whale + 23, [-34, 2.8, -176], [14, 66, -298], 56]]
      : [[F.whale + 14, [-55, 3.2, -142], [23, 52, -299], 59], [F.whale + 20, [-62, 2.8, -94], [10, 60, -299], 55], [F.whale + 27.5, [-63, 2.8, -91], [0, 61, -298], 55]]), // wide screens: back while it rises, so that at its full height the whole animal stands clear of the header
    [F.whale + 32, [X(-68, -72), 3.2, X(-94, -96)], [X(-12, -10), 56, -296], X(57, 57)],
    [F.whale + 40, [X(-70, -76), 3, X(-100, -84)], [X(-28, -32), X(46, 46), -294], X(60, 62)],
    [F.whale + 47, [X(-64, -60), 3, X(-112, -84)], [X(-32, -32), X(41, 42), -292], X(62, 63)],
    [F.away, [X(-62, -56), 3, X(-114, -86)], [X(-32, -32), X(41, 42), -292], X(62, 63)],
    // seedhead: from the bank, square to the wind, its globe on the dark of the sky. The camera holds still while the gust crosses
    [F.away + 13, [-42, 5, -44], [X(8, -4), 74, -300], X(46, 46)],
    [F.seed, [-30, 4, -20], [X(20, 4), 84, -300], X(38, 41)],
    [F.seed + 5, [-30, 4, -20], [X(20, 6), 84, -300], X(38, 41)],
    [F.seed + 11, [-30, 4, -20], [X(44, 42), 84, -300], X(39, 45)],
    [F.seed + 27, [-30, 4, -20], [X(44, 42), 84, -300], X(39, 45)],
    // the blackout: level with the water, so that the one lamp and its reflection stand the same way above and below the far shore
    [F.down - 3, [-10, 3.3, -41], [X(3, 0), X(16, 12), -300], X(54, 48)],
    [F.down + 7, [-9, 3.2, -42], [X(5, 4), X(12, 9), -300], X(53, 47)],
    [F.down + 20, [1, 9.5, 76], [6, 28, -160], 54],
    [F.down + 38, [-3, 13, 182], [0, 3, 62], 50],
    // the end: down between the rows, to the machine it started with
    [F.dark + 5, [-3, 12.4, 176], [0, 3, 58], 48],
    [F.dark + 13.5, [hx - 1, 5.2, hz + 30], [hx - 1.5, 1.6, hz - 24], 46],
    [F.end - 5, [hx + 1.5, 2.5, hz + 6.2], [hx + X(-0.2, 0), 1.35, hz - 3], 42],
    [F.end, [hx + X(0.9, 0.6), X(1.9, 1.95), hz + X(2.05, 2.5)], [hx + X(-0.25, 0), X(1.42, 1.36), hz - 2], X(42, 40)],
  ];
}

const LOW = 1.34, RAD = Math.PI / 180, ln = Math.log, clamp1 = (x) => (x < -1 ? -1 : x > 1 ? 1 : x);
// Weight. n lags in a row: starts slowly, settles slowly, never overshoots, and a goal that jumps or turns back gives no jerk. q[n - 1] is the result.
const lag = (q, to, rate, dt) => { const k = 1 - Math.exp(-rate * dt); for (let i = 0; i < q.length; i++) { q[i] += (to - q[i]) * k; to = q[i]; } return to; };
const grip = (w) => (w * w * 1.01) / (w + 0.01); // so that a weight that has all but run out can be dropped without a step
const over = (y, floor, soft) => { const d = y - floor; return floor + (d + Math.sqrt(d * d + soft * soft)) / 2; }; // stay above a height without a kink
const unit = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; v[0] /= l; v[1] /= l; v[2] /= l; return l; };
// from a toward b along the one great arc between them; a and b are unit vectors
const arc = (a, b, k, o) => { const w = Math.acos(clamp1(a[0] * b[0] + a[1] * b[1] + a[2] * b[2])), s = Math.sin(w), x = s < 1e-5 ? 1 - k : Math.sin((1 - k) * w) / s, y = s < 1e-5 ? k : Math.sin(k * w) / s; for (let c = 0; c < 3; c++) o[c] = a[c] * x + b[c] * y; unit(o); };
const spin = (v, r) => { const a = Math.hypot(r[0], r[1], r[2]); if (a < 1e-7) return; const x = r[0] / a, y = r[1] / a, z = r[2] / a, C = Math.cos(a), S = Math.sin(a), d = (x * v[0] + y * v[1] + z * v[2]) * (1 - C), X = v[0], Y = v[1], Z = v[2]; v[0] = X * C + (y * Z - z * Y) * S + x * d; v[1] = Y * C + (z * X - x * Z) * S + y * d; v[2] = Z * C + (x * Y - y * X) * S + z * d; };
const f3 = () => new Float64Array(3);
// Machines in the air give way to the lens: from two metres on they slip round it, and none comes nearer than BERTH. They move along the line of sight, so nothing seems to dodge.
const BERTH = 0.72, B4 = BERTH ** 4; let given = null;
function giveWay(inst, eye, n, S) { if (inst === given) return; given = inst; for (let i = 0, o = 0; i < n; i++, o += S) { const x = inst[o] - eye[0], y = inst[o + 1] - eye[1], z = inst[o + 2] - eye[2], d2 = x * x + y * y + z * z; if (d2 > 6 || inst[o + 1] < LOW) continue; const k = (Math.pow(1 + B4 / (d2 * d2 + 1e-9), 0.25) - 1) * Math.min(1, (inst[o + 1] - LOW) * 12); inst[o] += x * k; inst[o + 1] += y * k; inst[o + 2] += z * k; } }

// The rig. It owns the final eye, view direction and lens. Everything that moves the view has its own weight, in the frame it belongs to: the path in the world, a near pass and the followed machine relative
// to that machine (at film speed it does 200 m/s, a camera with weight in the world would trail it by tens of metres). Smooth parts, joined along one arc and by a constant ratio of distance, give a smooth whole.
export function createCamera(wide, tall) {
  const D = 7, prep = (keys) => { const K = keys.map(([t, e, l, f]) => ({ t, v: [...e, Math.atan2(l[0] - e[0], e[2] - l[2]), Math.atan2(l[1] - e[1], Math.hypot(l[0] - e[0], l[2] - e[2])), ln(Math.hypot(l[0] - e[0], l[1] - e[1], l[2] - e[2])), f] })); // between two keys the view turns by angles: a look point that runs off from 1 m to 300 m would do all its turning in the first moment
  // Fritsch-Carlson style slopes: smooth through every key, no overshoot past one
  K.forEach((k, i) => { k.m = new Float64Array(D); if (i === 0 || i === K.length - 1) return; const a = K[i - 1], b = K[i + 1], h0 = k.t - a.t, h1 = b.t - k.t; for (let c = 0; c < D; c++) { const s0 = (k.v[c] - a.v[c]) / h0, s1 = (b.v[c] - k.v[c]) / h1; k.m[c] = s0 * s1 <= 0 ? 0 : (3 * (h0 + h1)) / ((2 * h1 + h0) / s0 + (h1 + 2 * h0) / s1); } }); return K; }, sets = [prep(wide), prep(tall)]; let K = sets[0];
  const at = (t, o) => {
    let i = 0; while (i < K.length - 2 && t > K[i + 1].t) i++; const a = K[i], b = K[i + 1], h = b.t - a.t, x = Math.min(1, Math.max(0, (t - a.t) / h)), x2 = x * x, x3 = x2 * x;
    for (let c = 0; c < D; c++) o[c] = (2 * x3 - 3 * x2 + 1) * a.v[c] + (x3 - 2 * x2 + x) * h * a.m[c] + (3 * x2 - 2 * x3) * b.v[c] + (x3 - x2) * h * b.m[c];
    const far = Math.exp(o[5]), flat = Math.cos(o[4]) * far; o[5] = o[2] - Math.cos(o[3]) * flat; o[3] = o[0] + Math.sin(o[3]) * flat; o[4] = o[1] + Math.sin(o[4]) * far; return o;
  };
  const goal = new Float64Array(D), last = new Float64Array(D), film = new Float64Array(2), P = Array.from({ length: D }, () => new Float64Array(2)), eye = [0, 0, 0], look = [0, 0, 0], bank = [0, 0, 0], ride = [0, 0, 0], dir = f3(), p = f3(), v = f3(), off = f3(), to = f3(), m = f3(), rise = [0, 0];
  const pass = { on: null, who: -1, w: 0, q: f3(), last: null, dirn: 1, age: 0, held: 0, flow: 1 }, tail = { who: -1, w: 0, q: f3(), last: null, dirn: 1, age: 0 }, ridden = { q: f3(), out: f3(), far: f3(), slide: f3(), who: -1, old: -1, turn: 0, for: 0 };
  let fresh = true, lifted = 0;
  // Beside a machine: off is the seat seen from it, to the way we look from there. k = 0 leaves the view as it is.
  function beside(k, fov, floor, rise = 0) {
    for (let c = 0; c < 3; c++) v[c] = eye[c] - p[c]; const d = unit(v), L = unit(off), far = Math.exp(ln(d) * (1 - k) + ln(L) * k); arc(v, off, k, m); for (let c = 0; c < 3; c++) eye[c] = p[c] + m[c] * far; eye[1] = over(eye[1], LOW + (floor - LOW) * k + 16 * rise * k * k * (1 - k) * (1 - k), 0.25 * k);
    arc(dir, to, k, dir); api.fov += (fov - api.fov) * k;
  }
  // Which near pass, if any. Everyone travels at the same speed, so everyone who flies through a figure change gets the whole of it. s: the show now, want: the stop it is heading for, n: swarm size
  function plan(s, want, n, dt, busy) {
    if (Math.abs(s.v) > 0.1) pass.flow = Math.sign(s.v);
    const time = (x) => { const [a, b, c] = pass.flow > 0 ? x.on : x.back, g = pass.flow, t = (s.clock - a) * g, w = (want - a) * g; return t < 0 || t > (b - a) * g || w < 0 ? -1 : w < (b - a) * g ? 99 : Math.abs(tripAt(w < (c - a) * g ? want : c) - tripAt(s.clock)); }; // seconds this pass has left: -1 outside, 99 for a stop inside it
    if (pass.on) { pass.held += dt; if (busy || (pass.held > 2 && time(pass.on) < RIDE.go)) pass.on = null; }
    else if (!busy && pass.w < 0.03 && Math.abs(tripAt(want) - tripAt(s.clock)) > RIDE.need /* not when the show is about to be held */) for (const x of PASSES) if (x.who[n] && time(x) > RIDE.need) { if (pass.w > 0) { tail.who = pass.who; tail.last = pass.last; tail.dirn = pass.dirn; tail.age = pass.age; tail.q.set(pass.q); pass.q.fill(0); } pass.on = x; pass.last = x; pass.who = x.who[n][0]; pass.age = pass.held = 0; pass.dirn = pass.flow; }
  }
  const api = {
    fix: null, at, eye, dir, look, bank, ride, fov: 42, pass, portrait(on) { const k = sets[on ? 1 : 0]; if (k !== K) { K = k; fresh = true; } },
    cut() { fresh = true; }, // the settled view at once
    // The view of someone who has been travelling for a while: after the show was moved in the dark the camera has its speed already.
    run(s, inst, time, o, v) { const now = { ...s }, dt = 0.02; fresh = true; for (let k = 100; k >= 0; k--) { now.clock = s.clock - v * tempoAt(s.clock) * k * dt; api.step(now, inst, dt, time, o); } },
    // s: the show's readings, inst: the machines, o: { E, hero, n, want, asp, stride }. Leaves eye, dir, look, fov, bank and ride behind.
    step(s, inst, dt, time, o) {
      const E = o.E, tallScreen = o.asp < 1, S = o.stride; if (api.fix) fresh = true; if (fresh) film.fill(s.clock);
      // the path: the camera's own clock runs after the show's, and the place on the path has weight again
      const f0 = film[1]; at(f0, last); at(lag(film, s.clock + Math.max(-RIDE.lead, Math.min(RIDE.lead, o.want - s.clock)), RIDE.clock, dt), goal);
      // where the path turns sharply the camera takes its time, however fast the film runs; the weight below rounds that off
      { let x = 0, a = 0, b = 0; for (let c = 0; c < 3; c++) { const p = last[c + 3] - last[c], q = goal[c + 3] - goal[c]; x += p * q; a += p * p; b += q * q; } const w = Math.acos(clamp1(x / Math.sqrt(a * b))) / RAD, most = RIDE.turn * dt; if (w > most && !fresh) at((film[1] = f0 + ((film[1] - f0) * most) / w), goal); }
      if (api.fix) goal.set(api.fix); else if (s.age < 1e3) { view(s.age, tallScreen, rise); goal[4] += rise[0] * (goal[2] - goal[5]); goal[6] += rise[1]; } // the opening looks up after the amber lamp
      // a hand on the tripod: slow drift, scaled by how far away the subject is
      const far = Math.hypot(goal[0] - goal[3], goal[1] - goal[4], goal[2] - goal[5]), d = Math.min(1, far * 0.004) + far * 0.0011;
      goal[0] += Math.sin(time * 0.21) * d * 1.6; goal[1] += Math.sin(time * 0.17 + 1) * d * 0.35; goal[3] += Math.sin(time * 0.13 + 2) * far * 0.006; goal[4] += Math.sin(time * 0.19) * far * 0.003;
      for (let c = 0; c < 3; c++) to[c] = goal[c + 3] - goal[c]; unit(to); for (let c = 0; c < 3; c++) goal[c + 3] = to[c];
      for (let c = 0; c < D; c++) { if (fresh) P[c].fill(goal[c]); goal[c] = lag(P[c], goal[c], RIDE.path, dt); }
      for (let c = 0; c < 3; c++) { eye[c] = goal[c]; dir[c] = goal[c + 3]; } unit(dir); api.fov = goal[6];
      if (!api.fix) { const [a, b, c, e] = LIFTED, x = film[1], up = Math.min(1.8, Math.max(0, inst[o.hero * S + 1] - o.rest)), most = fresh ? 9 : 5 * dt; lifted += Math.max(-most, Math.min(most, up - lifted)); eye[1] = over(eye[1] + lifted * smoother((x - a) / (b - a)) * (1 - smoother((x - c) / (e - c))), LOW, 0.03); }
      for (let c = 0; c < 3; c++) bank[c] = eye[c]; ride.fill(0); // the figures are lit for whoever stands here. Someone who rides along must not switch off the side he flies past
      // flying with the swarm between two figures; not when the page has jumped
      const go = E.follow >= 0 ? dt : dt * Math.min(1, Math.abs(s.v)); /* a held show holds the way to a machine and back as well */ plan(s, o.want, o.n, go, api.fix || E.follow >= 0); if (fresh) { pass.on = null; for (const x of PASSES) if (!api.fix && !s.v && x.who[o.n] && s.clock > x.on[0] + 2 && s.clock < x.on[1]) { pass.on = pass.last = x; pass.who = x.who[o.n][0]; pass.age = 0; pass.dirn = 1; } pass.q.fill(pass.on ? 1 : 0); }
      pass.w = lag(pass.q, pass.on ? 1 : 0, pass.on ? pass.on.join || RIDE.join : RIDE.leave, go); if (pass.w < 3e-4 && !pass.on) pass.w = 0;
      if (fresh) tail.q.fill(0); tail.w = lag(tail.q, 0, RIDE.leave, go); if (tail.w < 3e-4) tail.w = 0; if (tail.w > 0) near(tail, inst, go, o, tallScreen, S); if (pass.w > 0) near(pass, inst, go, o, tallScreen, S);
      follow(s, inst, dt, time, o, tallScreen, S); if (!o.keep) giveWay(inst, eye, o.n, S); fresh = false; for (let c = 0; c < 3; c++) look[c] = eye[c] + dir[c] * 10; return api;
    },
  };
  // Beside the machine of one near pass
  function near(pass, inst, dt, o, tallScreen, S) {
    pass.age += dt; const [, az, el, dist] = pass.last.who[o.n], A = az * RAD, L = el * RAD, i = pass.who * S, [g, h] = pass.last.way, u = smoother(pass.age / 7), x = pass.dirn > 0 ? u : 1 - u, side = (g[0] + (h[0] - g[0]) * x) * (tallScreen ? 0.42 : 1), down = (g[1] + (h[1] - g[1]) * x) * (tallScreen ? 1.15 : 1), far = dist * (tallScreen ? 0.85 : 1);
    to[0] = Math.sin(A) * Math.cos(L); to[1] = Math.sin(L); to[2] = -Math.cos(A) * Math.cos(L); const r0 = Math.cos(A), r2 = Math.sin(A), u0 = -Math.sin(A) * Math.sin(L), u1 = Math.cos(L), u2 = Math.cos(A) * Math.sin(L), z = far / 3.2;
    off[0] = -to[0] * far + (r0 * side - u0 * down) * z; off[1] = -to[1] * far - u1 * down * z; off[2] = -to[2] * far + (r2 * side - u2 * down) * z;
    for (let c = 0; c < 3; c++) { p[c] = inst[i + c]; ride[c] += (inst[i + 12 + c] - ride[c]) * pass.w; } beside(grip(pass.w), RIDE.fov * (tallScreen ? 1.25 : 1), 1.5, pass.last.rise);
  }
  // One machine, close while it travels and out to its figure once it holds its place. Still beside another one: slide over to it
  function follow(s, inst, dt, time, o, tallScreen, S) {
    const E = o.E, R = ridden, on = E.follow >= 0; if (on && E.follow !== R.who) { const near = E.followW > 0.02 && R.who >= 0; R.old = near ? R.who : E.follow; if (!near) R.turn = E.follow % 6.2832; R.slide.fill(near ? 0 : 1); R.who = E.follow; R.for = 0; } lag(R.slide, 1, RIDE.follow, dt); R.for = on ? R.for + dt : 0;
    E.followW = lag(R.q, on ? 1 : 0, RIDE.follow, dt); if (!on && E.followW < 3e-4) { E.followW = 0; R.q.fill(0); R.out.fill(0); }
    const reach = SWING[s.name]; if (on || !E.followW) { if (reach) { if (!E.swing || R.out[2] < 0.01) R.far.fill(ln(reach)); lag(R.far, ln(reach), 1.5, dt); } E.swing = lag(R.out, on && R.for > 5 && reach && Math.abs(s.v) < 0.5 ? 1 : 0, RIDE.swing, dt); }
    if (!E.followW || R.who < 0) return; const i = R.who * S, j = R.old * S, h = R.slide[2], a = time * 0.06 + R.turn, close = tallScreen ? 1.75 : 1.35, far = close * Math.exp((R.far[2] + (tallScreen ? 0.223 : 0) - ln(close)) * E.swing), k = grip(E.followW);
    for (let c = 0; c < 3; c++) p[c] = inst[j + c] + (inst[i + c] - inst[j + c]) * h; off[0] = Math.sin(a) * 0.7; off[1] = -0.26; off[2] = 0.8 + Math.cos(a) * 0.25; unit(off); for (let c = 0; c < 3; c++) off[c] *= far; off[1] = over(p[1] + off[1], 1.42, 0.2) - p[1];
    for (let c = 0; c < 3; c++) to[c] = -off[c]; to[1] += 0.03; unit(to); for (let c = 0; c < 3; c++) ride[c] += (inst[i + 12 + c] - ride[c]) * k; beside(k, 42, 1.42);
  }
  return api;
}

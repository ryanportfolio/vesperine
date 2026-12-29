// One take. The site's whole evening, its own camera, never a cut. Everything here hangs on the evening's own clock
// (film seconds), so picture, speed and drawing cannot drift apart. The site's picture is never treated.
// Style is in what is drawn into the scene: the opening, the one drone, the geese, the whale, thrown water and wind.
import { FILM, tempoAt } from './site.js'; import { FLOWN } from './flown.js';
export const FPS = 60, W0 = 3840;
const clamp = (x) => Math.max(0, Math.min(1, x)), mix = (a, b, k) => a + (b - a) * k, io = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
// a value between marks [film second, value], eased from each to the next
const curve = (M) => (f) => { if (f <= M[0][0]) return M[0][1]; for (let i = 1; i < M.length; i++) if (f < M[i][0]) return mix(M[i - 1][1], M[i][1], io((f - M[i - 1][0]) / (M[i][0] - M[i - 1][0]))); return M[M.length - 1][1]; };

// fullbuild.ai opens the film (brand.js). The evening begins behind it at LEAD, with the amber lamp still in the water; LEAVE: the swarm is let go.
export const LEAD = 3.3, BORN = 0.1, LEAVE = 17.5;
// the flower stands a little longer than on the site: the opening runs slower while it is open
export const linger = (t) => 1 - 0.5 * io((t - 6.5) / 0.3) * (1 - io((t - 7.6) / 0.4)) - 0.55 * io((t - 10.2) / 0.25) * (1 - io((t - 10.85) / 0.3)) + 2.4 * io((t - 15.1) / 0.3) * (1 - io((t - 16.3) / 0.3)); // and so does the moon. While the name stands the show's idle time runs ahead, unseen: 2.9 s, so that later the first goose's wing comes down when the paint reaches it
// Where in "Awaking | Rising" the trailer begins, in seconds. From here the whale breaks the surface as the strings leap,
// the splash falls on their height, and the lamps go out as they fall away.
export const MUSIC = 38.1 - (226 + 451) / 60; // 226 and 451 frames: the slow landing and the slow flight through the lights
// How fast the evening runs, against the site's own cruise: quicker between the pictures, slower in them.
export const pace = curve([[0, 1], [8, 1.2], [20, 1.75], [22, 1.7], [30, 0.5], [41, 0.46], [46.5, 0.48], [49, 0.45], [50, 0.24], [51.2, 0.24], [53, 0.6], [59, 0.95], [70, 1.5], [84, 1.35], [91, 1.3], [97, 0.82], [111, 0.92], [115.5, 0.56], [121, 0.62], [129, 1.7], [150, 1.75], [157, 1.05], [165, 1.05], [168.6, 0.34], [170.6, 0.34], [171.4, 0.85], [174, 0.85], [175, 0.36], [177.6, 0.36], [179.5, 0.85], [184, 1.15], [196, 1.6], [204, 1.35], [211, 1.05], [224, 1.05], [229, 0.62], [234, 0.62], [239, 1.15], [244, 1.0], [245.5, 0.5], [248, 0.5], [249.3, 0.3], [251.8, 0.3], [254, 0.6], [259, 0.75], [262.5, 0.9], [267, 1.5], [278, 1.4], [287, 1.05], [292.5, 0.95], [294.4, 0.5], [296, 0.5], [298.5, 0.8], [301, 0.8], [304.5, 1.1], [316, 1.2], [321, 1.0], [327, 1.0], [334, 0.72], [350, 0.75], [359, 1.8], [367, 1.5], [380, 1.2]]);
// What is drawn, and how far, by film second. Between these passages the picture is the site's own and nothing else.
// The one drone up close: on its pad, among the others, and at the end.
export const machine = curve([[43, 0], [45.5, 1], [57, 1], [61, 0], [131, 0], [134, 1], [147, 1], [151, 0], [293.5, 0], [295, 1], [303.5, 1], [305.5, 0], [378, 0], [382, 1]]);
const GEESE = curve([[167.5, 0], [171, 1], [181, 1], [186, 0]]);
const WHALE = curve([[211.5, 0], [214.5, 1], [251, 1], [251.5, 0]]); // it breaks into the splash by itself
const SPLASH = curve([[243.4, 0], [243.5, 1], [263, 1], [263.1, 0]]); // rises, stands and falls by itself
const CLOCK = curve([[279, 0], [282, 1], [321, 1], [321.1, 0]]); // it goes dark seed by seed at the blackout, by itself
// The shore comes alive where the show touches it, and is the plain picture again in between. The light curtains keep a raw city; only its trains and windows move.
const CITY = curve([[43.5, 0], [48, 1], [58, 1], [64, 0], [152, 0], [161, 1], [186, 1], [192, 0], [282, 0], [289, 1], [313, 1], [318.6, 0]]);
// The floor round the one drone: painted by its lamp, whirled up by its rotors, and there again at the end.
const FLOOR = curve([[42.5, 0], [45.5, 1], [53, 1], [57, 0], [374, 0], [379, 1]]), WASH = curve([[46.3, 0], [49.5, 1], [51.5, 1], [55, 0.2]]);
const LIFE = curve([[43, 0], [47, 1], [130, 1], [140, 0], [168, 0], [173, 1], [190, 1], [196, 0], [245, 0], [246, 1], [266, 1], [270, 0], [292, 0], [296, 1], [312, 1], [318, 0]]);
// The harbour: painted reflections, a few swells, two small boats, and the ring the splash sends out. [film second, reflect, swell, life]
const col = (i) => curve(HARBOUR.map((r) => [r[0], r[i]])), HARBOUR = [[82, 0, 0, 0], [86, 0.2, 0.5, 0], [92, 0.2, 0.5, 0], [95.5, 0, 0, 0], [185, 0, 0, 0], [190, 0, 0, 1], [207, 0, 0, 1], [214, 0.5, 1, 1], [243, 0.5, 1, 1], [247, 0, 0.6, 1], [262, 0, 0.6, 1], [268, 0, 0, 1], [279, 0, 0, 1], [286, 0, 0.7, 1], [300, 0, 0.7, 1], [306, 0, 0, 1], [322, 0, 0, 1], [324.5, 0, 0, 0]];
const REFLECT = col(1), SWELL = col(2), BOATS = col(3);
// The show's light on the shore: hatched rims and planes in the colour of the lamps above it.
const GLOW = curve([[84, 0], [88, 1], [112, 1], [118, 0.8], [126, 0.8], [130, 0], [214, 0], [218, 0.8], [245, 0.8], [246.2, 1], [248, 0.7], [258, 0]]);
// The blackout: the city's windows go out toward the amber lamp, and wake again when everyone comes home.
const DARK = (f) => (f < 326 ? clamp((f - 319.3) / 3.9) : 1 - clamp((f - 332.5) / 15.5));
export function look(f, t, seed, now) {
  const draws = [], add = (name, k, o) => { if (k > 0.001) draws.push([name, { k, seed, ...o }]); };
  if (t > LEAD && t < T1 + 1.2) add('opening', 1, { wipe: clamp((t - T0) / (T1 - T0 + 0.25)), wipeX: where(t)[0] });
  if (t > 19 && (f < 131 || f > 325)) add('shore', f < 131 ? io((131 - f) / 5) : io((f - 325) / 4), {});
  { const ring = now && f > 245 && f < 268 ? { x: -32, z: -292, r: (f - 245.4) * 80, w: 420 } : null, k = ring ? 1 : CITY(f), life = LIFE(f); const dark = DARK(f), glow = t < 20 ? 0 : GLOW(f); if (k > 0.001 || life > 0.001 || glow > 0.001 || dark > 0.001) draws.push(['city', { k: dark ? 0 : k, life: dark ? 0 : life, glow, dark, seed, ...(ring ? { front: ring } : {}) }]); }
  const early = io((t - 5.7) / 0.8) * (1 - io((t - T1 - 0.6) / 1.5)), sea = { seed, reflect: early ? 0.8 * early : t < 20 ? 0 : REFLECT(f), swell: early ? 0.5 * early : t < 20 ? 0 : SWELL(f), life: early || (t < 20 ? 0 : BOATS(f)), ...(now && f > 246 && f < 262.5 && now.ring > 0 ? { front: { x: -32, z: -292, r: now.ring, w: 200 } } : {}) }, wake = t > 20 && f > 196 && f < 214 ? 1 : 0, wet = sea.reflect + sea.swell + sea.life + wake > 0.002;
  if (wet) draws.push(['water', { k: 1, ...sea, wake, part: 'water' }]);
  add('floor', FLOOR(f), f < 100 ? { turn: Math.max(0, t - timeOf(46)), wash: WASH(f), burst: clamp((f - 49.6) / 3.2) } : { turn: 0, rim: 1 }); // rim: in the wide view at the end only the light is painted, not the dark round it
  if (f > 156 && f < 186) draws.push(['geese', { k: f < 181 ? 1 : GEESE(f), seed, paint: painted(f) }]); add('whale', WHALE(f));
  add('splash', SPLASH(f));
  if (sea.life > 0.002) draws.push(['water', { k: 1, ...sea, part: 'boats' }]);
  add('clock', CLOCK(f));
  if (t < 6.1) add('brand', 1, { s: t }); if (t > TOTAL - 6.9) add('brand', 1, { s: t - TOTAL + 6.9, mode: 'close' });
  return { real: 1, dabs: 0, fill: 0, seed, machine: machine(f), machineLine: f > 350 ? 2.4 : 2.1, plate: draws.length ? 1 : 0, draws };
}
// Two words to the lamps themselves. While the name stands, the machines that are no part of it burn lower. And the last
// beat of the film: a ring of light runs out from the one drone over the sleeping field, as on the site, but on our cue.
export function lamps(t, S) {
  const I = S.inst, n = S.n, o = S.hero * 16, low = 1 - 0.72 * io((t - 14.2) / 0.8) * (1 - io((t - T0) / 0.4));
  if (low < 0.999) for (let i = 0; i < n; i++) if (S.loose[i] && i !== S.hero) I[i * 16 + 3] *= low;
  if (S.now.clock > FILM.end - 4.5) { const r = (t - TOTAL + 3.3) * 24, end = 1 - io((t - TOTAL + 0.5) / 0.5); for (let i = 0, k = 0; i < n; i++, k += 16) { if (i === S.hero) continue; const d = Math.hypot(I[k] - I[o], I[k + 2] - I[o + 2]) - r; I[k + 3] = r <= 0 || d > 2 ? 0 : 0.8 * end * (d > 0 ? 1 - d / 2 : Math.exp(d / 9)); } }
}
export const drawn = (f) => machine(f) > 0.5 || GEESE(f) > 0.5 || WHALE(f) > 0.5 || SPLASH(f) > 0.5 || CLOCK(f) > 0.5;

// Which film second it is at t, as planned; the flight itself follows it closely.
const PLAN = [0]; { let f = 0, v = 0, i = 0; while (f < FILM.end - 0.6 && i < 60 * 200) { const t = i / 60; if (t > LEAVE) v += (1 - v) * (1 / 60) / 0.7; f += v * tempoAt(f) * pace(f) / 60; PLAN.push(f); i++; } }
export const TOTAL = PLAN.length / 60 + 7.7; // and some seconds with the last lamp
export const filmAt = (t) => { const x = Math.min(FLOWN.length - 1.001, Math.max(0, t * 6)), i = Math.floor(x); return mix(FLOWN[i], FLOWN[i + 1], x - i); }; // as it was really flown
const shownAt = (f) => FLOWN.findIndex((x, i) => i > LEAVE * 6 && x >= f) / 6;
export const timeOf = (f) => PLAN.findIndex((x) => x >= f) / 60;
export const SHOTS = [['fullbuild.ai', 0], ['Flower', -6], ['Vesperine', -13.9], ['Flying home', 9], ['One drone', FILM.one], ['Takeoff', FILM.lift + 2], ['Burning sheet', 73], ['Northern lights', 86], ['The dome', 102], ['Among them', 128], ['Geese', 168], ['The dive', 184], ['Underneath', 204], ['The whale', 211], ['Splash', 243], ['Seedhead', 270], ['The gust', 288], ['One still lit', 319], ['Landing', 333], ['Dark', 367]].map(([name, f]) => ({ name, id: name, t: f < 0 ? -f : f ? shownAt(f) : 0 }));
SHOTS.forEach((s, i) => { s.len = (SHOTS[i + 1]?.t ?? TOTAL) - s.t; });

// The birds. The amber drone we have flown beside takes its seat: it is the eye of the first goose. We stay with it. The eye
// lights at PAINT, the drawing runs from there over the bird, the wing throws it open and it leaps through the flock, while
// the camera swings from the eye out to all of them and meets the site's own way again.
export const PAINT = 169;
const watch = (f) => { let a = 0, b = PLAN.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (PLAN[m] > f) b = m; else a = m; } return (a + (f - PLAN[a]) / Math.max(1e-6, PLAN[b] - PLAN[a])) / 60; };
export const painted = (f) => watch(f) - watch(PAINT); // seconds of watching since then
// one unbroken move through its marks [seconds since PAINT, value]: slopes as in the site's own camera, no stop at a mark and no overshoot
const glide = (K) => { const n = K.length, m = K.map((k, i) => { if (!i || i === n - 1) return 0; const [a, b] = [K[i - 1], K[i + 1]], h0 = k[0] - a[0], h1 = b[0] - k[0], s0 = (k[1] - a[1]) / h0, s1 = (b[1] - k[1]) / h1; return s0 * s1 <= 0 ? 0 : (3 * (h0 + h1)) / ((2 * h1 + h0) / s0 + (h1 + 2 * h0) / s1); }); return (x) => { if (x <= K[0][0]) return K[0][1]; if (x >= K[n - 1][0]) return K[n - 1][1]; let i = 0; while (x > K[i + 1][0]) i++; const h = K[i + 1][0] - K[i][0], u = (x - K[i][0]) / h, u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * K[i][1] + (u3 - 2 * u2 + u) * h * m[i] + (3 * u2 - 2 * u3) * K[i + 1][1] + (u3 - u2) * h * m[i + 1]; }; };
const L10 = Math.log, FAR = glide([[-3.2, L10(2.2)], [-2.2, L10(12)], [-1, L10(17)], [0.35, L10(13)], [1.2, L10(25)], [2.2, L10(52)], [3.9, L10(118)], [5.6, L10(105)]]), AROUND = glide([[-3.2, 0.1], [-1.5, -0.3], [0.3, -0.55], [1.2, -0.32], [2.4, 0.22], [3.8, 0.55], [5.6, 0.1]]), UNDER = glide([[-3.2, 0], [-1, 0.05], [0.4, 0.02], [2.2, -0.18], [4.2, -0.3]]), BODY = glide([[-3.2, 0], [-1.6, 2], [0.35, -3], [1, 2], [2.1, 18], [4, 24]]), LENS = glide([[-3.2, 38], [-1, 36], [0.4, 34], [2.1, 48], [4, 50]]);
// What the camera holds on to is not the drone itself, which trembles in the wind, but its smoothed way: place and speed,
// corrected a little every tick. Tight while the drone brakes, loose once it sits in the bird.
let anchor = null;
export function follow(S) {
  if (!S || S.now.clock < 130 || S.now.clock > 190) { anchor = null; return; } const o = S.hero * 16, h = [S.inst[o], S.inst[o + 1], S.inst[o + 2]];
  if (!anchor) { anchor = { p: h, v: [0, 1, 2].map((i) => S.inst[o + 12 + i] / 60) }; return; }
  const a = mix(0.92, 0.09, io((S.now.clock - 156) / 9)), b = (a * a) / (2 - a); for (let i = 0; i < 3; i++) { const to = anchor.p[i] + anchor.v[i], e = h[i] - to; anchor.p[i] = to + a * e; anchor.v[i] += b * e; }
}
export const held = () => anchor && [...anchor.p];
// From beside the drone in flight to the bird's cheek: one glide, held to the drone. The site's near pass lets go in the middle of it, and
// joined to our own seat that gave three starts and stops. [value, change a second] where it takes over and where it hands on; degrees, seconds since PAINT
const HOLD = [-4.298, 0.302], ONE = { yaw: [-23.18, -5.3, 44.77, 0], pitch: [0.95, -2.1, -0.69, 2], seat: [28.75, -3.6, -31.51, 0], high: [-3.08, 2.2, 1.34, -2], lens: [39.25, -3.5, 34.02, 0] };
const BACK = glide([[-4.9, 1.9], [-4.5, 1.17], [-4.1, 0.9], [-3.7, 0.93], [-2.9, 1.4], [-1.9, 2.08], [-0.8, 2.47], [0.302, 2.566], [1.2, 2.6]]); // back in time: the amber lamp climbs two metres to the eye, and has to stay in the picture
function onward(q, h, out) {
  const w = io((q + 4.5) / 0.45) * (1 - io((q - 0.12) / 0.5)); if (w <= 0) return out; const [a, b] = HOLD, T = b - a, D = 180 / Math.PI;
  const at = ([v0, m0, v1, m1]) => { if (q <= a) return v0 + m0 * (q - a); if (q >= b) return v1 + m1 * (q - b); const u = (q - a) / T, u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * v0 + (u3 - 2 * u2 + u) * T * m0 + (3 * u2 - 2 * u3) * v1 + (u3 - u2) * T * m1; };
  const [eye, look, fov, roll, near] = out, o = eye.map((v, i) => v - h[i]), l = Math.hypot(...o), d = look.map((v, i) => v - eye[i]), n = Math.hypot(...d), to = (x, k) => mix(x, at(ONE[k]), w);
  const seat = to(Math.atan2(o[0], o[2]) * D, 'seat') / D, high = to(Math.asin(o[1] / l) * D, 'high') / D, far = Math.exp(mix(Math.log(l), BACK(q), w)), yaw = to(Math.atan2(d[0], -d[2]) * D, 'yaw') / D, pitch = to(Math.asin(d[1] / n) * D, 'pitch') / D;
  const e = [h[0] + Math.sin(seat) * Math.cos(high) * far, h[1] + Math.sin(high) * far, h[2] + Math.cos(seat) * Math.cos(high) * far];
  return [e, [e[0] + Math.sin(yaw) * Math.cos(pitch) * 50, e[1] + Math.sin(pitch) * 50, e[2] - Math.cos(yaw) * Math.cos(pitch) * 50], to(fov, 'lens'), roll, near];
}
export function flock(f, S) {
  const w = io((f - 146) / 13) * (1 - io((f - 176) / 5.5)); if (w <= 0) return null; const c = S.cam, o = S.hero * 16, h = anchor ? [...anchor.p] : [S.inst[o], S.inst[o + 1], S.inst[o + 2]];
  const q = painted(f), a = AROUND(q), e = UNDER(q), far = Math.exp(FAR(q)), back = BODY(q), dir = [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)], eye = h.map((v, i) => v + dir[i] * far), look = [h[0] - 0.75 * back, h[1] - 0.05 * back, h[2] - 0.66 * back];
  // blended round the drone, by direction and by ratio of distance, never through it
  const v0 = c.eye.map((v, i) => v - h[i]), v1 = eye.map((v, i) => v - h[i]), l0 = Math.hypot(...v0), l1 = Math.hypot(...v1), u = v0.map((v, i) => mix(v / l0, v1[i] / l1, w)), l = Math.hypot(...u), r = Math.exp(mix(Math.log(l0), Math.log(l1), w)), at = u.map((v, i) => h[i] + (v / l) * r);
  const d0 = c.look.map((v, i) => v - c.eye[i]), d1 = look.map((v, i) => v - at[i]), n0 = Math.hypot(...d0), n1 = Math.hypot(...d1), d = d0.map((v, i) => mix(v / n0, d1[i] / n1, w));
  return onward(q, h, [at, at.map((v, i) => v + d[i] * 50), mix(c.fov, LENS(q), w), 0.05 * Math.sin(Math.PI * io((f - 169.8) / 8)), 1 - w]);
}

// Up through the light: we follow the amber drone through the sheet, look over it from above with the city behind, and come
// down past its front edge to where the site's own camera waits for the white shape. The lights are the site's, untouched.
const way = (K) => [1, 2, 3].map((i) => glide(K.map((k) => [k[0], k[i]])));
const RISE = way([[94, 1, 3, 119], [97, 3, 18, 102], [100, 6, 45, 82], [103.5, -8, 64, 88], [108, -40, 78, 98], [112, -30, 76, 130], [116, -9, 50, 164], [121.5, 0, 9, 182]]), RISE_TO = way([[94, 0, 26, 40], [97, 3, 37, 42], [100, 1, 43, 26], [103.5, 0, 41, 20], [108, 4, 36, 24], [112, 2, 32, 16], [116, 0, 34, 18], [121.5, 0, 38, 30]]);
export function rise(f, S) {
  const w = io((f - 94) / 4.5) * (1 - io((f - 114.5) / 7)); if (w <= 0) return null; const c = S.cam, eye = RISE.map((g, i) => mix(c.eye[i], g(f), w)), to = RISE_TO.map((g) => g(f));
  const d0 = c.look.map((v, i) => v - c.eye[i]), d1 = to.map((v, i) => v - RISE[i](f)), n0 = Math.hypot(...d0), n1 = Math.hypot(...d1);
  return [eye, eye.map((v, i) => v + mix(d0[i] / n0, d1[i] / n1, w) * 50), mix(c.fov, 62, w), 0, 1 - w];
}

// The whale hangs in slow motion; the camera does not. It swings round the whale the whole time, the city sliding behind,
// comes a little nearer, and is back on the site's own way when the whale strikes the water.
const SWING = glide([[214, 0], [223, -9], [237.5, 13], [245.8, 0]]), NEARER = glide([[216, 1], [231, 0.89], [245.8, 1]]), WHALE_AT = [8, -298];
export function swing(f, S) {
  if (f <= 214 || f >= 245.8) return null; const c = S.cam, a = (SWING(f) * Math.PI) / 180, m = NEARER(f), C = Math.cos(a), s = Math.sin(a);
  const turn = ([x, y, z], n) => { const u = (x - WHALE_AT[0]) * n, v = (z - WHALE_AT[1]) * n; return [WHALE_AT[0] + u * C - v * s, y, WHALE_AT[1] + u * s + v * C]; }, eye = turn(c.eye, m), d = turn([WHALE_AT[0] + c.look[0] - c.eye[0], c.look[1] - c.eye[1], WHALE_AT[1] + c.look[2] - c.eye[2]], 1);
  return [eye, [eye[0] + d[0] - WHALE_AT[0], eye[1] + d[1], eye[2] + d[2] - WHALE_AT[1]], c.fov, 0, 1];
}

// The dandelion stands once more before the lamps go out: the camera looks up to it, so that it has sky over it, and sinks again with the one lamp.
export function lookUp(f, S) {
  const w = io((f - 307.5) / 7) * (1 - io((f - 319.5) / 10)); if (w <= 0) return null; const c = S.cam, d = c.look.map((v, i) => v - c.eye[i]), l = Math.hypot(...d), flat = Math.hypot(d[0], d[2]), a = Math.asin(d[1] / l) + (w * 5 * Math.PI) / 180;
  return [c.eye, [c.eye[0] + (d[0] / flat) * Math.cos(a) * l, c.eye[1] + Math.sin(a) * l, c.eye[2] + (d[2] / flat) * Math.cos(a) * l], c.fov + 3 * w, 0, 1];
}

// The last seconds: the site's camera has landed beside the drone; from there one slow push, close to it.
export function closing(t, S) {
  const k = io((t - (TOTAL - 9)) / 7.5); if (k <= 0) return [null]; const o = S.hero * 16, h = [S.inst[o], S.inst[o + 1], S.inst[o + 2]], c = S.cam, to = [h[0] + 0.30, h[1] + 0.13, h[2] + 0.74], at = [h[0] - 0.162, h[1] + 0.10, h[2] - 0.4], l = c.look.map((v, i) => c.eye[i] + (v - c.eye[i]) * 0.24);
  return [c.eye.map((v, i) => mix(v, to[i], k)), l.map((v, i) => mix(v, at[i], k)), mix(c.fov, 40, k)];
}

// The visitor: one stroke of the pointer through the name, as on the site; it breaks up and the drones fly on from there.
const T0 = 16.6, T1 = 17.15;
const where = (s) => { const k = io((s - T0 + 0.3) / (T1 - T0 + 0.6)); return [mix(-0.05, 1.06, k), mix(0.37, 0.05, k) + Math.sin(k * Math.PI) * 0.115]; };
export function hand(s) { if (s < T0 || s > T1) return null; const a = where(s - 1 / 60), b = where(s); return { x: b[0], y: b[1], vx: (b[0] - a[0]) * 60 * 1.78, vy: (b[1] - a[1]) * 60 }; }
// The address, set once on a sheet of its own at the size of the picture, so that nothing has to be set while the film plays.
const CARD = [560, 624, 2720, 300]; let sheet = null;
function address(z) { if (sheet?.z === z) return sheet.at; const at = Object.assign(document.createElement('canvas'), { width: Math.round(CARD[2] * z), height: Math.round(CARD[3] * z) }), c = at.getContext('2d'); c.scale(z, z); c.translate(-CARD[0], -CARD[1]); c.fillStyle = '#ffdcae'; c.textAlign = 'center'; c.font = '560 108px "Mona Sans"'; c.fillText('fullbuild.ai/prototype/vesperine', 1920, 812); sheet = { z, at }; return at; }
export function overlay(c, t) {
  if (t > T0 - 0.3 && t < T1 + 0.3) { const [x, y] = where(t); c.save();  
    const way = []; for (let i = 0; i <= 14; i++) { const [u, v] = where(t - i * 0.016); way.push([u * 3840 + 10, v * 2160 + 14]); } const run = Math.hypot(way[0][0] - way[14][0], way[0][1] - way[14][1]); // the brush it leaves behind, as long as it is fast
    if (run > 40) {
      // one pull of a brush: full behind the pointer, splitting into three hairs where it runs dry
      const strand = (from, to, wide, off) => { const pts = way.slice(from, to + 1), n = pts.length - 1, edge = (q) => pts.map(([X, Y], i) => { const [A, B] = pts[Math.min(n, i + 1)], [C, D] = pts[Math.max(0, i - 1)], L = Math.hypot(A - C, B - D) || 1, u = i / n, w = wide * 0.5 * Math.sin(Math.PI * Math.min(1, 0.32 + 0.68 * u)) * q + off * (i + from) / 14; return [X - ((B - D) / L) * w, Y + ((A - C) / L) * w]; }); c.beginPath(); [...edge(1), ...edge(-1).reverse()].forEach(([X, Y]) => c.lineTo(X, Y)); c.closePath(); c.fill(); };
      for (const [col, more] of [['#0b1230', 12], ['#fff1d6', 0]]) { c.fillStyle = col; strand(0, 10, 30 + more, 0); strand(3, 14, 9 + more, 17); strand(4, 13, 6 + more, -19); }
    }
    c.translate(x * 3840, y * 2160); c.scale(6, 6); c.beginPath(); for (const [a, b] of [[0, 0], [0, 17], [4, 13.4], [6.6, 19.4], [9.3, 18.2], [6.8, 12.4], [12, 12.4]]) c.lineTo(a, b); c.closePath(); c.fillStyle = '#fff1d6'; c.strokeStyle = '#0b1230'; c.lineWidth = 1.5; c.lineJoin = 'round'; c.fill(); c.stroke(); c.restore(); }
  const e = t - (TOTAL - 4.1); if (e > 0) { c.save(); c.globalAlpha = io(e / 0.6); c.drawImage(address(c.canvas.width / 3840), ...CARD); c.restore(); }
}

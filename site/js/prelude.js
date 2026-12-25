// Before the opening: four strings of lamps, strung over the harbour from beside the visitor to the far shore, tuned like a violin's from low to high.
// The pointer plucks them. Once the visitor has chosen, with sound or without, they ring out and go dark, and the amber bead on the lowest one
// comes down to where the opening begins. The engine calls pose() instead of the opening for as long as this stands.
import { STRIDE } from './layout.js';

const N = 96, STEP = 1 / 480, TONE = [0.82, 1.08, 1.42, 1.86], SPAN = 0.17; // nodes to a string, seconds to a step, swings a second, and how far it can be pulled, in half heights of the picture
const NEAR = [0.09, 0.36, 0.63, 0.9], FAR = [-0.03, 0.02, 0.07, 0.12]; // height in the picture at the left and the right edge, -1 to 1
const TINT = [[1, 0.42, 0.13], [1, 0.34, 0.24], [0.86, 0.36, 0.62], [0.55, 0.5, 1]];
const clamp = (x) => (x < 0 ? 0 : x > 1 ? 1 : x), smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); }, hash = (i) => { const s = Math.sin(i * 12.9898 + 4.1) * 43758.5453; return s - Math.floor(s); };

export function createPrelude({ n, seat, pointer }) { // seat: where the amber lamp waits when the opening begins
  const each = Math.min(n >> 2, n < 3000 ? 210 : 330), S = TONE.map((f, k) => ({ f, k, u: new Float32Array(N + 1), v: new Float32Array(N + 1), a: [0, 0, 0], b: [0, 0, 0], up: 0, held: -1, side: 0, warm: 0 }));
  let V = null, t = 0, owed = 0, next = 1.6, turn = 0, px = 0, py = 0, had = false, left = -1, loud = false, wait = false, done = null, gone = null; const bow = [], ray = [0, 0, 0], bead = [0, 0, 0];

  // the direction in the world of a place in the picture, one metre deep
  function look(x, y) {
    const a = [V[0] - x * V[3], V[4] - x * V[7], V[8] - x * V[11]], b = [V[1] - y * V[3], V[5] - y * V[7], V[9] - y * V[11]]; ray[0] = a[1] * b[2] - a[2] * b[1]; ray[1] = a[2] * b[0] - a[0] * b[2]; ray[2] = a[0] * b[1] - a[1] * b[0];
    const l = V[3] * ray[0] + V[7] * ray[1] + V[11] * ray[2]; for (let c = 0; c < 3; c++) ray[c] /= l; return ray;
  }
  function string(eye) { // from the picture's left edge to its right one, whatever its shape
    for (const s of S) { const near = 42 + 5 * s.k, far = 250; for (const [o, x, y, d] of [[s.a, -1.12, NEAR[s.k], near], [s.b, 1.12, FAR[s.k], far]]) { look(x, y); for (let c = 0; c < 3; c++) o[c] = eye[c] + ray[c] * d; } s.near = near; s.far = far; }
    s0 = 1 / Math.hypot(V[1], V[5], V[9]);
  }
  let s0 = 0.23; // half the picture's height, one metre deep
  // q: along the picture, 0 to 1. The place along the string itself, and how deep that is
  const along = (s, q) => (q * s.near) / (q * s.near + (1 - q) * s.far), deep = (s, x) => s.near + (s.far - s.near) * x, rest = (s, x) => { const q = clamp((x + 1.12) / 2.24); return NEAR[s.k] + (FAR[s.k] - NEAR[s.k]) * q; };

  // u is kept in half heights of the picture, so a pull looks alike near and far
  const kick = (s, at, k, wide = 7) => { for (let i = 1; i < N; i++) s.v[i] += k * Math.exp(-(((i - at) / wide) ** 2)); s.warm = Math.min(1, s.warm + Math.abs(k) * 0.35); };
  function hand(dt) { // the pointer, in the picture's own measure
    if (left >= 0 || !pointer.on) { had = false; for (const s of S) s.held = -1; return; } const x = pointer.x * 2 - 1, y = 1 - pointer.y * 2;
    if (had && dt > 0) for (const s of S) {
      const at = Math.max(4, Math.min(N - 4, Math.round(((x + 1.12) / 2.24) * N))), line = rest(s, x), was = py - rest(s, px), is = y - line;
      if (s.held < 0 && was * is < 0) { if (Math.abs(is) > SPAN * 0.6) kick(s, at, Math.max(-3.6, Math.min(3.6, (is - was) / dt * 0.32))); else { s.held = at; s.side = Math.sign(is); } next = t + 6; }
      if (s.held >= 0) { if (Math.abs(is) > SPAN * (1 - 0.12 * s.k) || is * s.side < 0) s.held = -1; else { s.held = at; s.up = is; s.warm = Math.min(1, s.warm + dt * 1.5); } }
    }
    px = x; py = y; had = true;
  }
  function swing(s) {
    const c = 2 * s.f * N * STEP, cc = c * c, u = s.u, v = s.v, drag = Math.exp(-STEP * (0.75 + 0.16 * s.k)), stiff = 0.018;
    for (let i = 1; i < N; i++) v[i] = (v[i] + ((u[i - 1] - 2 * u[i] + u[i + 1]) * cc) / STEP) * drag; let p = v[0]; for (let i = 1; i < N; i++) { const q = v[i]; v[i] += (p - 2 * q + v[i + 1]) * stiff; p = q; }
    for (let i = 1; i < N; i++) u[i] += v[i] * STEP; if (s.held >= 0) { const i = s.held; u[i] += (s.up - u[i]) * 0.2; v[i] = 0; }
  }

  return {
    // The visitor has chosen. ready: a promise the dark may wait for (the music), for a while at most. Returns a promise for the first moment of the opening
    leave(sound, ready) { if (left < 0) { left = t; loud = sound; wait = !!ready; ready?.finally(() => { wait = false; }); if (sound) S.forEach((s, k) => { bow.push([t + 0.07 * k, s]); }); } return (gone ||= new Promise((ok) => { done = ok; })); },
    tremble() { if (left < 0) for (const s of S) kick(s, N * (0.25 + 0.5 * hash(turn++)), 0.22, 4); }, // the button under the pointer
    get strings() { return S; },
    pose(dt, inst, f, hero) { // true: over, the opening may begin
      V = f.viewProj; string(f.eye); t += dt; hand(dt);
      if (t > next && left < 0) { const s = S[[0, 2, 1, 3][turn++ & 3]]; kick(s, N * (0.2 + 0.5 * hash(turn)), 0.9 * (turn & 1 ? 1 : -1)); next = t + 3.2 + 2 * hash(turn + 9); }
      while (bow.length && t >= bow[0][0]) { const s = bow.shift()[1]; kick(s, N * 0.16, 4.2, 6); s.warm = 1; }
      owed = Math.min(0.05, owed + dt); while (owed >= STEP) { owed -= STEP; for (const s of S) swing(s); }
      const out = left < 0 ? 0 : t - left, fade = loud ? 1.55 : 0.9, r = f.eye;
      for (let i = 0, o = 0; i < n; i++, o += STRIDE) {
        const s = S[i & 3], j = i >> 2; if (j >= each || i === hero) { inst[o + 3] = 0; if (i !== hero) { inst[o] = s.b[0]; inst[o + 1] = s.b[1]; inst[o + 2] = s.b[2]; } continue; }
        const q = (j + 0.5) / each, x = along(s, q), g = q * N, k = Math.min(N - 1, g | 0), m = g - k, u = s.u[k] + (s.u[k + 1] - s.u[k]) * m, v = s.v[k] + (s.v[k + 1] - s.v[k]) * m, d = deep(s, x) * s0, hum = Math.min(1, Math.abs(v) * 0.75 + Math.abs(u) * 2.2);
        inst[o] = s.a[0] + (s.b[0] - s.a[0]) * x; inst[o + 1] = Math.max(0.3, s.a[1] + (s.b[1] - s.a[1]) * x + u * d); inst[o + 2] = s.a[2] + (s.b[2] - s.a[2]) * x; inst[o + 4] = inst[o + 5] = 0;
        const come = smooth((t - 0.15 - 0.22 * s.k - q * 1.1) / 0.5), go = left < 0 ? 1 : 1 - smooth((out - (loud ? 0.25 : 0) - (1 - q) * fade * 0.55 - 0.08 * hash(i)) / 0.32); // they come on from near to far and go out from far to near
        inst[o + 3] = come * go * (0.17 + 0.95 * hum + 0.16 * s.warm) * (0.8 + 0.4 * hash(i)); const c = TINT[s.k], p = hum * 0.42; inst[o + 8] = c[0] + (1 - c[0]) * p; inst[o + 9] = c[1] + (0.86 - c[1]) * p; inst[o + 10] = c[2] + (0.66 - c[2]) * p;
        inst[o + 12] = 0; inst[o + 13] = v * d; inst[o + 14] = 0;
      }
      for (const s of S) s.warm *= Math.exp(-dt * 0.8);
      { const s = S[0], q = 0.2, x = along(s, q), u = s.u[Math.round(q * N)], o = hero * STRIDE, k = left < 0 ? 0 : smooth((out - 0.2) / (fade + 0.25)); bead[0] = s.a[0] + (s.b[0] - s.a[0]) * x; bead[1] = s.a[1] + (s.b[1] - s.a[1]) * x + u * deep(s, x) * s0; bead[2] = s.a[2] + (s.b[2] - s.a[2]) * x;
        for (let c = 0; c < 3; c++) { const e = r[c], a = bead[c] - e, b = seat[c] - e; inst[o + c] = e + a + (b - a) * k; } inst[o + 3] = smooth((t - 0.1) / 0.8) * (1.5 - 0.9 * k) * (1 - smooth((out - fade - 0.2) / 0.25)); inst[o + 8] = 1; inst[o + 9] = 0.5; inst[o + 10] = 0.12; inst[o + 12] = inst[o + 13] = inst[o + 14] = 0; }
      if (left >= 0 && out > fade + 0.5 && (!wait || out > 5)) { done?.(); return true; } return false;
    },
  };
}

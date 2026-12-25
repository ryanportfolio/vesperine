// Everything the machines fly through, and the machines themselves up close: night (sky, city, water), the launch field, the airframe.
import { create as createNight, sees } from './parts/night.js';
import { create as createGround, NO_PAD } from './parts/ground.js';
import { create as createDrone, put } from './parts/drone.js';
import { forget } from './parts/kit.js';
import { STRIDE } from './layout.js';
import { hour } from './parts/air.js';
import { FILL } from './parts/kit.js';
import { TOP, PARK, FILM, smooth } from './show.js';

// The whale swims underneath before it rises. Everything about it follows from the film second alone, so it runs backward as well. Film seconds are counted from FILM.whale.
// Its course is part of a circle to the left: past the point AT, heading AIM to the right of straight ahead, radius R. It comes from behind the visitor and leaves toward the place where it will rise.
const SWIM = { at: [-44, -112], aim: 0.66, R: 360, from: -1.8, to: 5.2, start: -20, way: 350, rise: [52, -296, 60] };
SWIM.C = [SWIM.at[0] - SWIM.R * Math.cos(SWIM.aim), SWIM.at[1] - SWIM.R * Math.sin(SWIM.aim)];
const vec = (a, x, y, z, w) => { a[0] = x; a[1] = y; a[2] = z; a[3] = w; };
export function swim(film, D, later = 0) { // later: small swarms start higher and need a moment more to come down
  const W = SWIM, f = film - FILM.whale - later, x = (f - W.from) / (W.to - W.from); D.on = f > -11 && f < 9 ? 1 : 0; if (!D.on) return;
  const s = W.start + W.way * x, seen = smooth((f - W.from) / 0.6) * (1 - smooth((s - 270) / 60)), up = smooth((f - 1.4) / 3) * (1 - smooth((f - 5) / 4));
  D.whale[0] = seen * (later ? 0.8 : 1); D.whale[1] = 1.3 + 1.8 * smooth((s - 190) / 130); D.whale[2] = Math.sin(f * 1.9); vec(D.path, W.C[0], W.C[1], W.R, W.aim - s / W.R);
  vec(D.trail, smooth((s + 10) / 40) * (1 - smooth((f - 5.5) / 3.5)), Math.max(0, s - 225), s, 0.5 + 0.5 * Math.sin(f * 1.1)); vec(D.rise, W.rise[0], W.rise[1], W.rise[2], up); vec(D.glint, 20, -300, 95, smooth((f + 11) / 3) * (1 - smooth((f - 1) / 2)));
}

// all: wait for the field and the airframe too. Otherwise the night opens first and they join when their shaders are ready.
// after: a promise the field and the airframe wait for before they compile anything.
export async function createWorld(gl, { n, pads, mobile, all = false, after = null }) {
  forget(gl); const look = { font: '400 100px B612, Arial, sans-serif', word: 'VESPERINE' };
  let ground = null, drone = null, gone = false; const first = createNight(gl, { scale: mobile ? 0.42 : 0.5, quality: mobile ? 0.5 : 1 }), late = (async () => { if (!all) await after; if (gone) return; const [a, b] = await Promise.all([createGround(gl, { rows: pads.rows, cols: pads.cols, hero: [pads.xyz[pads.hero * 3], pads.xyz[pads.hero * 3 + 2]], small: mobile, ...look }), createDrone(gl, look)]); if (gone) { a.dispose(); b.dispose(); } else { ground = a; drone = b; } })(); late.catch(() => 0); const night = await first; if (all) await late;
  const { rows, cols } = pads, x0 = -(cols - 1), near = new Float32Array(8 * STRIDE), CAP = mobile ? 160 : 360, NEAR = mobile ? 2 : 4, mid = new Float32Array(CAP * STRIDE), order = new Float64Array(n);
  const HALF = { scale: 0.5 }, close = { pads: null, fill: FILL }, // the later the evening, the more of the sky's light a machine beside the lens keeps, or it would be a hole in the night
    FIELD = [-90, -2, 6, 90, 8, 175]; // the field and the air over it that its light reaches
  // a machine close enough to have a body gives way to words like a bare lamp does (LIGHT_VS in render.js)
  const behind = (x, y, z, V, asp) => { const T = W.words; if (!T) return 1; const w = V[3] * x + V[7] * y + V[11] * z + V[15]; if (w < 0.2) return 1; const px = (V[0] * x + V[4] * y + V[8] * z + V[12]) / w, py = (V[1] * x + V[5] * y + V[9] * z + V[13]) / w; let k = 1; for (let i = 0, o = 0; i < 8; i++, o += 4) { if (T.k[i] < 0.01) continue; const a = Math.max(0, Math.abs(px - T.box[o]) - T.box[o + 2]) * asp, b = Math.max(0, Math.abs(py - T.box[o + 1]) - T.box[o + 3]), d = Math.min(1, Math.max(0, (Math.sqrt(a * a + b * b) - 0.06) / 0.16)); k *= 1 - T.k[i] * (1 - d * d * (3 - 2 * d)); } return k; };
  const W = { words: null, body: all ? 1 : 0 /* the airframes fade in when their shaders have come */, night, late, get complete() { return !!drone; }, get ground() { return ground; }, get drone() { return drone; }, nn: 0, nm: 0, nk: 0, nearest: 1e9, onField: false, level: 0,
    // Sort machines by how much of them can be seen: full mesh for the nearest few (not for dark ones on their pads), plain mesh, or (render.js) a flat drawing and the light.
    // Nothing is allocated here: distance and index travel in one number, sorted in place.
    gather(f, inst, level = 0) {
      W.level = level; const ex = f.eye[0], ey = f.eye[1], ez = f.eye[2], focal = f.h * 0.5 * f.proj[5], far = Math.min(50, Math.max(16, focal * 0.028)), V = f.viewProj, few = level > 2 ? 1 : NEAR, cap = level > 1 ? CAP >> 1 : CAP; let nn = 0, nm = 0, c = 0; W.nn = W.nm = W.nk = 0; const thin = focal * 0.0093, side = Math.hypot(f.proj[0], 1); W.far = far; W.nearest = 1e9; if (!drone) { W.far = 1; return; } W.body = Math.min(1, W.body + 0.04);
      for (let i = 0, o = 0; i < n; i++, o += STRIDE) { const X = inst[o], Y = inst[o + 1], Z = inst[o + 2], x = X - ex, y = Y - ey, z = Z - ez, d2 = x * x + y * y + z * z; if (d2 > far * far) continue; const w = V[3] * X + V[7] * Y + V[11] * Z + V[15]; if (w < -0.5) continue; if (d2 <= 4 && Math.abs(V[0] * X + V[4] * Y + V[8] * Z + V[12]) > w + 0.36 * side && Math.abs(V[0] * X + V[4] * (2 * TOP - Y) + V[8] * Z + V[12]) > V[3] * X + V[7] * (2 * TOP - Y) + V[11] * Z + V[15] + 0.36 * side) continue; if (d2 > 4 && (Math.abs(V[0] * X + V[4] * Y + V[8] * Z + V[12]) > w * 1.15 + 0.5 || Math.abs(V[1] * X + V[5] * Y + V[9] * Z + V[13]) > w * 1.15 + 0.5)) continue; order[c++] = Math.floor(d2 * 256) * 8192 + i; }
      if (c > 1) order.subarray(0, c).sort();
      for (let k = 0; k < c && nm < cap; k++) {
        const o = (order[k] % 8192) * STRIDE, d = Math.sqrt(Math.floor(order[k] / 8192) / 256), a = nn < few && W.body === 1 && (d < 1.6 || inst[o + 3] > 0.03 || inst[o + 1] > 2) ? 1 - Math.min(1, Math.max(0, (d - 4.2) / 0.3)) : 0, b = W.body * (1 - Math.min(1, Math.max(0, (d - far * 0.72) / (far * 0.28)))), m = a >= 1 ? 0 : a > 0 ? a - 1 : b;
        const ux = inst[o + 4], uz = inst[o + 5], uy = Math.sqrt(Math.max(0, 1 - ux * ux - uz * uz)), s = Math.sqrt(2 * (1 + uy)), tx = uz / s, tz = -ux / s, tw = s / 2, h = inst[o + 6] / 2, sy = Math.sin(h), cy = Math.cos(h), g = inst[o + 3] * behind(inst[o], inst[o + 1], inst[o + 2], V, f.w / f.h);
        // tilt after yaw
        const qx = tx * cy - tz * sy, qy = tw * sy, qz = tz * cy + tx * sy, qw = tw * cy, id = inst[o + 15] + 1; if (!k) W.nearest = d;
        if (a) put(near, nn++, inst[o], inst[o + 1], inst[o + 2], qx, qy, qz, qw, inst[o + 8] * g, inst[o + 9] * g, inst[o + 10] * g, inst[o + 7], inst[o + 11], id, a);
        if (m) put(mid, nm++, inst[o], inst[o + 1], inst[o + 2], qx, qy, qz, qw, inst[o + 8] * g, inst[o + 9] * g, inst[o + 10] * g, inst[o + 7], inst[o + 11], id, m); if (m && d < thin) W.nk = nm; // nearest first: from here on the thin mesh is enough
      }
      W.nn = nn; W.nm = nm; drone.fresh();
    },
    // Lamps close above the field light it: whoever is over a pad right now, whichever machine it is.
    field(f, inst) {
      W.onField = !!ground && f.eye[2] > -60 && f.eye[1] < 90 && sees(f.viewProj, FIELD); night.far = W.onField && f.eye[2] > 40; if (!W.onField) return; const p = ground.pads, m = rows * cols;
      for (let i = 0; i < m; i++) { const o = i * 4; p[o] = p[o + 1] = p[o + 2] = 0; p[o + 3] = NO_PAD; }
      for (let i = 0, o = 0; i < n; i++, o += STRIDE) { const z = inst[o + 2]; if (z < 8) continue; const y = inst[o + 1] - TOP - PARK; if (y > 75) continue; const c = Math.round((inst[o] - x0) / 2), r = Math.round((z - 14) / 2); if (c < 0 || r < 0 || c >= cols || r >= rows) continue; const dx = inst[o] - (x0 + c * 2), dz = z - (14 + r * 2), q = (r * cols + c) * 4; if (p[q + 3] < y) continue; const h = Math.max(0, y) / 2.5, k = inst[o + 3] * Math.max(0, 1 - (dx * dx + dz * dz) / 36) * (1 - 0.5 * (h * h) / (1 + h * h)); p[q] = inst[o + 8] * k; p[q + 1] = inst[o + 9] * k; p[q + 2] = inst[o + 10] * k; p[q + 3] = Math.max(0, y); }
      ground.update(f);
    },
    // The water and the damp air answer the swarm: where its light is, how much of it, how hard the wind blows.
    weather(now, inst) {
      swim(now.clock, night.deep, mobile ? 1 : 0); let x = 0, y = 0, z = 0, r = 0, g = 0, b = 0, s = 1e-4; for (let i = 0, o = 0; i < n; i += 4, o += STRIDE * 4) { const k = inst[o + 3]; if (k < 0.03) continue; x += inst[o] * k; y += inst[o + 1] * k; z += inst[o + 2] * k; r += inst[o + 8] * k; g += inst[o + 9] * k; b += inst[o + 10] * k; s += k; }
      const c = [x / s, y / s, z / s], G = night.glow; G.center = c; G.color = [r / s, g / s, b / s]; G.power = 0.075 * Math.min(1.2, (s * 4) / 4096); night.flock = c; if (night.deep.on) { const k = s / (s + 6), R = SWIM.rise; night.flock = [R[0] + (c[0] - R[0]) * k, 40 + (c[1] - 40) * k, R[1] + (c[2] - R[1]) * k]; } night.wind.ripple = 0.85 + Math.max(0, now.wind - 2) * 0.05; night.gust.front = now.front; night.gust.strength = now.gust; night.gust.dir = [0.972, 0.233]; night.gust.ring = now.ring || 0; night.gust.ringK = now.ringK || 0; night.facade = 1 + 3.2 * (now.flash || 0); G.power *= 1 + 0.8 * (now.flash || 0);
    },
    before(f, drawLights) { W.mirror = W.onField && W.nearest < 3.4 && f.eye[1] < 4 ? drone.mirror(f, [[near, Math.min(W.nn, 1), 'mid'], [mid, Math.min(W.nm, 24), 'mid']], HALF) : null; night.reflect(f, drawLights); if (W.onField) ground.wet.mirror(f, night, drawLights, W.level); },
    draw(f, wash) {
      const pads = W.onField ? ground.padMap : null; if (drone) { close.pads = pads; close.fill = FILL * (1 + 3.6 * hour.k); drone.draw(f, near, W.nn, 'near', close); drone.draw(f, mid, W.nk, 'mid', close); drone.draw(f, mid, W.nm - W.nk, 'far', { pads }, W.nk); }
      if (W.onField) ground.draw(f, { mirror: W.mirror, mirrorScale: 0.5, wash, fill: FILL * (1.15 + 1.1 * hour.k) }); night.draw(f); if (drone) { drone.drawRotors(f, mid, W.nm); drone.drawRotors(f, near, W.nn); }
    },
    quit() { gone = true; night.quit(); }, // the graphics context went: a new world is on its way, whatever still loads for this one is let go
    dispose() { night.dispose(); ground?.dispose(); drone?.dispose(); },
  };
  return W;
}

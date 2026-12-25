// The flight model. n small aircraft on typed arrays: each has mass, drag, a top speed, a tilt limit and a slow
// attitude loop, so it has to lean before it can move and lean back before it can stop.
//
// Units are metres and seconds of flight time ("life"). The show clock may run faster than life; the caller passes
// the flight time that went by and the model cuts it into even steps.
//
// Controller, per machine: velocity from a square-root braking curve (the shape autopilots use: linear close in,
// constant deceleration far out), feed-forward from the moving target, then a velocity loop. Wind is only known
// through a lagging estimate, which is where the station-keeping error comes from.
export const LIMIT = { speed: 18, accel: 7, g: 9.81, drag: 0.24, up: 13, down: 9 };
const BLOW = 0.11; // 1/m: how hard air at speed takes hold of a machine
const N_SIN = 2048, SIN = new Float32Array(N_SIN), K = N_SIN / (Math.PI * 2);
for (let i = 0; i < N_SIN; i++) SIN[i] = Math.sin((i / N_SIN) * Math.PI * 2);
const M = N_SIN - 1;

export function createFlight(n, { ground = 1.2, leg = 0.075, shore = 6, seed = 7 } = {}) {
  const f3 = () => new Float32Array(n * 3), f1 = () => new Float32Array(n);
  const P = f3(), V = f3(), A = f3();                // position, velocity, thrust acceleration (gravity taken out)
  const T = f3(), T0 = f3(), TV = f3(), TA = f3();   // goal this frame, goal last frame, its velocity and acceleration
  const E = f3(), S = f3();                          // wind estimate, separation push
  const push = f3(), shock = f1();                   // the pointer's gust: air speed at the machine, and how far it lost its place
  const yaw = f1(), spin = f1(), phase = f1(), arm = f1(), firm = f1(), ph = f1(), landed = new Uint8Array(n);
  const HASH = 8192, start = new Int32Array(HASH + 2), order = new Int32Array(n * 2), cell = new Int32Array(n), near = new Float32Array(n * 6); // near: positions in bucket order
  const rest = ground + leg;
  let s = seed * 7919; const rnd = () => { s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff; return s / 0x7fffffff; };
  for (let i = 0; i < n; i++) { ph[i] = rnd() * 6.2832; phase[i] = rnd() * 6.2832; yaw[i] = (rnd() - 0.5) * 0.12; }

  const wind = { x: 1.6, z: 0.5, gust: 0.35, front: 0, amp: 0, width: 60 }; // front: a travelling gust, see step()
  const F = {
    n, P, V, A, T, arm, yaw, spin, phase, push, shock, landed, firm, wind, rest, time: 0, calm: 0, // calm: seconds on the watcher's clock. firm: 1 for a machine in close formation, it keeps its line and whoever crosses it gives way for both
    meanWind: 0, airborne: 0, top: 0, meanSpeed: 0,
    // Put every machine on its goal, at rest.
    place() { P.set(T); T0.set(T); V.fill(0); A.fill(0); TV.fill(0); TA.fill(0); E.fill(0); for (let i = 0; i < n; i++) landed[i] = P[i * 3 + 1] <= rest + 0.02 && P[i * 3 + 2] > shore ? 1 : 0; },
    // Take the speed of the goals at once, and know the wind: for machines that were already flying when we start to look.
    match() { V.set(TV); TA.fill(0); for (let i = 0; i < n; i++) if (!landed[i]) { E[i * 3] = wind.x; E[i * 3 + 2] = wind.z; A[i * 3] = LIMIT.drag * (V[i * 3] - wind.x); A[i * 3 + 1] = 0; A[i * 3 + 2] = LIMIT.drag * (V[i * 3 + 2] - wind.z); spin[i] = 1; } },
    // Flight time runs k times slower from now on: what is seen to move goes on at the speed it had.
    scale(k) { const q = k * k, top = LIMIT.speed; for (let i = 0; i < n * 3; i += 3) { let x = V[i] * k, y = V[i + 1] * k, z = V[i + 2] * k; const l = Math.sqrt(x * x + y * y + z * z); if (l > top) { const m = top / l; x *= m; y *= m; z *= m; } V[i] = x; V[i + 1] = y; V[i + 2] = z; for (let c = i; c < i + 3; c++) { TV[c] *= k; TA[c] *= q; A[c] *= q; } } },
    // Call after writing new goals into T, with the flight time since the last call. cut: the goal jumped, do not read it as speed.
    aim(dt, cut) {
      if (cut || dt < 1e-5) { T0.set(T); if (cut) { TV.fill(0); TA.fill(0); } return; }
      const q = 1 / dt, lp = 1 - Math.exp(-dt / 0.12), lim = LIMIT.speed * 1.05;
      for (let i = 0; i < n * 3; i += 3) {
        let x = (T[i] - T0[i]) * q, y = (T[i + 1] - T0[i + 1]) * q, z = (T[i + 2] - T0[i + 2]) * q;
        const l = Math.sqrt(x * x + y * y + z * z); if (l > lim) { const m = lim / l; x *= m; y *= m; z *= m; }
        TA[i] += ((x - TV[i]) * q - TA[i]) * lp; TA[i + 1] += ((y - TV[i + 1]) * q - TA[i + 1]) * lp; TA[i + 2] += ((z - TV[i + 2]) * q - TA[i + 2]) * lp;
        TV[i] = x; TV[i + 1] = y; TV[i + 2] = z;
      }
    },
    // Fly dt seconds in steps of about h, a whole number of them: a remainder carried over to the next picture would let the lean jump from picture to picture.
    // seen: how long that is for whoever watches. Each machine's own small gusts keep to the watcher's clock, or they would shake the machines in fast motion.
    fly(dt, h = 1 / 60, seen = dt) {
      if (dt < 1e-5) return; separate();
      const steps = Math.max(1, Math.min(8, Math.ceil(dt / h - 0.25)));
      for (let k = 0; k < steps; k++) step(dt / steps, (k + 1) / steps, k === steps - 1, seen / steps);
      T0.set(T);
    },
    windAt(x, y, z, out) { const g = turb(x, y, z, F.time), b = front(x, z); out[0] = wind.x * (1 + wind.gust * g) + b * wind.amp; out[1] = b * wind.amp * 0.06; out[2] = wind.z * (1 + wind.gust * g) + b * wind.amp * 0.18; return out; },
  };

  function turb(x, y, z, t) { return SIN[((x * 0.021 + z * 0.017 - t * 0.7 + 400) * K) & M] + 0.6 * SIN[((x * 0.063 + y * 0.045 - t * 1.35 + 900) * K) & M] + 0.4 * SIN[((z * 0.08 - y * 0.05 + t * 1.9 + 900) * K) & M]; }
  // A gust front moving along +x: nothing ahead of it, full strength behind, dying off over ~3 widths.
  function front(x, z) { if (wind.amp === 0) return 0; const q = (wind.front - x - z * 0.12) / wind.width; return q <= 0 ? 0 : q < 1 ? q * q * (3 - 2 * q) : Math.exp(-(q - 1) * 0.55); }

  // Neighbours through a hashed grid of cells twice the reach wide, so a machine only looks at the 2 x 2 x 2 cells on its own side.
  // The hash is linear: those cells never share a bucket, and two cells side by side in x are one run in the sorted list (4 runs, not 27 lookups).
  // A push that grows as two machines close inside 1.55 m, plus damping of the closing speed.
  function separate() {
    const R = 1.55, R2 = R * R, inv = 1 / (2 * R), invR = 1 / R, mask = HASH - 1, BY = 37, BZ = 1369;
    S.fill(0);
    let anyAir = 0; for (let i = 0; i < n; i++) if (!landed[i]) { anyAir = 1; break; }
    if (!anyAir) return;
    start.fill(0);
    for (let i = 0, j = 0; i < n; i++, j += 3) { const c = (((P[j] * inv + 4096) | 0) + ((P[j + 1] * inv + 4096) | 0) * BY + ((P[j + 2] * inv + 4096) | 0) * BZ) & mask; cell[i] = c; start[c]++; }
    let sum = 0; for (let c = 0; c < HASH; c++) { sum += start[c]; start[c] = sum; } start[HASH] = n;
    for (let i = n - 1; i >= 0; i--) { const m = --start[cell[i]], q = m * 3, j = i * 3; order[m] = i; near[q] = P[j]; near[q + 1] = P[j + 1]; near[q + 2] = P[j + 2]; }
    const wrap = start[1]; for (let m = 0; m < wrap; m++) { order[n + m] = order[m]; near[(n + m) * 3] = near[m * 3]; near[(n + m) * 3 + 1] = near[m * 3 + 1]; near[(n + m) * 3 + 2] = near[m * 3 + 2]; } start[HASH + 1] = n + wrap; // bucket 0 again after the last one
    for (let s = 0, sq = 0; s < n; s++, sq += 3) {
      const i = order[s]; if (landed[i]) continue;
      const x = near[sq], y = near[sq + 1], z = near[sq + 2], base = ((x * inv + 4095.5) | 0) + ((y * inv + 4095.5) | 0) * BY + ((z * inv + 4095.5) | 0) * BZ;
      const j = i * 3, vx0 = V[j], vy0 = V[j + 1], vz0 = V[j + 2];
      let sx = 0, sy = 0, sz = 0;
      for (let r = 0; r < 4; r++) {
        const c = (base + (r & 1) * BY + (r >> 1) * BZ) & mask, e = start[c + 2];
        for (let m = start[c], q = m * 3; m < e; m++, q += 3) {
          const dx = x - near[q], dy = y - near[q + 1], dz = z - near[q + 2], d2 = dx * dx + dy * dy + dz * dz;
          if (d2 > R2 || d2 < 1e-6) continue;
          const o = order[m] * 3, d = Math.sqrt(d2), invD = 1 / d, close = -((vx0 - V[o]) * dx + (vy0 - V[o + 1]) * dy + (vz0 - V[o + 2]) * dz) * invD;
          const w = ((1 - d * invR) * 9 + (close > 0 ? close * 0.5 : 0)) * invD * (1 + firm[order[m]] - firm[i]); sx += dx * w; sy += dy * w * 0.7; sz += dz * w;
        }
      }
      const l = sx * sx + sy * sy + sz * sz; if (l > 36) { const m = 6 / Math.sqrt(l); sx *= m; sy *= m; sz *= m; }
      S[j] = sx; S[j + 1] = sy; S[j + 2] = sz;
    }
  }

  function step(h, frac, last, seen) {
    F.time += h; F.calm += seen; const t = F.time, c = F.calm, { speed, accel, g, drag, up, down } = LIMIT, speed2 = speed * speed, invG2 = 1 / (g * g);
    const lag = 1 - Math.exp(-h / 0.13), est = 1 - Math.exp(-h / 0.9), calm = Math.exp(-h * 3.3), spinUp = 1 - Math.exp(-h / 0.28), spinDn = 1 - Math.exp(-h / 0.7), turn = 1 - Math.exp(-h / 1.1), settle = 1 - Math.exp(-h * 2.2);
    const kp = 1.3, kv = 2.7, ab = 4.4, d0 = ab / (kp * kp), d02 = d0 * d0, wx0 = wind.x, wz0 = wind.z, gu = wind.gust, amp = wind.amp;
    const t1 = (-t * 0.7 + 400) * K, t2 = (-t * 1.35 + 900) * K, t3 = (t * 1.9 + 900) * K, t4 = (c * 2.1 + 60) * K, t5 = (c * 1.7 + 60) * K;
    const k021 = 0.021 * K, k017 = 0.017 * K, k063 = 0.063 * K, k045 = 0.045 * K, k08 = 0.08 * K, k05 = 0.05 * K, k3 = 3 * K, k7 = 7 * K;
    const wFront = wind.front, invW = amp !== 0 ? 1 / wind.width : 0, rest03 = rest + 0.03, rest6 = rest + 6;
    let wsum = 0, air = 0, top = 0, vs = 0;
    for (let i = 0, j = 0; i < n; i++, j += 3) {
      const x = P[j], y = P[j + 1], z = P[j + 2];
      const gx = T0[j] + (T[j] - T0[j]) * frac, gy = T0[j + 1] + (T[j + 1] - T0[j + 1]) * frac, gz = T0[j + 2] + (T[j + 2] - T0[j + 2]) * frac;
      const wantDown = gy <= rest03 && gz > shore;
      if (landed[i]) {
        const idle = arm[i] * 0.42; spin[i] += (Math.max(idle, wantDown ? 0 : 1) - spin[i]) * (wantDown && idle < spin[i] ? spinDn : spinUp);
        if (wantDown) { const ex = gx - x, ez = gz - z, q = ex * ex + ez * ez; if (q > 1e-6 && q < 1) { P[j] += ex * settle; P[j + 2] += ez * settle; } } // touched down a little off its pad: the last hand's breadth is made up on the ground, so lamp and pool of light share one place
        if (wantDown || spin[i] < 0.8) { V[j] = V[j + 1] = V[j + 2] = 0; A[j] = A[j + 1] = A[j + 2] = 0; continue; }
        landed[i] = 0;
      }
      let vx = V[j], vy = V[j + 1], vz = V[j + 2];
      // moving air
      const tb = SIN[(x * k021 + z * k017 + t1) & M] + 0.6 * SIN[(x * k063 + y * k045 + t2) & M] + 0.4 * SIN[(z * k08 - y * k05 + t3) & M];
      const phi = ph[i], own = SIN[(t4 + phi * k3) & M], own2 = SIN[(t5 + phi * k7) & M];
      let wx = wx0 * (1 + gu * tb) + own * gu, wy = own2 * 0.5 * gu, wz = wz0 * (1 + gu * tb) + own2 * gu;
      if (amp !== 0) { const q = (wFront - x - z * 0.12) * invW; if (q > 0) { const b = (q < 1 ? q * q * (3 - 2 * q) : Math.exp(-(q - 1) * 0.55)) * amp * (1 + 0.22 * tb); wx += b; wy += b * 0.06 * own; wz += b * 0.18; } }
      if (last) { wsum += Math.sqrt(wx * wx + wz * wz); air++; }
      E[j] += (wx - E[j]) * est; E[j + 1] += (wy - E[j + 1]) * est; E[j + 2] += (wz - E[j + 2]) * est;
      const sh = shock[i], hold = 1 - 0.96 * sh; if (sh > 0.002) shock[i] = sh * calm; else if (sh !== 0) shock[i] = 0;
      // where to be, how fast to go there
      const ex = gx - x, ey = gy - y, ez = gz - z, d2 = ex * ex + ey * ey + ez * ez;
      let k; if (d2 < d02) k = kp * hold; else { const d = Math.sqrt(d2); k = (Math.min(speed, Math.sqrt(2 * ab * (d - d0 * 0.5))) / d) * hold; }
      let ux = TV[j] + ex * k, uy = TV[j + 1] + ey * k, uz = TV[j + 2] + ez * k;
      const ul2 = ux * ux + uy * uy + uz * uz; if (ul2 > speed2) { const m = speed / Math.sqrt(ul2); ux *= m; uy *= m; uz *= m; }
      if (uy > up) uy = up; else if (uy < -down) uy = -down;
      if (wantDown && uy < -0.5 && y < rest6) { const lim = -(0.55 + (y - rest) * 0.55); if (uy < lim) uy = lim; } // flare before touching down
      const kh = kv * (0.25 + 0.75 * hold);
      let ax = TA[j] + (ux - vx) * kh + S[j] - drag * (E[j] - vx), ay = TA[j + 1] + (uy - vy) * kh + S[j + 1] - drag * (E[j + 1] - vy), az = TA[j + 2] + (uz - vz) * kh + S[j + 2] - drag * (E[j + 2] - vz);
      ay = ay > 5.5 ? 5.5 : ay < -4.5 ? -4.5 : ay;
      const cap = Math.min(accel, 0.71 * (g + ay)), ah2 = ax * ax + az * az; if (ah2 > cap * cap) { const m = cap / Math.sqrt(ah2); ax *= m; az *= m; } // 35 degrees at most
      // the airframe has to turn before the thrust points the right way
      const ajx = A[j] += (ax - A[j]) * lag, ajy = A[j + 1] += (ay - A[j + 1]) * lag, ajz = A[j + 2] += (az - A[j + 2]) * lag;
      vx += (ajx + drag * (wx - vx)) * h; vy += (ajy + drag * (wy - vy)) * h; vz += (ajz + drag * (wz - vz)) * h;
      // A gust is outside force: drag grows with the square of the air speed, and no motor limit applies to it. Still air stops
      // the machine the same way once the gust has gone by, then its own thrust flies it back.
      if (sh > 0.002) { const rx = push[j] - vx, ry = push[j + 1] - vy, rz = push[j + 2] - vz, q = Math.min(0.6, BLOW * Math.sqrt(rx * rx + ry * ry + rz * rz) * h) * Math.min(1, sh * 9); vx += rx * q; vy += ry * q; vz += rz * q; }
      let ny = y + vy * h; const floor = z > shore ? rest : 0.9;
      if (ny < floor) { ny = floor; if (vy < 0) vy = 0; }
      if (wantDown && ny < rest03 && d2 < 0.36) { landed[i] = 1; ny = rest; vx = vy = vz = 0; A[j] = A[j + 1] = A[j + 2] = 0; }
      P[j] = x + vx * h; P[j + 1] = ny; P[j + 2] = z + vz * h; V[j] = vx; V[j + 1] = vy; V[j + 2] = vz;
      const ayg = A[j + 1] + g, th = Math.sqrt((A[j] * A[j] + ayg * ayg + A[j + 2] * A[j + 2]) * invG2);
      spin[i] += (Math.sqrt(th) - spin[i]) * spinUp;
      const v2 = vx * vx + vz * vz;
      if (last) { vs += Math.sqrt(v2 + vy * vy); if (ny > top) top = ny; }
      if (v2 > 16) { let dy = Math.atan2(-vx, -vz) * 0.35 - yaw[i]; yaw[i] += dy * turn * 0.4; } // the nose follows long legs a little
    }
    if (last) { F.meanWind = air ? wsum / air : Math.hypot(wx0, wz0); F.airborne = air; F.top = top; F.meanSpeed = air ? vs / air : 0; }
  }
  return F;
}

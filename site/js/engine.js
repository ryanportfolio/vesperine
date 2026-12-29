// The loop on the page side: camera, picking, resolution and drawing. The flying happens in sim.js, in a worker.
import { m4, pacer, parallel } from './parts/gl.js';
import { fieldGrid, unpack, word as wordFigure, COME, amberAt, starLamp, smoother, FILM, REST, hushAt } from './show.js';
import { createCamera, cameraKeys } from './camera.js';
import { createRenderer } from './render.js';
import { createWorld } from './world.js';
import { STRIDE } from './layout.js';
import { hour } from './parts/air.js';
import { createVeil } from './route.js';

const RAD = Math.PI / 180, // what a slow machine gives up, step by step: picture size, size of the water's mirror inside it, reach of the air glow (render.js eases it). gather() takes the near meshes down from step 2 and 3
  STEPS = [[1, 0.5, 1], [0.86, 0.46, 0.85], [0.74, 0.42, 0.7], [0.64, 0.4, 0.6], [0.56, 0.4, 0.55], [0.5, 0.4, 0.5]];

// The evening gets later: how far into the night the sky is at a film second, between these marks. Follows film time, so it runs back as well.
const LATE = [[FILM.one + 8, 0], [FILM.out, 0.22], [FILM.geese + 6, 0.45], [FILM.whale + 6, 0.72], [FILM.seed, 0.9], [FILM.down + 14, 1]];
const lateAt = (f) => { if (f <= LATE[0][0]) return 0; for (let i = 1; i < LATE.length; i++) if (f < LATE[i][0]) { const [a, x] = LATE[i - 1], [b, y] = LATE[i]; return x + (y - x) * (f - a) / (b - a); } return 1; };

export async function createEngine({ canvas, n, mobile, perf, start = 0, prelude = null }) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' });
  if (!gl || !gl.getExtension('EXT_color_buffer_float')) throw new Error('no-webgl2');
  gl.getExtension('OES_texture_float_linear');
  const pads = fieldGrid(n), hero = pads.hero, bin = fetch(new URL(`../data/show-${n}.bin`, import.meta.url)).then((r) => { if (!r.ok) throw new Error('show data ' + r.status); return r.arrayBuffer(); });
  const worker = new Worker(new URL('./sim.js', import.meta.url), { type: 'module' }); let fail; const broken = new Promise((_, no) => { fail = no; }); broken.catch(() => 0); worker.onerror = (e) => fail(new Error('flight worker: ' + e.message));
  const heroAt = [pads.xyz[hero * 3], REST, pads.xyz[hero * 3 + 2]], cam = createCamera(cameraKeys(heroAt), cameraKeys(heroAt, true));
  let R = null, G = null, w = 0, h = 0, cssW = 1, cssH = 1, level = 0, want = start, running = false, raf = 0, inFrame = false, last = 0, time = 0, dirty = true, paused = false, follow = -1, mine = start < FILM.home; // mine: the page itself draws the opening, until the worker has caught up
  const wake = () => { if (running && !raf && !inFrame) { last = 0; raf = requestAnimationFrame(frame); } };
  let inst = new Float32Array(n * STRIDE), spare = [new Float32Array(n * STRIDE), new Float32Array(n * STRIDE)], busy = false, owed = 0, ready = false, placing = null;
  const f = { gl, time: 0, dt: 0, view: null, proj: null, viewProj: null, eye: [0, 3, 8], bank: [0, 3, 8], w: 0, h: 0, mirrored: false, n };
  const shades = { box: new Float32Array(20), k: new Float32Array(5), head: 1, top: new Float32Array(12) }; // top: the header's three parts
  const words = () => { const W = R.words, a = canvas.width / 2, b = canvas.height / 2; for (let i = 0; i < 8; i++) { const s = i < 5 ? shades.box : shades.top, o = (i < 5 ? i : i - 5) * 4, w = i * 4; W.box[w] = s[o] / a - 1; W.box[w + 1] = 1 - s[o + 1] / b; W.box[w + 2] = s[o + 2] / a; W.box[w + 3] = s[o + 3] / b; W.k[i] = i < 5 ? Math.min(0.97, shades.k[i] * 1.7) : s[o + 2] ? 1 : 0; } };
  const E = {
    gl, n, hero, cam, shades, frames: 0, simMs: 0, gpuMs: 0, cpuMs: 0, scale: 1, listeners: new Set(), view: f, followW: 0, lastFollow: -1, swing: 0, flare: false,
    get paused() { return paused; }, set paused(v) { paused = !!v; if (!paused) wake(); },
    get follow() { return follow; }, set follow(v) { follow = v; wake(); },
    pointer: { x: -1, y: -1, vx: 0, vy: 0, on: false }, now: { come: start < FILM.home ? 0 : 1, age: start < FILM.home ? 0 : 1e9, clock: start, v: 0, idle: 0, rate: 1, u: 0, name: '', air: 0, lit: 0, top: 0, wind: 0, speed: 0, lean: 0, drift: 0, fast: 0, heroSpin: 0, heroUp: 0, heroLamp: 0, front: -1e4, gust: 0, felt: 1.7, blown: 0, ring: 0, ringK: 0, flash: 0 },
    get inst() { return inst; }, set film(x) { want = x; }, get film() { return want; }, get w() { return cssW; }, get h() { return cssH; }, get dots() { return canvas.width / cssW; }, get clock() { return E.now.clock; }, get ready() { return ready && !!G?.complete; },
    start() { if (running || !R) return; running = true; wake(); }, stop() { running = false; cancelAnimationFrame(raf); raf = 0; },
    redraw() { dirty = true; wake(); }, async rebuild() { G?.quit(); gl.getExtension('EXT_color_buffer_float'); gl.getExtension('OES_texture_float_linear'); fence = null; timer = gl.getExtension('EXT_disjoint_timer_query_webgl2'); queries.length = 0; E.gpuMs = 0; await build(); }, resize: size, project, pick, facts,
    // Settle the evening at a film second and show it, nothing in flight: reduced motion and tests.
    place(film) { want = film; veil.clear(); landing = moved = null; if (paused) flow = 0; wake(); return new Promise((ok) => { placing = ok; worker.postMessage({ kind: 'place', film, eye: cam.at(film, new Float64Array(7)).slice(0, 3) }); }); }, // lit for where the camera will stand, not where it was
    // The calm cut: the picture dims to night, land() says where the show goes ({ film, to, v }), and it comes up again with everything on its way.
    cut(land) { if (veil.phase || placing) return; landing = land; veil.close(); wake(); }, get dark() { return veil.shut; }, get dim() { return veil.k; },
    destroy() { E.stop(); worker.terminate(); R?.dispose(); G?.dispose(); },
  };
  // Firefox links on the thread that also shows the canvas. So the first picture (lamps still dark) is shown and held there while the field and the airframe link, 1 s; then the lamps come on.
  const held = !parallel(gl); let sized = true, show; const shown = new Promise((ok) => { show = ok; });
  async function build() { [R, G] = await Promise.all([createRenderer(gl, { n, samples: mobile ? 2 : 4 }), createWorld(gl, { n, pads, mobile, all: start >= FILM.home || E.frames > 0, after: held ? shown : null })]); setTimeout(show, 300); G.late.then(() => { dirty = true; wake(); }).catch(fail); G.night.late = () => { dirty = true; wake(); }; /* a paused picture is drawn again when a program arrives */ if (perf) E.parts = { R, G }; w = h = 0; size(); }

  worker.onmessage = ({ data: m }) => {
    if (m.kind === 'ready') { ready = true; wake(); return; } if (m.kind === 'born') { busy = false; lead = Math.max(lead, (time - sent) * 1.5); return; }
    if (mine && !m.still && m.now.age < E.now.age - 1.2) { spare.push(m.inst); busy = false; lead = Math.max(lead, (time - sent) * 1.5); asked = -1; return; } mine = false; E.prelude = null; /* only the page draws the first screen */ // a late answer would take the opening back: once more
    spare.push(inst); inst = m.inst; if (spare.length > 3) spare.shift(); E.now = m.now; E.simMs += (m.now.ms - E.simMs) * 0.08; dirty = true; wake();
    if (m.still) { snap = true; if (moved) { if (moved.v) { rig.E = E; rig.want = want; cam.run(E.now, inst, time, rig, moved.v); } else cam.cut(); moved = null; veil.open(); } else cam.cut(); placing?.(); placing = null; } else busy = false;
  };

  function size() {
    cssW = canvas.clientWidth || innerWidth; cssH = canvas.clientHeight || innerHeight; cam.portrait(cssW < cssH * 0.9); sized = true; const d = Math.min(devicePixelRatio || 1, mobile ? 1.75 : 2), W = Math.round(cssW * d), H = Math.round(cssH * d);
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; } E.scale = STEPS[level][0]; E.level = level; E.gpuMs = 0; R?.size(W, H, E.scale); if (G) G.night.scale = STEPS[level][1] * (mobile ? 0.84 : 1); if (R) R.glow = STEPS[level][2]; if (R) { w = R.w; h = R.h; } dirty = true; wake();
  }

  // Nobody has moved yet: a light gust crosses the word by itself, well after the name could be read and then now and again, so the page shows what a stroke does.
  let calmFor = 0; const LEAD = 9.5, EVERY = 22, SPAN = 0.7, puff = { x: 0, y: 0, vx: 0, vy: 0, reach: n < 3000 ? 0.042 : 0.075, soft: 0.32 }, half = n < 3000 ? 92 : 132;
  function breeze(dt) {
    const p = E.pointer; if (Math.hypot(p.vx, p.vy) > 0.6) E.stroked = true; if (E.stroked || E.follow >= 0 || E.now.name !== 'name') { calmFor = E.stroked ? 0 : Math.min(calmFor, LEAD - 1); return null; } if (E.now.come < 1) { calmFor = LEAD - 6; return null; }
    calmFor += dt; const k = (calmFor - LEAD) / SPAN; if (k < 0) return null; if (k > 1) { calmFor = LEAD - EVERY; return null; }
    const V = f.viewProj, at = (x, y) => { const c = V[3] * x + V[7] * y - V[11] * 300 + V[15]; return [((V[0] * x + V[4] * y - V[8] * 300 + V[12]) / c) * 0.5 + 0.5, 0.5 - ((V[1] * x + V[5] * y - V[9] * 300 + V[13]) / c) * 0.5]; }, a = at(-half, 78), b = at(half, 86);
    puff.x = a[0] + (b[0] - a[0]) * k; puff.y = a[1] + (b[1] - a[1]) * k; puff.vx = 1.7; puff.vy = 0; return puff;
  }
  // The calm cut, between two pictures (E.cut)
  const veil = createVeil(), nowhere = () => 0; let landing = null, moved = null, snap = true, flow = 1, wall = 0; // moved: the show is on its way to another film second, unseen. flow: a pause lets everything run out over 0.4 s. wall: seconds of drawing, for the page's readings and labels, which go on while the camera leaves a machine in a paused show
  function swap(dt) { if (!veil.step(dt) || placing || !landing) return; const to = landing(); landing = null; if (E.paused) { if (to.v < 0) to.film = to.to; to.v = 0; } moved = to; want = to.to; veil.phase = 2; placing = nowhere; worker.postMessage({ kind: 'place', film: to.film, run: to.v ? { to: to.to, v: to.v } : null, eye: cam.at(to.film, new Float64Array(7)).slice(0, 3) }); }
  // Ask the worker for the next moment. One request at a time; a late answer is made up for by the next one.
  function fly(dt) {
    owed = Math.min(0.1, owed + dt); if (!ready || busy || placing || (mine && !handOver())) return; const p = E.pointer, live = p.on && p.free && E.follow < 0 ? { x: p.x, y: p.y, vx: p.vx, vy: p.vy } : null, puffed = breeze(owed), V = f.view;
    busy = true; const buf = spare.pop() || new Float32Array(n * STRIDE); worker.postMessage({ kind: 'step', dt: owed, want, eye: f.bank, ride: E.follow, close: E.followW * (1 - E.swing), beside: cam.pass.who, near: cam.pass.w, flare: E.flare, p: puffed || live, vp: f.viewProj, right: [V[0], V[4], V[8]], up: [V[1], V[5], V[9]], asp: cssW / cssH, inst: buf }, [buf.buffer]); owed = 0; E.flare = false;
  }
  // The view of this moment: the rig in camera.js moves, the lens is widened here for tall screens (they see wider, not only narrower)
  const rig = { E: null, hero, n, stride: STRIDE, rest: REST, want: 0, asp: 1 };
  function camera(dt) {
    const asp = rig.asp = cssW / cssH; rig.E = E; rig.want = E.film; cam.step(E.now, inst, dt, time, rig);
    let fov = cam.fov; if (asp < 1.6) { const k = Math.min(1.75, Math.pow(1.6 / asp, 0.62)); fov = (2 * Math.atan(Math.tan((fov * RAD) / 2) * k)) / RAD; }
    f.eye = cam.eye; f.look = cam.look; f.bank = cam.bank; f.ride = cam.ride; f.near = cam.pass.w; f.fov = fov; f.view = m4.lookAt(f.eye, f.look); f.proj = m4.perspective(fov * RAD, asp, 0.05, 6000); f.viewProj = m4.mul(f.proj, f.view);
  }

  let fence = null; // E.shown: the GPU has really finished a picture, so the page may fade it in
  let timer = gl.getExtension('EXT_disjoint_timer_query_webgl2'); const queries = [];
  function draw() {
    if (!R || !G || gl.isContextLost()) return; let q = null; if (timer && !E.probe && queries.length < 6 && (perf || E.frames % 6 === 0)) { q = gl.createQuery(); gl.beginQuery(timer.TIME_ELAPSED_EXT, q); }
    const s = E.now, smear = E.paused ? 0 : Math.min(0.12, (1 / 60) * 0.36 * s.rate + Math.min(0.022, s.blown * 0.004)), ho = hero * STRIDE; f.w = w; f.h = h; f.time = s.idle; R.upload(inst); words(); G.words = R.words;
    G.weather(s, inst); G.night.wind.ripple *= 1 + 0.6 * hushAt(s.clock); if (E.paused) G.body = 1; /* a still has no time to fade in */ G.gather(f, inst, level); G.field(f, inst); G.before(f, (m) => R.lights(m, smear));
    R.beginMain(); G.draw(f, [inst[ho], inst[ho + 2], s.heroUp < 3 ? s.heroSpin : 0, 0.75]); R.bodies(f, G.far); R.lights(f, smear); R.finish(time, veil.k, shades, f, smear); E.frames++; if (!E.shown) { if (!fence) { if (E.frames > 1) fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); } else if ( gl.clientWaitSync(fence, 0, 0) !== gl.TIMEOUT_EXPIRED) { gl.deleteSync(fence); fence = null; E.shown = true; show(); } }
    if (q) { gl.endQuery(timer.TIME_ELAPSED_EXT); queries.push(q); }
    while (queries.length && gl.getQueryParameter(queries[0], gl.QUERY_RESULT_AVAILABLE)) { const x = queries.shift(), v = gl.getQueryParameter(x, gl.QUERY_RESULT) / 1e6; if (!gl.getParameter(timer.GPU_DISJOINT_EXT)) E.gpuMs = E.gpuMs ? E.gpuMs + (v - E.gpuMs) * (perf ? 0.1 : 0.4) : v; gl.deleteQuery(x); }
  }

  // Quality follows the frame time: a step down after a run of slow frames. Where the browser times the GPU (Chrome) it goes straight
  // to the size that fits, and a step up is taken after one calm second if the heaviest scene of the last while would fit too, or not at all. Elsewhere it is tried after five calm
  // seconds, and if it turns out too much the next try waits twice as long.
  let slow = 0, quick = 0, budget = 17, seen = 0, blocked = 0, rose = -1e3, mean = 17, heavy = 0, wait = 6; const gaps = [], sorted = new Float64Array(40);
  function adapt(ms) {
    if (++seen < 90 || document.hidden || ms > 600) return;
    const size1 = E.gpuMs / STEPS[level][0] ** 2; mean += (ms - mean) * 0.1; heavy = Math.max(size1, heavy * 0.999); const next = level && size1 ? (heavy * STEPS[level - 1][0] ** 2) / budget : 0; // share of a frame the next size up would take
    slow = ms > budget * 1.2 ? slow + 1 : Math.max(0, slow - 0.5); quick = ms < budget * 1.06 ? quick + 1 : 0;
    if (slow > 24 && !pace.half && pace.hz >= 85) { pace.setHalf(true); slow = quick = 0; seen = 60; if (time - rose < 12) wait = Math.min(120, wait * 2); blocked = time + wait; budget = Math.min(24, pace.aim * 1.03); return; }
    if (slow > 24 && level < STEPS.length - 1) { level += !size1 && mean > budget * 1.7 && level < STEPS.length - 2 ? 2 : 1; while (level < STEPS.length - 1 && size1 * STEPS[level][0] ** 2 > budget * 0.95) level++; slow = quick = 0; seen = 60; if (time - rose < 12) wait = Math.min(120, wait * 2); blocked = time + wait; size(); }
    else if (level > 0 && (next ? next < 0.8 && quick > (next < 0.55 ? 50 : 150) && (next < 0.55 || time > blocked) : quick > 250 && time > blocked)) { if (time - rose > 40) wait = 6; level--; quick = 0; seen = 60; rose = time; size(); }
    else if (level === 0 && pace.half && time > blocked && quick > 180 && (!size1 || heavy < pace.full * 0.7)) { if (time - rose > 40) wait = 6; pace.setHalf(false); quick = 0; seen = 60; rose = time; budget = Math.max(9.5, pace.target * 1.04); }
  }
  const pace = pacer();
  function frame(now) {
    raf = 0; if (!running) return;
    if (!pace(now)) { raf = requestAnimationFrame(frame); return; }
    inFrame = true;
    try {
      const ms = last ? now - last : 16.7, dt = Math.min(0.05, ms / 1000); last = now; gaps.push(ms); if (gaps.length > 40) gaps.shift(); if (gaps.length === 40 && E.frames % 40 === 0) { sorted.set(gaps); sorted.sort(); budget = !pace.half && pace.hz >= 85 ? Math.max(9.5, pace.target * 1.04) : Math.min(Math.max(24, pace.aim * 1.03), Math.max(pace.half && pace.aim ? pace.aim * 1.03 : 16.7, sorted[8])); }
      E.before?.(); if (held && E.shown && G && !G.complete && !sized) { raf = requestAnimationFrame(frame); return; } sized = false;
      if (paused && !dirty && !(E.followW && follow < 0) && !flow && !veil.phase && E.shown) return; // settled while paused: sleep until woken
      dirty = false; const t0 = performance.now(), ease = (flow = Math.min(1, Math.max(0, flow + (paused ? -dt : dt) / 0.4))), own = dt * ease * ease * (3 - 2 * ease); time += own;
      { const to = lateAt(E.now.clock); hour.k = snap || E.frames < 3 ? to : hour.k + (to - hour.k) * (1 - Math.exp(-dt * 1.7)); snap = false; } swap(dt); if (mine) early(own); camera(follow < 0 && E.followW ? dt : own); if (flow) fly(own); draw(); wall += dt; for (const l of E.listeners) l(dt, wall); E.cpuMs += (performance.now() - t0 - E.cpuMs) * 0.08; if (!E.fixed) adapt(ms);
      if (running && !raf && (!paused || dirty || (E.followW && follow < 0) || flow || veil.phase || !E.shown)) raf = requestAnimationFrame(frame);
    } finally { inFrame = false; }
  }
  // In Firefox first light waits for the airframes (held, above), or the lamp would hang there half lit for that second.
  // Until the worker has built its figures the page draws the opening itself, one frame behind its own clock, as pictures from the worker are.
  let word = null, asked = -1, sent = 0, lead = 0.2; const t0 = { at: 0 }, a0 = new Float64Array(9);
  function early(dt) {
    if (!word) return; if (E.prelude) { if ((!held || G.complete) && E.prelude.pose(dt, inst, f, hero)) E.prelude = null; return; } // the first screen: the opening waits until the visitor has chosen
    if (!t0.at && veil.shut) return; /* a jump away from the first screen: the opening need not begin */ if (!t0.at && (!held || G.complete)) t0.at = time; const s = t0.at ? Math.max(0, time - dt - t0.at) : 0, { P, G: L, fig, map } = word, life = dt * COME.rate, q = life > 1e-4 ? 1 / life : 0, age = (fig.age = s * COME.rate), ho = hero * STRIDE; fig.pose(s, 0, P, L);
    for (let i = 0, o = 0; i < n; i++, o += STRIDE) { const k = map[i], j = k * 3; for (let c = 0; c < 3; c++) { if (q) inst[o + 12 + c] = s > 0 ? (P[j + c] - inst[o + c]) * q : 0; inst[o + c] = P[j + c]; inst[o + 8 + c] = fig.tint[j + c]; } inst[o + 3] = L[k]; }
    // the amber one is near the lens: it leans into its way as the flight model will have it lean, and its rotors turn
    const h = 0.3; for (let k = 0; k < 3; k++) fig.star(age + (k - 1) * h, a0, k * 3); const lean = (c, wind) => (a0[c] + a0[c + 6] - 2 * a0[c + 3]) / (h * h) + 0.24 * ((a0[c + 6] - a0[c]) / (2 * h) - wind), x = lean(0, 1.7), y = lean(1, 0) + 9.81, z = lean(2, 0.77), l = 1 / Math.sqrt(x * x + y * y + z * z);
    inst[ho + 4] = x * l; inst[ho + 5] = z * l; inst[ho + 11] = (inst[ho + 11] + 31.6 * dt) % 62.8318; inst[ho + 3] = starLamp(age) * amberAt(Math.hypot(inst[ho] - f.bank[0], inst[ho + 1] - f.bank[1], inst[ho + 2] - f.bank[2])); E.now.age = age; E.now.come = Math.min(1, age / COME.read); E.now.rate = COME.rate;
  }
  // The worker gets ready for a moment a little ahead, which takes it some 0.1 s, and flies on from there when that moment has come. Too late for it: once more, with a longer lead.
  function handOver() {
    if (!t0.at) return false; if (E.now.come >= 1) { E.place(FILM.home - 1); return false; } /* the page has shown all of it */ const s = time - t0.at; if (asked < 0 || s > asked + 0.1) { sent = time; asked = s + lead; busy = true; worker.postMessage({ kind: 'born', born: asked, eye: f.bank }); return false; }
    if (s < asked) return false; owed = s - asked; return true;
  }
  const place0 = (b) => { const d = unpack(b, n), fig = wordFigure(d, n); word = { fig, map: d.perms.name, P: new Float32Array(n * 3), G: new Float32Array(n) }; fig.age = 0; fig.pose(0, 0, word.P, word.G); for (let i = 0, o = 0; i < n; i++, o += STRIDE) { const s = word.map[i] * 3; for (let c = 0; c < 3; c++) { inst[o + c] = word.P[s + c]; inst[o + 8 + c] = fig.tint[s + c]; } inst[o + 7] = 0.85; inst[o + 15] = i; } };

  function facts(i) { const o = i * STRIDE, ux = inst[o + 4], uz = inst[o + 5]; return { up: Math.max(0, inst[o + 1] - REST), speed: Math.hypot(inst[o + 12], inst[o + 13], inst[o + 14]), lean: Math.asin(Math.min(1, Math.hypot(ux, uz))) / RAD }; }
  function project(i, out) { const V = f.viewProj, o = i * STRIDE, x = inst[o], y = inst[o + 1], z = inst[o + 2], c = V[3] * x + V[7] * y + V[11] * z + V[15]; out[0] = ((V[0] * x + V[4] * y + V[8] * z + V[12]) / c * 0.5 + 0.5) * cssW; out[1] = (0.5 - ((V[1] * x + V[5] * y + V[9] * z + V[13]) / c) * 0.5) * cssH; out[2] = c; return out; }
  function pick(px, py, reach) {
    const V = f.viewProj; let best = -1, bd = reach * reach; const x0 = (px / cssW) * 2 - 1, y0 = 1 - (py / cssH) * 2, sx = cssW / 2, sy = cssH / 2;
    for (let i = 0, o = 0; i < n; i++, o += STRIDE) { const x = inst[o], y = inst[o + 1], z = inst[o + 2], c = V[3] * x + V[7] * y + V[11] * z + V[15]; if (c < 0.3 || (E.now.come < 1 && inst[o + 3] < 0.05)) continue; const dx = ((V[0] * x + V[4] * y + V[8] * z + V[12]) / c - x0) * sx, dy = ((V[1] * x + V[5] * y + V[9] * z + V[13]) / c - y0) * sy, d = (dx * dx + dy * dy) * (inst[o + 3] < 0.05 ? 6 : 1) * (1 + c * 0.0006); if (d < bd) { bd = d; best = i; } }
    return best;
  }

  const buf = await bin; if (start < FILM.home) { place0(buf.slice(0)); word.fig.star(0, a0, 0); E.prelude = prelude?.({ n, seat: a0.slice(0, 3), pointer: E.pointer }); } worker.postMessage({ kind: 'init', n, bin: buf, start, opening: start < FILM.home }, [buf]);
  const waitReady = start < FILM.home ? null : new Promise((ok) => { const id = setInterval(() => { if (ready) { clearInterval(id); ok(); } }, 8); broken.catch(() => clearInterval(id)); });
  size(); camera(0.016); await Promise.race([build(), broken.then(() => 0)]); if (waitReady) await Promise.race([waitReady.then(() => E.place(start)), broken]); cam.cut(); E.broken = broken; /* fails when the worker or a late program does */ return E;
}
export { FILM };

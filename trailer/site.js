// Drives the real Vesperine engine by hand: same flight worker, same renderer, same world as the page, but
// one exact step at a time, with our own camera, drawn into a texture the trailer can print over.
import { createRenderer } from '/site/js/render.js';
import { createWorld } from '/site/js/world.js';
import { createCamera, cameraKeys } from '/site/js/camera.js';
import { unpack, wordCount, fieldGrid, FILM, REST, tempoAt, hushAt } from '/site/js/show.js';
import { STRIDE } from '/site/js/layout.js';
import { hour } from '/site/js/parts/air.js';
import { m4 } from '/site/js/parts/gl.js';
export { FILM, STRIDE, tempoAt };

const RAD = Math.PI / 180, DT = 1 / 60;
// How late the evening is at a film second (same marks as engine.js).
const LATE = [[FILM.one + 8, 0], [FILM.out, 0.22], [FILM.geese + 6, 0.45], [FILM.whale + 6, 0.72], [FILM.seed, 0.9], [FILM.down + 14, 1]];
const lateAt = (f) => { if (f <= LATE[0][0]) return 0; for (let i = 1; i < LATE.length; i++) if (f < LATE[i][0]) { const [a, x] = LATE[i - 1], [b, y] = LATE[i]; return x + ((y - x) * (f - a)) / (b - a); } return 1; };

export async function createSite(gl, { w, h, n = 4096, samples = 4 }) {
  gl.getExtension('EXT_color_buffer_float'); gl.getExtension('OES_texture_float_linear');
  const pads = fieldGrid(n), hero = pads.hero, asp = w / h;
  const heroAt = [pads.xyz[hero * 3], REST, pads.xyz[hero * 3 + 2]], newCam = () => createCamera(cameraKeys(heroAt), cameraKeys(heroAt, true));
  // The renderer's last pass goes to the screen. Here "the screen" is this texture.
  const tex = gl.createTexture(), fbo = gl.createFramebuffer(), bind = gl.bindFramebuffer.bind(gl); let screen = null, solo = null;
  gl.bindTexture(gl.TEXTURE_2D, tex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  bind(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0); bind(gl.FRAMEBUFFER, null);
  gl.bindFramebuffer = (t, f) => bind(t, f === null ? screen : f);

  const [R, G] = await Promise.all([createRenderer(gl, { n, samples }), createWorld(gl, { n, pads, mobile: false, all: true })]);
  await G.late; R.size(w, h, 1); G.night.scale = 0.5; R.glow = 1;

  const bin = await (await fetch(`/site/data/show-${n}.bin`)).arrayBuffer();
  const loose = Uint8Array.from(unpack(bin.slice(0), n).perms.name, (s) => (s >= wordCount(n) ? 1 : 0));
  // A flight remembers what it has flown. Every shot has its own, so it looks the same whichever way we came to it, and the next shot gets ready while this one plays.
  const spare = [];
  const freshWorker = () => { const worker = new Worker('/site/js/sim.js', { type: 'module' }); let answer = null, fail = null;
    worker.onmessage = ({ data }) => { const a = answer; answer = null; a?.(data); }; worker.onerror = (e) => fail?.(new Error('flight worker: ' + e.message));
    return { ask: (m, t) => new Promise((ok, no) => { answer = ok; fail = no; worker.postMessage(m, t || []); }) }; };
  const newFlight = async () => { const { ask } = spare.pop() || freshWorker(), b = bin.slice(0); await ask({ kind: 'init', n, bin: b, start: FILM.one }, [b]); return { ask, cam: newCam(), inst: null, now: null, time: 0, rig: { E: { follow: -1, followW: 0, swing: 0, film: 0 }, hero, n, stride: STRIDE, rest: REST, want: 0, asp } }; };
  async function fly(F, dt, want, eye, p, V) {
    let left = dt; while (left > 1e-6) { const d = Math.min(1 / 30, left), buf = new Float32Array(n * STRIDE), c = F.cam; left -= d; F.time += d;
      const m = await F.ask({ kind: 'step', dt: d, want, eye: eye || c.bank, ride: -1, close: 0, beside: Math.max(0, c.pass.who), near: c.pass.w, flare: false, p: p || null, vp: f.viewProj, right: V ? [V[0], V[4], V[8]] : [1, 0, 0], up: V ? [V[1], V[5], V[9]] : [0, 1, 0], asp, inst: buf }, [buf.buffer]);
      F.inst = m.inst; F.now = m.now; F.rig.want = want; c.step(F.now, F.inst, d, F.time, F.rig); }
  }

  const f = { gl, time: 0, dt: DT, view: null, proj: null, viewProj: null, eye: [0, 3, 8], bank: [0, 3, 8], w, h, mirrored: false, n };
  const off = { box: new Float32Array(20), k: new Float32Array(5), head: 1e-3, top: new Float32Array(12) };
  const blank = new Float32Array(n * STRIDE); let F = await newFlight(), cam = F.cam, inst = new Float32Array(n * STRIDE), now = null;

  const S = {
    gl, tex, n, hero, loose, f, FILM, get cam() { return cam; }, get inst() { return inst; }, get now() { return now; }, smear: 1, veil: 0,
    // A flight that stands ready at the start of a shot: { film } on the evening's way at cruising speed, or { born } so many seconds into the opening; pre more steps flown.
    async ready({ film, born, pre = 0 }) {
      const F = await newFlight(), end = born != null ? FILM.home - 1 : FILM.end;
      if (born != null) { F.time = born; await F.ask({ kind: 'place', film: 0, eye: [0, 3.7, 4.5], run: null }); await F.ask({ kind: 'born', born, eye: [0, 3.7, 4.5] }); F.cam.cut(); }
      else { const m = await F.ask({ kind: 'place', film, eye: F.cam.at(film, new Float64Array(7)).slice(0, 3), run: { to: end, v: 1 } }); F.inst = m.inst; F.now = m.now; F.rig.want = end; F.cam.run(F.now, F.inst, 0, F.rig, 1); }
      for (let i = 0; i < Math.max(1, pre); i++) await fly(F, DT, end); return F;
    },
    take(next) { if (F.ask !== next.ask) spare.push({ ask: F.ask }); F = next; S.own = null; sync(); return S; },
    // Fly on by dt seconds of the visitor's time toward film second want. p: the visitor's hand, { x, y } of the picture and its speed.
    async step(dt = DT, want = FILM.end, p = null) { await fly(F, dt, want, f.bank, p, f.view); sync(); return S; },
    // Our own camera: eye and look in metres, vertical lens in degrees, roll in radians. null goes back to the page's path.
    shoot(eye, look, fov, roll = 0, near = 0) { S.own = eye ? { eye, look, fov, roll, near } : null; // near: how much of the page's own near pass still holds
      view(); return S; }, own: null,
    draw({ machines = true } = {}) { // machines false: the empty evening, for a background plate
      const all = inst; if (!machines) { blank.set(inst); for (let i = 0; i < n; i++) { blank[i * STRIDE + 1] = -900; blank[i * STRIDE + 3] = 0; } inst = blank; }
      const s = now, smear = Math.min(0.12, ((1 / 60) * 0.36 * s.rate + Math.min(0.022, s.blown * 0.004)) * S.smear), ho = hero * STRIDE;
      screen = null; f.time = s.idle; R.upload(inst); G.words = null; R.words.k.fill(0);
      G.weather(s, inst); G.night.gust.ringK *= 0.5; /* the ring of light after the splash, calmer under the drawn water */ G.night.wind.ripple *= 1 + 0.6 * hushAt(s.clock); G.body = 1; G.gather(f, inst, 0); G.field(f, inst); G.before(f, (m) => R.lights(m, smear));
      R.beginMain(); G.draw(f, [inst[ho], inst[ho + 2], s.heroUp < 3 ? s.heroSpin : 0, 0.75]); R.bodies(f, G.far); R.lights(f, smear);
      screen = fbo; R.finish(F.time, 1 - S.veil, off, f, smear); screen = null; gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      for (const c of [gl.BLEND, gl.DEPTH_TEST, gl.CULL_FACE, gl.SCISSOR_TEST]) gl.disable(c); gl.depthMask(true); inst = all; return tex;
    },
    // The machines' light on black, without the evening. After draw().
    alone() {
      if (!solo) { solo = { tex: gl.createTexture(), fbo: gl.createFramebuffer() }; gl.bindTexture(gl.TEXTURE_2D, solo.tex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); bind(gl.FRAMEBUFFER, solo.fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, solo.tex, 0); bind(gl.FRAMEBUFFER, null); }
      const s = now, smear = Math.min(0.12, ((1 / 60) * 0.36 * s.rate + Math.min(0.022, s.blown * 0.004)) * S.smear); screen = null; R.upload(inst); R.beginMain(); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); R.lights(f, smear); screen = solo.fbo; R.finish(F.time, 1 - S.veil, off, f, smear); screen = null; bind(gl.FRAMEBUFFER, null);
      for (const c of [gl.BLEND, gl.DEPTH_TEST, gl.CULL_FACE, gl.SCISSOR_TEST]) gl.disable(c); gl.depthMask(true); return solo.tex;
    },
    // Where machine i stands in the picture: x, y in pixels from the upper left, distance in metres.
    project(i, o = []) { const V = f.viewProj, k = i * STRIDE, x = inst[k], y = inst[k + 1], z = inst[k + 2], c = V[3] * x + V[7] * y + V[11] * z + V[15]; o[0] = (((V[0] * x + V[4] * y + V[8] * z + V[12]) / c) * 0.5 + 0.5) * w; o[1] = (0.5 - ((V[1] * x + V[5] * y + V[9] * z + V[13]) / c) * 0.5) * h; o[2] = c; return o; },
  };
  function view() {
    const o = S.own, eye = o ? [...o.eye] : cam.eye, look = o ? o.look : cam.look, fov = o ? o.fov : cam.fov;
    f.eye = eye; f.look = look; f.bank = o ? eye : cam.bank; f.ride = o ? cam.ride.map((v) => v * o.near) : cam.ride; f.near = o ? o.near * cam.pass.w : cam.pass.w; f.fov = fov;
    f.view = m4.lookAt(eye, look, [0, 1, 0], o?.roll || 0); f.proj = m4.perspective(fov * RAD, asp, 0.05, 6000); f.viewProj = m4.mul(f.proj, f.view);
  }
  const sync = () => { cam = F.cam; inst = F.inst; now = F.now; hour.k = lateAt(now.clock); view(); };
  return S;
}

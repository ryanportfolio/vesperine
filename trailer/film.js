// Flies the evening in one take and draws it. Played from the start, every frame is exact. A jump starts a fresh flight
// at that place on the evening, so it is a close view of the moment, not the same frame to the pixel.
import { createSite, tempoAt } from './site.js'; import { createInk } from './ink.js';
import { SHOTS, TOTAL, FPS, W0, LEAD, BORN, LEAVE, linger, pace, look, closing, flock, rise, swing, lookUp, follow, lamps, filmAt, hand, overlay } from './cut.js';
export { SHOTS, TOTAL, FPS };
const TICK = 1 / 60;
export async function createFilm(canvas, W) {
  const H = Math.round((W * 9) / 16), glc = Object.assign(document.createElement('canvas'), { width: W, height: H }), gl = glc.getContext('webgl2', { antialias: false, alpha: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  canvas.width = W; canvas.height = H; const c = canvas.getContext('2d', { alpha: false }), z = W / W0;
  document.fonts.add(await new FontFace('Mona Sans', `url(${new URL('/site/fonts/mona-sans.woff2', location)})`, { weight: '200 900', stretch: '75% 125%' }).load());
  const S = await createSite(gl, { w: W, h: H }), ink = await createInk(gl, S, { w: W, h: H }), P = (i) => S.project(i, []); let tick = -1, drawn = -1; // drawn: the film frame on the canvas. A faster screen asks for it more than once; drawing it again would start from lamps that have already been moved
 
  const draw = {}; for (const name of ['brand', 'shore', 'city', 'water', 'floor', 'opening', 'geese', 'whale', 'splash', 'clock']) draw[name] = await (await import(`./${name}.js`)).create(gl, { w: W, h: H, site: S, noise: ink.noise });
  const before = (f) => { let a = f; for (let i = 0; i < 4; i++) a = f - (12 / 60) * tempoAt(a); return Math.max(0, a); }; // where the twelve steps of the run-up begin
  const early = (n) => n < (LEAVE + 4) * 60; // the first seconds after the swarm is let go are flown from the start too: there it still gathers speed
  async function stand(n) { drawn = -1; follow(null); S.take(await S.ready(early(n) ? { born: BORN } : { film: before(filmAt(n / 60)), pre: 12 })); tick = early(n) ? 0 : n; }
  draw.brand({ s: 5, mode: 'close', dot: [0, 0], to: null }); c.setTransform(z, 0, 0, z, 0, 0); c.drawImage(glc, 0, 0, W0, (W0 * 9) / 16); overlay(c, TOTAL - 1); c.getImageData(0, 0, 1, 1); // the closing lettering once, unseen, so that it is ready when it comes
  const film = {
    S, ink, total: TOTAL, shots: SHOTS,
    async frame(t) {
      const n = Math.round(Math.max(0, Math.min(TOTAL, t)) * 60); if (tick < 0 || n < tick || n - tick > 45) await stand(n);
      while (tick < n) { const s = tick / 60; if (s >= LEAD) await S.step(TICK * (s > LEAVE ? pace(S.now.clock) : linger(s)), s > LEAVE ? S.FILM.end : S.FILM.home - 1, hand(s)); tick++; follow(S); }
      if (n === drawn) return; drawn = n;
      S.shoot(...((n / 60 > LEAVE && flock(S.now.clock, S)) || (n / 60 > LEAVE && (rise(S.now.clock, S) || swing(S.now.clock, S) || lookUp(S.now.clock, S))) || closing(n / 60, S))); const L = look(S.now.clock, n / 60, Math.floor(n / 5), S.now); L.waterY = ink.horizon(); lamps(n / 60, S); for (const [name, o] of L.draws) draw[name].before?.(o); /* a figure may call its own stray lamps home */ ink.print(L); let inked = false; for (const [name, o] of L.draws) { if (!inked && name !== 'shore' && name !== 'city' && name !== 'floor' && name !== 'water') { ink.drone(L); inked = true; } draw[name]({ ...o, wipeX: (o.wipeX || 0) * W, dot: P(S.hero), raw: ink.raw, to: null }); } if (!inked) ink.drone(L);
      c.setTransform(z, 0, 0, z, 0, 0); c.drawImage(glc, 0, 0, W0, (W0 * 9) / 16); overlay(c, n / 60);
    },
  };
  await film.frame(LEAD); await film.frame(LEAD + 0.7); await film.frame(LEAD + 1.4); await film.frame(LEAD + 2.1); await film.frame(LEAD + 2.7); await film.frame(LEAD + 3.2); // the flower opens once, unseen: the first time costs the graphics card a tenth of a second
  await stand(0); await new Promise((r) => setTimeout(r, 1200)); // the flight prepares its later figures now, not while the film plays
  return film;
}

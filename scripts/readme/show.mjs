// Runs the page's own code without a browser and hands out where each drone is.
// opening(n): the first 11 seconds, second by second. evening(n): the show after the first scroll.
import { readFileSync } from 'node:fs';
import * as show from '../../site/js/show.js';
import { createRoute } from '../../site/js/route.js';
import { STRIDE } from '../../site/js/layout.js';

const bytes = (n) => { const b = readFileSync(new URL(`../../site/data/show-${n}.bin`, import.meta.url)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
export const FILM = show.FILM, COME = show.COME;

export function opening(n) {
  const name = show.word(show.unpack(bytes(n), n), n), hero = name.tint.findIndex((v, i) => i % 3 === 0 && Math.abs(v - show.AMBER[0]) < 1e-6 && Math.abs(name.tint[i + 1] - show.AMBER[1]) < 1e-6 && Math.abs(name.tint[i + 2] - show.AMBER[2]) < 1e-6) / 3;
  return { n, hero, word: show.wordCount(n), at(second) { const P = new Float32Array(n * 3), G = new Float32Array(n); name.age = second * COME.rate; /* as engine.js does: flight seconds for the drones of the name, seconds on the clock for the rest */ name.pose(second, 0, P, G); const lamp = show.starLamp(name.age); return { P, G, C: name.tint.slice(), lamp }; } };
}

// Calls look({ t, film, name, inst, now }) for every picture, fps of them a second. inst is the buffer the graphics card gets, STRIDE numbers a drone.
export async function evening(n, look, fps = 50) {
  const out = [], before = { self: globalThis.self, postMessage: globalThis.postMessage };
  globalThis.self = globalThis; globalThis.postMessage = (m) => out.push(m);
  await import('../../site/js/sim.js');
  const send = (data) => { out.length = 0; globalThis.onmessage({ data }); return out[0]; }, route = createRoute(), eye = [0, 4, 2.5], I = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  send({ kind: 'init', n, bin: bytes(n), start: route.film }); let { inst, now } = send({ kind: 'place', film: route.film, eye }); route.play();
  const hero = show.fieldGrid(n).hero; let t = 0; look({ t, inst, now });
  for (let k = 1; now.clock < FILM.end - 0.02; k++) {
    if (k > fps * 200) throw new Error('the evening does not end');
    ({ inst, now } = send({ kind: 'step', dt: 1 / fps, want: route.film, eye, ride: -1, close: 0, beside: -1, near: 0, flare: false, p: null, vp: I, right: [1, 0, 0], up: [0, 1, 0], asp: 1.6, inst })); t = k / fps; look({ t, inst, now });
  }
  Object.assign(globalThis, before); return { seconds: t, hero };
}
export { STRIDE };

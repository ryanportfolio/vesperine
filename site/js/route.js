// The evening plays by itself. The first scroll forward starts it, it runs to the end at cruising speed (TEMPO and tick in show.js), and only a scroll back holds it.
// So nothing is skipped, however fast the wheel turns. The page follows the show, not the other way round.
import { FILM as F, PACE, tripAt, filmOf } from './show.js';

// Where each scene begins, in film seconds: its lamp in the header lights here, and a link to it picks the show up here.
export const SCENES = [['hero', 0], ['one', 34], ['takeoff', F.lift], ['geese', F.out + 19], ['whale', F.turn + 1], ['wind', F.away + 13], ['landing', F.down], ['end', F.end - 9]];
export const HOME = F.home - 1; // the word stands here and waits for the first scroll

export function createRoute() {
  let knots = [], mode = 'wait';
  const line = (x, a, b) => { let i = 0; while (i < knots.length - 2 && x > knots[i + 1][a]) i++; const p = knots[i], q = knots[i + 1]; return p[b] + (q[b] - p[b]) * Math.min(1, Math.max(0, (x - p[a]) / Math.max(1e-6, q[a] - p[a]))); };
  const R = {
    film: HOME, next: null, // film: where the show is heading. next: a jump that is still to be made, in the dark
    get held() { return mode === 'hold'; }, get waiting() { return mode === 'wait'; },
    layout(tops) { knots = SCENES.map(([id, f]) => [id === 'hero' ? tripAt(HOME) : tripAt(f), tops[id]]); },
    yAt: (film) => line(tripAt(film), 0, 1), filmAt: (y) => Math.max(HOME, filmOf(line(y, 1, 0))), begin: (id) => (id === 'hero' ? HOME : SCENES.find((s) => s[0] === id)[1]),
    play() { mode = 'play'; R.film = F.end; },
    // come to rest just ahead, on the same curve on which tick() brakes, so the show never has to fly back to the place
    hold(clock, v) { mode = 'hold'; const s = Math.abs(v), way = (s < PACE.brake * PACE.near ? s * PACE.near : (s * s) / (2 * PACE.brake) + (PACE.brake * PACE.near * PACE.near) / 2) + PACE.soft * s; R.film = Math.max(HOME, filmOf(tripAt(clock) + Math.sign(v) * way)); },
    rest(film) { mode = film <= F.home ? 'wait' : 'hold'; R.film = mode === 'wait' ? HOME : film; },
    go(film) { R.next = film; }, // the engine dims the picture and asks land() where to go on
    land() { const f = R.next; R.next = null; if (f <= F.home) { R.rest(0); return { film: filmOf(tripAt(HOME) + 2.2), to: HOME, v: -1 }; } R.play(); return { film: f, to: F.end, v: 1 }; },
  };
  return R;
}

// Engine side: the picture dims to night, the show moves while nothing can be seen, and the picture comes up again. k: how much light is let through.
export const VEIL = { down: 0.6, up: 0.9 }; // seconds
export function createVeil() {
  const smooth = (x) => x * x * (3 - 2 * x); let x = 1;
  const V = {
    phase: 0, get k() { return Math.pow(smooth(x), 2.2); }, get shut() { return V.phase === 1 || V.phase === 2; }, // 0 open, 1 closing, 2 the show is being moved, 3 opening
    close() { if (V.phase === 0) V.phase = 1; }, open() { V.phase = 3; }, clear() { V.phase = 0; x = 1; },
    step(dt) { if (V.phase === 1) { x = Math.max(0, x - dt / VEIL.down); return x === 0; } if (V.phase === 3 && (x = Math.min(1, x + dt / VEIL.up)) === 1) V.phase = 0; return false; }, // true: dark, time to land
  };
  return V;
}

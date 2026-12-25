// One drone flies twelve metres and back, worked out by the page's flight model in still air. Drawn to scale, a picture every quarter second.
import { createFlight, LIMIT } from '../../site/js/flight.js';
import { MOTOR, LAMP_Y, ROTOR_Y, R_TIP } from '../../site/js/parts/mesh.js';
import { svg, num } from './kit.mjs';

const STAY = 6.5; // seconds from one start to the next
let flown;
export function fly(way) {
  if (flown?.way === way) return flown; const f = createFlight(1), h = 1 / 60, log = []; Object.assign(f.wind, { x: 0, z: 0, gust: 0 }); f.T.set([0, 60, -100]); f.arm[0] = 1; f.place();
  for (let k = 0; k < 120; k++) { f.aim(h, k < 1); f.fly(h); }
  for (let k = 0; k < Math.round(2 * STAY * 60); k++) { const to = k < STAY * 60 ? way : 0; log.push({ t: k * h, x: f.P[0], v: f.V[0], lean: Math.atan2(f.A[0], 9.81 + f.A[1]) }); const jump = f.T[0] !== to; f.T[0] = to; f.aim(h, jump); f.fly(h); }
  const out = log.slice(0, STAY * 60), pick = (g) => out.reduce((a, b) => (g(b) > g(a) ? b : a)); return (flown = { way, log, out, go: pick((p) => p.lean), stop: pick((p) => -p.lean), fast: pick((p) => p.v), rest: out.findLast((p) => Math.abs(p.x - way) > 0.05 || Math.abs(p.v) > 0.05).t });
}
export function lean(theme, narrow) {
  const way = narrow ? 4 : 8, f = fly(way), W = narrow ? 390 : 880, H = narrow ? 170 : 180, side = narrow ? 34 : 40, k = (W - 2 * side) / (way * 1.02), y0 = narrow ? 84 : 92, X = (x) => side + x * k, deg = (p) => Math.abs((p.lean * 180) / Math.PI), mm = k / 1000;
  // from the front: a body, two arms, two rotors, legs; the lamp is the point it turns about
  const y = (v) => num((LAMP_Y - v) * mm, 2), x = (v) => num(v * mm, 2), craft = (lamp) => `<g stroke-linecap="round" fill="none"><path d="M${x(-MOTOR)} ${y(84)}L${x(-38)} ${y(66)}H${x(38)}L${x(MOTOR)} ${y(84)}M${x(-MOTOR)} ${y(100)}V${y(0)}M${x(MOTOR)} ${y(100)}V${y(0)}" stroke-width="${num(13 * mm, 2)}"/><path d="M${x(-34)} ${y(70)}H${x(34)}" stroke-width="${num(44 * mm, 2)}"/><path d="M${x(-MOTOR - R_TIP)} ${y(ROTOR_Y)}H${x(-MOTOR + R_TIP)}M${x(MOTOR - R_TIP)} ${y(ROTOR_Y)}H${x(MOTOR + R_TIP)}" stroke-width="${num(6 * mm, 2)}"/></g><circle r="${num(lamp * mm, 2)}" fill="${theme.amber}" stroke="none"/>`;
  const place = (p) => `translate(${num(X(p.x))} ${y0}) rotate(${num((p.lean * 180) / Math.PI)})`, ghosts = f.out.filter((p, i) => i % 15 === 0 && (i === 0 || Math.abs(p.x - f.out[i - 15].x) > way * 0.03));
  const loop = f.log.filter((_, i) => i % 5 === 0), T = f.log.length / 60, times = [...loop.map((p) => num(p.t / T, 4)), 1].join(';'), all = [...loop, loop[0]], anim = (type, v, more = '') => `<animateTransform attributeName="transform" type="${type}" dur="${num(T)}s" repeatCount="indefinite" keyTimes="${times}" values="${all.map(v).join(';')}"${more}/>`;
  const note = (p, text, dy) => `<text x="${num(Math.max(side, Math.min(W - side, X(p.x))))}" y="${dy}" text-anchor="middle">${text}</text>`;
  const body = `<g stroke="${theme.ink}">${ghosts.map((p) => `<g transform="${place(p)}" opacity="${theme.dark ? 0.42 : 0.36}">${craft(20)}</g>`).join('')}
<g class="live" transform="translate(${num(X(0))} ${y0})">${anim('translate', (p) => `${num(X(p.x))} ${y0}`)}<g>${anim('rotate', (p) => num((p.lean * 180) / Math.PI))}${craft(26)}</g></g><g class="still" transform="${place(f.go)}">${craft(26)}</g></g>
<path d="M${num(X(0))} ${H - 34}H${num(X(way))}M${num(X(0))} ${H - 38}v8M${num(X(way))} ${H - 38}v8" stroke="${theme.rule}" fill="none"/>
<g font-size="12" fill="${theme.mute}">${note(f.go, `leans ${Math.round(deg(f.go))}°`, 24)}${note(f.stop, `leans back ${Math.round(deg(f.stop))}°`, 24)}<text x="${num(X(way / 2))}" y="${H - 14}" text-anchor="middle">${way} m in ${num(f.rest)} s, up to ${num(f.fast.v)} m/s</text></g>`;
  return svg(W, H, `One drone flies ${way} metres, drawn to scale every quarter of a second. It leans ${Math.round(deg(f.go))} degrees into the move, leans back ${Math.round(deg(f.stop))} degrees to brake, and is at rest after ${num(f.rest)} seconds.`,
    '.still{display:none}@media (prefers-reduced-motion:reduce){.live{display:none}.still{display:inline}}', body);
}
export { LIMIT };

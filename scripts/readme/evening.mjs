// The evening after the first scroll: four figures on one scale over one waterline, and how high the drones are at every moment.
// Both come from one run of the page's flight code with all 4,096 drones.
import { evening, FILM, STRIDE } from './show.mjs';
import { svg, lampColour, sort, num } from './kit.mjs';

const N = 4096;
// The film second (show.js) at which each figure is drawn, seen straight from the bank
const FIGURES = [FILM.lift + 48, FILM.geese + 5, FILM.whale + 29, FILM.seed + 24];
let flown;
export async function fly() {
  if (flown) return flown; const pictures = [], high = []; let k = 0, next = 0, top = 0, most = 0, down = 0;
  const { seconds, hero } = await evening(N, ({ t, inst, now }) => {
    if (t >= next - 1e-6) { next += 0.25; const y = new Float32Array(N); for (let i = 0; i < N; i++) y[i] = inst[i * STRIDE + 1]; const s = y.slice().sort(), q = (p) => Math.max(0, s[Math.round((N - 1) * p)]); high.push({ t, low: q(0), q1: q(0.1), mid: q(0.5), q9: q(0.9), top: q(1), hero: Math.max(0, y[1188]), air: now.air }); }
    for (let i = 0; i < N; i++) { const o = i * STRIDE; top = Math.max(top, inst[o + 1]); most = Math.max(most, Math.hypot(inst[o + 12], inst[o + 13], inst[o + 14])); } if (now.air === 0 && t > 20 && !down) down = t;
    if (k < FIGURES.length && now.clock >= FIGURES[k]) { pictures.push({ t, inst: inst.slice() }); k++; }
  });
  if (hero !== 1188) throw new Error('the amber drone has another number now'); return (flown = { seconds, hero, pictures, high, top, most, down });
}

// One figure from the front, k pixels a metre, x0 and y0 where the picture puts metre 0. Lamps of one colour share a path.
function figure(p, theme, k, x0, y0, r) {
  const lit = []; for (let i = 0; i < N; i++) if (i !== flown.hero && p.inst[i * STRIDE + 3] > 0.03) lit.push(i);
  const glow = (i) => Math.pow(Math.min(1, p.inst[i * STRIDE + 3]), theme.dark ? 0.55 : 0.4), rows = lit.map((i) => [8, 9, 10].map((c) => glow(i) * Math.sqrt(Math.min(1, p.inst[i * STRIDE + c])))), Q = 4;
  const paths = sort(rows, 14).map((set) => { const own = set.map((j) => lit[j]).sort((a, b) => p.inst[a * STRIDE + 1] - p.inst[b * STRIDE + 1] || a - b), c = [0, 0, 0]; let g = 0, d = 'M0 0', px = 0, py = 0;
    for (const i of own) { const o = i * STRIDE, w = glow(i); g += w; for (let q = 0; q < 3; q++) c[q] += p.inst[o + 8 + q] * w; const x = Math.round((x0 + p.inst[o] * k) * Q), y = Math.round((y0 - p.inst[o + 1] * k) * Q), dy = y - py; d += `m${x - px}${dy < 0 ? '' : ' '}${dy}h0`; px = x; py = y; }
    return `<path d="${d}" stroke="${lampColour(c, theme)}" opacity="${num(Math.min(1, g / own.length), 2)}"/>`; });
  const h = flown.hero * STRIDE; return { svg: `<g transform="scale(${1 / Q})" fill="none" stroke-width="${num(2 * r * Q)}" stroke-linecap="round">${paths.join('')}</g>`, amber: [x0 + p.inst[h] * k, y0 - p.inst[h + 1] * k], lit: lit.length };
}

const LAY = {
  wide: { W: 880, H: 400, k: 1.08, r: 0.56, x: [98, 346, 548, 618], y: [222, 222, 222, 222], left: 24, right: 856, top: 260, foot: 370, lead: true },
  narrow: { W: 390, H: 590, k: 1.15, r: 0.55, x: [195, 210, 76, 146], y: [74, 280, 440, 440], left: 14, right: 376, top: 478, foot: 560, lead: false },
};
export async function eveningPanel(theme, narrow) {
  const f = await fly(), L = LAY[narrow ? 'narrow' : 'wide'], X = (t) => L.left + ((L.right - L.left) * t) / f.seconds, ceil = 200, Y = (m) => L.foot - ((L.foot - L.top) * m) / ceil, pt = (t, m) => `${num(X(t))} ${num(Y(m))}`;
  const band = (a, b) => 'M' + f.high.map((h) => pt(h.t, h[b])).join('L') + 'L' + f.high.slice().reverse().map((h) => pt(h.t, h[a])).join('L') + 'Z', line = 'M' + f.high.map((h) => pt(h.t, h.hero)).join('L');
  const figs = f.pictures.map((p, i) => figure(p, theme, L.k, L.x[i], L.y[i], L.r)), tone = theme.dark ? '#a5c8ff' : '#33518a', t0 = 44, T = f.seconds / 2; // the dot travels at twice the speed of the show
  const steps = f.high.filter((_, i) => i % 2 === 0), at = f.high.find((h) => h.t >= t0), dur = `dur="${num(T)}s" repeatCount="indefinite"`, spots = [...steps.filter((h) => h.t >= at.t), ...steps.filter((h) => h.t < at.t)]; spots.push(spots[0]);
  // starts with the geese and comes round; at the end of the evening it is on the ground and so is the beginning of its way back to the name
  const keys = spots.map((h, i) => (i === spots.length - 1 ? 1 : ((h.t - at.t + f.seconds) % f.seconds) / f.seconds)).map((v) => num(v, 4)).join(';'), move = (n, v) => `<animate attributeName="${n}" ${dur} keyTimes="${keys}" values="${spots.map(v).join(';')}"/>`;
  const dot = (cls, more) => `<circle class="${cls}" cx="${num(X(at.t))}" cy="${num(Y(at.hero))}" r="4.5" fill="${theme.amber}">${more}</circle>`;
  const ticks = [0, 20, 40, 60, 80].map((t) => `<text x="${num(X(t))}" y="${L.foot + 20}" text-anchor="${t ? 'middle' : 'start'}">${t}${t ? '' : ' s'}</text>`).join(''), highest = f.high.reduce((a, b) => (b.top > a.top ? b : a));
  const lead = L.lead ? f.pictures.map((p) => { const h = f.high.reduce((a, b) => (Math.abs(b.t - p.t) < Math.abs(a.t - p.t) ? b : a)); return `<path d="M${num(X(p.t))} ${num(Y(h.top) - 4)}V${L.y[0] + 14}" stroke="${theme.rule}"/>`; }).join('') : '';
  const body = `${figs.map((g) => g.svg).join('\n')}
${figs.map((g) => `<circle cx="${num(g.amber[0])}" cy="${num(g.amber[1])}" r="${narrow ? 3 : 3.6}" fill="${theme.amber}"/>`).join('')}
${lead}<path d="${band('low', 'top')}" fill="${tone}" opacity="${theme.dark ? 0.16 : 0.12}"/><path d="${band('q1', 'q9')}" fill="${tone}" opacity="${theme.dark ? 0.26 : 0.2}"/>
<path d="M${L.left} ${L.foot}H${L.right}" stroke="${theme.rule}"/><path d="${line}" fill="none" stroke="${theme.amber}" stroke-width="1.6" stroke-linejoin="round"/>
${dot('live', move('cx', (h) => num(X(h.t))) + move('cy', (h) => num(Y(h.hero))))}${dot('still', '')}
<g font-size="12" fill="${theme.mute}">${ticks}<text x="${num(X(highest.t) - 4)}" y="${num(Y(highest.top) - 6)}" text-anchor="end">highest ${Math.round(f.top)} m</text></g>`;
  return svg(L.W, L.H, `Four figures drawn by the drones, seen from the front on one scale: a dome of colour, a flight of geese, a breaching whale and a seed head in the wind. Below, the height of the whole swarm over the ${Math.round(f.seconds)} seconds of the show, with a line for the amber drone, which is a goose's eye, the whale's eye and a seed. The highest drone reaches ${Math.round(f.top)} metres.`,
    '.still{display:none}@media (prefers-reduced-motion:reduce){.live{display:none}.still{display:inline}}', body);
}

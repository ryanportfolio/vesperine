// The top of the page: the first eleven seconds of the show, drawn by the 1,792 drones of the phone version, as one loop.
// Name, lamps out, the amber one alone, flower, moon, ribbon, name. The show then waits for a scroll and draws small pictures round the name;
// the loop goes on at second 44, where that picture is a flower. In between only the drones round the name go dark. The dots are SVG paths whose points move (SMIL), so no script is needed.
import { opening } from './show.mjs';
import { svg, lens, lampColour, sort, smooth, num } from './kit.mjs';

const N = 1792, Q = 4, END = 11.1; // Q: quarter pixels. END: the second at which the name stands
// [loop second, second of the show, light: 1 all, 0 none, 2 only the name]. The name comes first, so the very first picture is a finished one.
const GAP = 4.8, NAME = 44.4, LOOP = GAP + END + 1.7, KEYS = [[0, NAME, 1], [1.3, NAME + 1.3, 1], [2.6, NAME + 2.6, 1], [3.9, NAME + 3.9, 0], [4, 2.45, 0]];
for (const s of [2.5, 2.62, 2.75, 2.9, 3.1, 3.35, 3.7, 4.1, 4.4, 4.7, 5, 5.3, 5.6, 5.9, 6.2, 6.55, 6.9, 7.3, 7.65, 8, 8.35, 8.7, 9.05, 9.4, 9.75, 10.1, 10.5, END]) KEYS.push([s + GAP, s, 1]);
KEYS.push([LOOP - 0.9, END + 0.8, 2], [LOOP - 0.8, NAME - 0.8, 2], [LOOP, NAME, 1]);
const showAt = (t) => { let i = 0; while (i < KEYS.length - 2 && t > KEYS[i + 1][0]) i++; const [a, x] = KEYS[i], [b, y] = KEYS[i + 1]; return x + ((y - x) * (t - a)) / (b - a); }; // the amber lamp's clock
// Where the picture is and how close: [second of the opening, middle, up, focal length]. Slopes as seen from the bank.
const PAN = [[0, 0, 0.19], [2.5, 0, 0.30], [4.2, 0, 0.285], [6.4, -0.02, 0.245], [7.8, -0.02, 0.255], [9.4, 0, 0.33], [END + 0.8, 0, 0.345], [NAME - 0.8, 0, 0.375], [NAME, 0, 0.385]], frame = (W, H, r, k) => ({ W, H, r, K: PAN.map(([s, x, y]) => [s, x, y, k]) }), FRAME = { wide: frame(880, 440, [1.35, 2.05], 780), narrow: frame(390, 370, [1.1, 1.6], 650) };
const at = (K, s) => { let i = 0; while (i < K.length - 2 && s > K[i + 1][0]) i++; const a = K[i], b = K[i + 1], k = smooth((s - a[0]) / (b[0] - a[0])); return [1, 2, 3].map((c) => a[c] + (b[c] - a[c]) * k); };
const EYE = [0, 3.7, 4.5];

let flown; // the same flight for all four pictures
function fly() {
  if (flown) return flown; const show = opening(N), frames = KEYS.map(([, s, on]) => { const f = show.at(s); if (!on) f.G.fill(0); if (on === 2) f.G.fill(0, show.word); return f; });
  const others = Array.from({ length: N }, (_, i) => i).filter((i) => i !== show.hero), light = (f, i) => Math.pow(Math.min(1.5, f.G[i]) / 1.5, 0.55);
  // drones that are lit alike all the way share one path, for a path has one colour
  const rows = others.map((i) => frames.flatMap((f) => { const g = light(f, i); return [0, 1, 2].map((c) => g * Math.pow(f.C[i * 3 + c], 0.5)); }));
  const sets = sort(rows, 60).map((set) => set.map((k) => others[k]));
  for (const set of sets) set.sort((a, b) => frames[0].P[a * 3] - frames[0].P[b * 3]); // neighbours in the word follow each other: shorter numbers
  return (flown = { show, frames, sets, light });
}

export function hero(theme, narrow) {
  const { show, frames, sets, light } = fly(), { W, H, r, K } = FRAME[narrow ? 'narrow' : 'wide'], eyeAt = (s) => { const [x, y, k] = at(K, s); return lens(EYE, [EYE[0] + x * 100, EYE[1] + y * 100, EYE[2] - 100], k, W / 2, H / 2); };
  const times = KEYS.map(([t]) => num(t / LOOP, 4)).join(';'); let dots = 0;
  const line = (set, f, see) => { let d = '', px = 0, py = 0; for (const i of set) { const p = see(f.P[i * 3], f.P[i * 3 + 1], f.P[i * 3 + 2]), out = p[2] < 1, x = out ? -400 * Q : Math.round(Math.max(-400, Math.min(W + 400, p[0])) * Q), y = out ? -400 * Q : Math.round(Math.max(-400, Math.min(H + 400, p[1])) * Q), dy = y - py; d += `m${x - px}${dy < 0 ? '' : ' '}${dy}h0`; px = x; py = y; } return d; };
  const sees = KEYS.map(([, s]) => eyeAt(s)), run = (name, v) => `<animate attributeName="${name}" dur="${num(LOOP)}s" repeatCount="indefinite" keyTimes="${times}" values="${v.join(';')}"/>`;
  const groups = sets.map((set) => {
    dots += set.length; const mean = frames.map((f) => { let g = 0; const c = [0, 0, 0]; for (const i of set) { const l = light(f, i); g += l; for (let q = 0; q < 3; q++) c[q] += f.C[i * 3 + q] * (l + 1e-3); } return [g / set.length, c]; });
    const hues = mean.map(([, c]) => lampColour(c, theme)); mean.forEach(([g], k) => { if (g < 0.01) hues[k] = hues.find((_, j) => j > k && mean[j][0] >= 0.01) || hues[0]; }); const lum = mean.map(([g]) => num(Math.min(1, g * (theme.dark ? 1.12 : 1.25)), 2)), d = frames.map((f, k) => line(set, f, sees[k]));
    return `<path d="M0 0${d[0]}" stroke="${hues[0]}" opacity="${lum[0]}">${run('d', d.map((v) => 'M0 0' + v))}${run('stroke', hues)}${run('opacity', lum)}</path>`;
  });
  // the amber one: its own way, close to the bank at first, so it is large there
  const way = []; for (let k = 0; k <= 68; k++) { const t = (LOOP * k) / 68; way.push([t, t >= GAP && t <= GAP + END ? t - GAP : showAt(t)]); }
  const h = show.hero * 3, spot = (s) => { const f = show.at(s), p = eyeAt(s)(f.P[h], f.P[h + 1], f.P[h + 2]); return [p[0], p[1], narrow ? Math.max(2.3, Math.min(5, 26 / Math.sqrt(p[2]))) : Math.max(2.8, Math.min(6.5, 34 / Math.sqrt(p[2]))), Math.min(1, 0.25 + 0.5 * f.lamp)]; };
  const from = spot(NAME + 2.2), to = spot(0), star = way.map(([t, s]) => { if (t >= GAP) return spot(s); if (t < 2.2) return spot(s); const x = smooth((t - 2.2) / (GAP - 2.2)); return from.map((v, c) => v + (to[c] - v) * x + (c === 0 ? -30 * Math.sin(Math.PI * x) : 0)).map((v, c) => (c === 3 ? Math.max(0.75, v) : v)); });
  const starTimes = way.map(([t]) => num(t / LOOP, 4)).join(';'), runs = (name, c, d) => `<animate attributeName="${name}" dur="${num(LOOP)}s" repeatCount="indefinite" keyTimes="${starTimes}" values="${star.map((p) => num(typeof c === 'function' ? c(p) : p[c], d)).join(';')}"/>`, [x, y, big] = star[0];
  const amber = `<circle cx="${num(x)}" cy="${num(y)}" r="${num(big * 4)}" fill="url(#a)">${runs('cx', 0, 1)}${runs('cy', 1, 1)}${runs('r', (p) => p[2] * 4 * (0.6 + 0.5 * p[3]), 1)}</circle><circle cx="${num(x)}" cy="${num(y)}" r="${num(big)}" fill="${theme.amber}">${runs('cx', 0, 1)}${runs('cy', 1, 1)}${runs('r', 2, 2)}</circle>`;
  const still = sets.map((set) => set.length).reduce((a, b) => a + b, 1); if (still !== N || dots + 1 !== N) throw new Error(`the top picture has ${still} drones, not ${N}`);
  const calm = sets.map((_, k) => groups[k].replace(/<animate[^>]*\/>/g, '')).join(''), rest = `<circle cx="${num(x)}" cy="${num(y)}" r="${num(big)}" fill="${theme.amber}"/>`;
  // a dot is a little larger while the figure is close, and at night each has a faint glow: the same paths once more, wider
  const size = KEYS.map(([, s]) => { const k = s > 11 ? 0 : 1 - smooth((s - 8.6) / 2); return 2 * Q * (r[0] + (r[1] - r[0]) * k); }), pens = theme.dark ? [[2.5, 0.14], [1, 1]] : [[1, 1]];
  const wrap = (cls, paths, lamp) => `<g class="${cls}"><defs><g id="${cls}">${paths}</g></defs><g transform="scale(${1 / Q})" fill="none" stroke-linecap="round">${pens.map(([w, o]) => `<use href="#${cls}" stroke-width="${num(size[0] * w)}" opacity="${o}">${cls === 'live' ? run('stroke-width', size.map((v) => num(v * w))) : ''}</use>`).join('')}</g>${lamp}</g>`;
  return svg(W, H, `${N.toLocaleString('en')} drones open as a flower of light, gather into a crescent moon with one amber drone as its evening star, run out into a ribbon and write the name Vesperine. The amber drone is the dot of the i.`,
    '.still{display:none}@media (prefers-reduced-motion:reduce){.live{display:none}.still{display:inline}}',
    `<radialGradient id="a"><stop offset="0" stop-color="${theme.amber}" stop-opacity="${theme.dark ? 0.6 : 0.35}"/><stop offset=".4" stop-color="${theme.amber}" stop-opacity="${theme.dark ? 0.16 : 0.1}"/><stop offset="1" stop-color="${theme.amber}" stop-opacity="0"/></radialGradient>\n${wrap('live', groups.join('\n'), amber)}\n${wrap('still', calm, rest)}`);
}

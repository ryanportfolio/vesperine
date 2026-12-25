// Plans one leg again in finished show data: from the crown, the last picture of the takeoff, to the geese. It works out
// who flies to which bird and when each bird wheels round into its place; site/js/depart.js flies it.
//
// A drone that takes over another one's place in the geese also takes over the rest of its evening: whale, seedhead and
// landing. So the flights after the geese stay as they were, only flown by other drones. The word and the way home do not change.
//
// tools/bake.html runs it at the end of every bake, `node tools/bake.mjs --replan` runs it alone.
import { fieldGrid, unpack, SPAN, REST, LONG } from '../site/js/show.js';
import { createDusk, DUSK } from '../site/js/dusk.js';
import { skein, order, facing } from '../site/js/depart.js';
import { assign } from '../site/js/parts/match.js';
import { build as buildGeese } from '../site/js/parts/geese.js';

const FIGURES = ['name', 'geese', 'whale', 'seedhead', 'field']; // the order of the maps and times in the file, see bake.html
const EYE = [0, 3, 10]; // where the visitor stands; the places do not depend on it

// buf: ArrayBuffer with the bytes of show-<n>.bin. Returns the new bytes and a line for the log.
export function replan(buf, n) {
  const field = fieldGrid(n), hero = field.hero, old = unpack(buf.slice(0), n), geese = buildGeese(n, 1);
  const crown = new Float32Array(n * 3), birds = new Float32Array(n * 3), gains = new Float32Array(n), tint = new Float32Array(n * 3);

  // Everybody's place at the end of the takeoff. The same numbers as in createShow, site/js/show.js: a little chance for each drone.
  const chance = new Float32Array(n); for (let i = 0; i < n; i++) { const s = Math.sin(i * 127.1 + 3.7) * 43758.5453; chance[i] = s - Math.floor(s); }
  createDusk(n, field.cols, field.rows, field.xyz, hero, chance)(crown, gains, tint, DUSK.end, 0, 1, REST);
  geese.pose(0, SPAN.geese[0], birds, gains, EYE);

  // The way from the middle of the crown to the middle of the flock, and every place seen from its own middle. The birds
  // are taken in the order in which they fly out, each one turned to face the way it goes.
  const middle = [0, 0, 0]; for (let i = 0; i < n * 3; i++) middle[i % 3] += crown[i] / n;
  const way = skein(geese).map((x, c) => x - middle[c]), out = order(geese);
  const seat = old.perms.geese[hero]; // the amber drone is the eye of a goose and keeps its place
  const drones = [], slots = []; for (let i = 0; i < n; i++) { if (i !== hero) drones.push(i); if (i !== seat) slots.push(i); }
  const from = new Float32Array(drones.length * 3), to = new Float32Array(slots.length * 3);
  drones.forEach((i, k) => { for (let c = 0; c < 3; c++) from[k * 3 + c] = crown[i * 3 + c] - middle[c]; });
  slots.forEach((s, k) => {
    const bird = geese.bird[s], frame = geese.debug[bird].m, turn = facing(frame, way), cos = Math.cos(turn), sin = Math.sin(turn);
    const x = birds[s * 3] - frame[9], y = birds[s * 3 + 1] - frame[10], z = birds[s * 3 + 2] - frame[11]; // from the middle of the bird
    to.set([out[bird][0] + x * cos + z * sin, out[bird][1] + y, out[bird][2] + z * cos - x * sin], k * 3);
  });
  const map = assign(from, to), slot = new Uint16Array(n);
  slot[hero] = seat; drones.forEach((i, k) => { slot[i] = slots[map[k]]; });

  // The bird in front wheels first, the last one last: 0 to 1.
  const ahead = geese.debug.map(({ m }) => m[9] * m[0] + m[11] * m[2]), first = Math.max(...ahead), last = Math.min(...ahead);
  const late = ahead.map((x) => (first - x) / (first - last));

  const before = new Uint16Array(n); old.perms.geese.forEach((s, i) => { before[s] = i; }); // who had this place in the geese until now
  const wide = new Int16Array(buf.slice(0, n * 16)), narrow = new Uint8Array(buf.slice(n * 16));
  for (let k = 1; k < 5; k++) for (let i = 0; i < n; i++) {
    const was = before[slot[i]];
    wide[n * (3 + k) + i] = k === 1 ? slot[i] : old.perms[FIGURES[k]][was];
    narrow[n * (1 + k) + i] = Math.round((k === 1 ? late[geese.bird[slot[i]]] : old.delays[FIGURES[k]][was]) * 255);
  }
  const data = new Uint8Array(buf.byteLength); data.set(new Uint8Array(wide.buffer)); data.set(narrow, wide.byteLength);
  return { data, log: `crown to geese: ${geese.birds} birds, ${Math.hypot(...way).toFixed(0)} m in ${LONG.out} s` };
}

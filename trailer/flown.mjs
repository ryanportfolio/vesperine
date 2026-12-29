// Flies the film once from the start and writes down which film second every moment really shows (flown.js), so that a jump
// in the player lands on the same moment as unbroken playback. Run again after any change to `pace`, `linger` or LEAVE in cut.js.
// Needs trailer/serve.mjs running and playwright-core: PLAYWRIGHT=<path to its index.mjs> node trailer/flown.mjs
import { writeFileSync } from 'node:fs'; import { pathToFileURL } from 'node:url';
const { chromium } = await import(process.env.PLAYWRIGHT ? pathToFileURL(process.env.PLAYWRIGHT).href : 'playwright-core');
const b = await chromium.launch({ channel: 'chrome', headless: false, args: ['--window-position=-2400,-2400', '--mute-audio', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding'] });
try {
  const p = await b.newPage(); await p.goto('http://127.0.0.1:8391/trailer/index.html?w=640'); await p.waitForFunction('window.ready||window.err', null, { timeout: 60000 }); const err = await p.evaluate('window.err||""'); if (err) throw new Error(err);
  const o = await p.evaluate(async () => { const o = []; for (let n = 0; n <= Math.round(film.total * 60); n += 10) { await film.frame(n / 60); o.push(+(film.S.now?.clock ?? 0).toFixed(3)); } return o; });
  writeFileSync(new URL('./flown.js', import.meta.url), `// Written by flown.mjs: the film second shown at every sixth of a second of the trailer.\nexport const FLOWN = [${o.join(', ')}];\n`); console.log(o.length, 'marks, last', o.at(-1));
} finally { await b.close(); }

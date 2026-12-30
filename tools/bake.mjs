// Works out site/data/show-4096.bin and show-1792.bin: where every drone stands in the word, which drone flies to
// which place in each figure, and when it leaves. Run it again after a change to a figure, the field or the word.
//
//   npm i --no-save playwright-core@latest     once; it drives the Chrome that is already installed. Not needed on a PC with the
//                                              shared test Chrome (~/.claude/scripts/shared-browser), which it uses when it is there
//   node tools/bake.mjs                        writes to .tmp/bake/ and compares with site/data/
//   node tools/bake.mjs --write                writes to site/data/ too
//   node tools/bake.mjs '{"text":"Good night"}'   other settings for both shows, see WORD below
//   node tools/bake.mjs --replan               only the flight from the takeoff to the geese, planned again: enough after a change to dusk.js or
//                                              depart.js. Needs no browser. With --write it goes into site/data/ too
//
// The word is written in Mea Culpa by Robert Leuschke. The font and its licence are in tools/fonts/.
// The font is drawn by the browser, so another Chrome version can move single lights by a little.
//
// A full bake does not give the files in site/data/ back. They were made before ring() in site/js/show.js changed, which is
// where the bake takes the loose drones around the word to be. Seen with Chrome 159 on Windows: every light of the letters
// and everything from the geese on is the same. All loose places are others (1393 in the large show, 609 in the small one,
// up to 87 m from the nearest old one), every drone has another place in the word, and nearly all leave it at another time.
// With the ring() of before, the bake gives the same bytes. --replan gives the same bytes as it is.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { wordCount } from '../site/js/show.js';
import { serve } from './serve.mjs';

// The word: width in metres, its centre in metres (x, y up, z away from the bank is negative), extra space between letters
// in ems, the stroke width in metres below which a stroke is a single line of lights, and the place of the amber drone,
// which becomes the dot of the i. The seat has to be the `name` number in SEATS, site/js/show.js. null leaves the dot alone.
const WORD = { text: 'Vesperine', width: 215, center: [0, 78, -300], tracking: 0, thin: 1.75, seat: 265 };
const PHONE = { width: 172, center: [0, 82, -300], seat: 175 }; // the small show: a narrower word for a tall screen
const SHOWS = [[4096, WORD], [1792, { ...WORD, ...PHONE }]];

const args = process.argv.slice(2), write = args.includes('--write'), only = args.includes('--replan'), custom = JSON.parse(args.find((a) => a.startsWith('{')) || '{}');
const root = fileURLToPath(new URL('..', import.meta.url)), out = new URL('../.tmp/bake/', import.meta.url), data = new URL('../site/data/', import.meta.url);

// What differs between two files of the same show, in the terms of the layout described in bake.html.
function compare(a, b, n) {
  if (a.equals(b)) return 'same bytes as site/data';
  if (a.length !== b.length) return `${a.length} bytes, site/data has ${b.length}`;
  // The order of the places may change too, so each is held against the nearest one in the other file.
  const place = (f, i, k) => f.readInt16LE(i * 6 + k * 2) / 100;
  const m = wordCount(n), moved = [0, 0], far = [0, 0]; let bytes = 0; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) bytes++;
  for (let i = 0; i < n; i++) {
    const x = place(a, i, 0), y = place(a, i, 1), z = place(a, i, 2); let d = Infinity;
    for (let j = 0; j < n && d; j++) d = Math.min(d, Math.hypot(x - place(b, j, 0), y - place(b, j, 1), z - place(b, j, 2)));
    const loose = i < m ? 0 : 1; if (d) moved[loose]++; far[loose] = Math.max(far[loose], d);
  }
  const maps = ['name', 'geese', 'whale', 'seedhead', 'field'].map((name, k) => { let c = 0; for (let i = 0; i < n; i++) if (a.readInt16LE((n * (3 + k) + i) * 2) !== b.readInt16LE((n * (3 + k) + i) * 2)) c++; return `${name} ${c}`; });
  const late = ['home', 'geese', 'whale', 'seedhead', 'field'].map((name, k) => { let c = 0; for (let i = 0; i < n; i++) if (a[n * (17 + k) + i] !== b[n * (17 + k) + i]) c++; return `${name} ${c}`; });
  return `${bytes} of ${a.length} bytes differ from site/data\n  places with no light there before: ${moved[0]} of ${m} in the letters, at most ${far[0].toFixed(2)} m from the nearest one, and ${moved[1]} of ${n - m} loose ones, at most ${far[1].toFixed(2)} m\n  drones with another slot: ${maps.join(', ')}\n  drones with another departure time: ${late.join(', ')}`;
}

mkdirSync(out, { recursive: true });
function save(n, bytes, log) {
  const name = `show-${n}.bin`;
  console.log(`\n${name}\n  ${log.join('\n  ')}\n  ${compare(bytes, readFileSync(new URL(name, data)), n)}`);
  writeFileSync(new URL(name, out), bytes);
  if (write) writeFileSync(new URL(name, data), bytes);
}
if (only) await planAgain(); else await bakeAll();
console.log(`\nWritten to .tmp/bake/${write ? ' and site/data/' : ''}`);

async function planAgain() { // no font, so no browser
  const { replan } = await import('./replan-geese.mjs');
  for (const [n] of SHOWS) { const now = Uint8Array.from(readFileSync(new URL(`show-${n}.bin`, data))), made = replan(now.buffer, n); save(n, Buffer.from(made.data), [made.log]); }
}

async function bakeAll() {
  const shared = join(homedir(), '.claude/scripts/shared-browser/shared-browser.mjs');
  let chromium;
  try { ({ chromium } = await import(existsSync(shared) ? pathToFileURL(shared).href : 'playwright-core').catch(() => import('playwright-core'))); } catch { console.error('playwright-core is missing. Run: npm i --no-save playwright-core@latest'); process.exit(1); }

  const { server, url } = await serve(root, Number(process.env.PORT || 0)); // 0: any free port
  let browser;
  try {
    browser = await chromium.launch({ channel: 'chrome', headless: false, args: ['--window-position=-2400,-2400', '--mute-audio'] });
    const page = await browser.newPage(), errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(url + 'tools/bake.html');
    await page.waitForFunction('window.ready', null, { timeout: 20000 }).catch((e) => { throw new Error(errors.join('\n') || e.message); });
    console.log(`Chrome ${browser.version()}`);
    for (const [n, word] of SHOWS) {
      const made = await page.evaluate(([n, word]) => window.bake(n, word), [n, { ...word, ...custom }]);
      save(n, Buffer.from(made.data, 'base64'), made.log);
    }
  } finally { await browser?.close(); server.close(); }
}

// Works out site/data/show-4096.bin and show-1792.bin: where every drone stands in the word, which drone flies to
// which place in each figure, and when it leaves. Run it again after a change to a figure, the field or the word.
//
//   npm i --no-save playwright-core@latest     once; it drives the Chrome that is already installed
//   node tools/bake.mjs                        writes to .tmp/bake/ and compares with site/data/
//   node tools/bake.mjs --write                writes to site/data/ too
//   node tools/bake.mjs '{"text":"Good night"}'   other settings for both shows, see WORD below
//
// The font is drawn by the browser, so another Chrome version can move single lights by a little.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';

// The word: weight and stretch of the font, width in metres, its centre in metres (x, y up, z away from the bank is
// negative), extra space between letters in ems, and the stroke width in metres below which a stroke is a single line of lights.
const WORD = { text: 'Vesperine', weight: 320, stretch: 'expanded', width: 250, center: [0, 74, -300], tracking: 0, thin: 1.75 };
const PHONE = { width: 172, weight: 400, center: [0, 80, -300] }; // the small show: a narrower, heavier word for a tall screen
const SHOWS = [[4096, WORD], [1792, { ...WORD, ...PHONE }]];

const args = process.argv.slice(2), write = args.includes('--write'), custom = JSON.parse(args.find((a) => a.startsWith('{')) || '{}');
const root = fileURLToPath(new URL('..', import.meta.url)), out = new URL('../.tmp/bake/', import.meta.url), data = new URL('../site/data/', import.meta.url);

// What differs between two files of the same show, in the terms of the layout described in bake.html.
function compare(a, b, n) {
  if (a.equals(b)) return 'same bytes as site/data';
  if (a.length !== b.length) return `${a.length} bytes, site/data has ${b.length}`;
  // The order of the places may change too, so each is held against the nearest one in the other file.
  const place = (f, i, k) => f.readInt16LE(i * 6 + k * 2) / 100;
  let bytes = 0, moved = 0, far = 0; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) bytes++;
  for (let i = 0; i < n; i++) {
    const x = place(a, i, 0), y = place(a, i, 1), z = place(a, i, 2); let d = Infinity;
    for (let j = 0; j < n && d; j++) d = Math.min(d, Math.hypot(x - place(b, j, 0), y - place(b, j, 1), z - place(b, j, 2)));
    if (d) moved++; far = Math.max(far, d);
  }
  const maps = ['name', 'geese', 'whale', 'seedhead', 'field'].map((name, k) => { let c = 0; for (let i = 0; i < n; i++) if (a.readInt16LE((n * (3 + k) + i) * 2) !== b.readInt16LE((n * (3 + k) + i) * 2)) c++; return `${name} ${c}`; });
  return `${bytes} of ${a.length} bytes differ from site/data\n  places with no light there before: ${moved} of ${n}, at most ${far.toFixed(2)} m from the nearest one\n  drones with another slot: ${maps.join(', ')}`;
}

let chromium;
try { ({ chromium } = await import('playwright-core')); } catch { console.error('playwright-core is missing. Run: npm i --no-save playwright-core@latest'); process.exit(1); }

const { server, url } = await serve(root, Number(process.env.PORT || 0)); // 0: any free port
let browser;
try {
  browser = await chromium.launch({ channel: 'chrome', headless: false, args: ['--window-position=-2400,-2400', '--mute-audio'] });
  const page = await browser.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(url + 'tools/bake.html');
  await page.waitForFunction('window.ready', null, { timeout: 20000 }).catch((e) => { throw new Error(errors.join('\n') || e.message); });
  console.log(`Chrome ${browser.version()}`);
  mkdirSync(out, { recursive: true });
  for (const [n, word] of SHOWS) {
    const made = await page.evaluate(([n, word]) => window.bake(n, word), [n, { ...word, ...custom }]), bytes = Buffer.from(made.data, 'base64'), name = `show-${n}.bin`;
    console.log(`\n${name}\n  ${made.log.join('\n  ')}\n  ${compare(bytes, readFileSync(new URL(name, data)), n)}`);
    writeFileSync(new URL(name, out), bytes);
    if (write) writeFileSync(new URL(name, data), bytes);
  }
  console.log(`\nWritten to .tmp/bake/${write ? ' and site/data/' : ''}`);
} finally { await browser?.close(); server.close(); }

// Copies the page into site/ from another folder, and removes what that folder no longer has.
//   node tools/sync.mjs <folder with index.html>
import { existsSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, extname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const from = resolve(process.argv[2] || ''), to = fileURLToPath(new URL('../site', import.meta.url));
if (!process.argv[2] || !existsSync(join(from, 'index.html'))) { console.error('usage: node tools/sync.mjs <folder with index.html>'); process.exit(1); }
if (from === to || from.startsWith(to + sep) || to.startsWith(from + sep)) { console.error('the source and site/ must be separate folders'); process.exit(1); }

const TEXT = new Set(['.html', '.css', '.js', '.mjs', '.svg', '.txt', '.json']);
const list = (dir) => existsSync(dir) ? readdirSync(dir, { recursive: true }).map((f) => join(dir, f)).filter((f) => statSync(f).isFile()).map((f) => relative(dir, f)) : [];
const files = list(from), old = list(to);

for (const f of old) if (!files.includes(f)) { rmSync(join(to, f)); console.log('removed', f); }
let changed = 0;
for (const f of files) {
  const target = join(to, f); let data = readFileSync(join(from, f));
  if (TEXT.has(extname(f))) data = Buffer.from(data.toString('utf8').replace(/\r\n/g, '\n')); // one line ending everywhere
  if (existsSync(target) && readFileSync(target).equals(data)) continue;
  mkdirSync(dirname(target), { recursive: true }); writeFileSync(target, data); changed++; console.log(old.includes(f) ? 'changed' : 'added', f);
}
console.log(`${files.length} files, ${changed} written`);

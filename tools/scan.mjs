// Looks for things that must not become public: home folder paths, tokens and keys, .env files, private email
// addresses, and any word from a private list. Exits 1 when it finds one.
//
//   node tools/scan.mjs              every file git would publish: tracked, and new ones that are not ignored
//   node tools/scan.mjs --history    also every version of every file, commit, tag and branch name in the history
//
// The private list is .tmp/private-words.txt, one word a line, upper and lower case alike. Git ignores it, so it never
// leaves this computer; without it the other checks still run.
// Binary files are read byte by byte as latin1, so metadata in images is seen. The compressed part of a woff2 font is
// unpacked first. Text packed inside other formats (a zip, a compressed PNG text block) is not.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, lstatSync, readlinkSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { brotliDecompressSync } from 'node:zlib';

const root = fileURLToPath(new URL('..', import.meta.url));
const git = (args, input) => execFileSync('git', args, { cwd: root, input, maxBuffer: 2 ** 31 - 1, stdio: ['pipe', 'pipe', 'inherit'] });
const lines = (args, by = '\n') => git(args).toString('utf8').split(by).filter(Boolean);

const list = join(root, '.tmp/private-words.txt');
const words = existsSync(list) ? readFileSync(list, 'utf8').split(/\r?\n/).map((w) => w.trim()).filter(Boolean) : [];

// [what it is, pattern, true when the value itself must stay out of the log]
const RULES = [
  ['home path', /[A-Za-z]:[\\/]+Users[\\/]+[^\\/\s"'<>|]*/gi],
  ['home path', /(?<![\w.])(?:\/mnt|\/cygdrive)?\/[a-z]\/Users\/[\w.-]*/gi],
  ['home path', /(?<![\w.])\/(?:home|Users)\/[\w.-]+/g],
  ['home path', /\b[A-Za-z]--Users-[\w-]+/g],
  ['GitHub token', /gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}/g, true],
  ['API key', /(?<![A-Za-z0-9])sk-[A-Za-z0-9_-]{20,}/g, true],
  ['AWS key', /(?<![A-Za-z0-9])A(?:KIA|SIA)[A-Z0-9]{16}(?![A-Za-z0-9])/g, true],
  ['Slack token', /xox[a-z]-[A-Za-z0-9-]{10,}/g, true],
  ['Google key', /AIza[A-Za-z0-9_-]{35}/g, true],
  ['private key', /-----BEGIN [A-Z ]*PRIVATE KEY/g],
  ['email', /[A-Za-z0-9._%+[\]-]+@[A-Za-z0-9](?:[A-Za-z0-9-]*\.)+[A-Za-z]{2,}/g],
  ...words.map((w) => ['private word', new RegExp(w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi')]),
];

// GitHub's no-reply addresses are fine: a person's, and the one it puts on the merge commits it makes itself.
// Font licences name their authors, and that notice has to stay. git@host:path is a clone address.
const mailOk = (mail, path) => /@users\.noreply\.github\.com$/i.test(mail) || ['noreply@github.com', 'noreply@anthropic.com'].includes(mail) || /^git@/.test(mail) || /(^|[\\/-])OFL[^\\/]*\.txt$/i.test(path);

const found = new Map(); // one line for each place
// Returns what it saw, so that a second reading of the same bytes (seen) does not report it twice.
function look(text, path, where, unit = 'line', seen = new Set()) {
  const now = new Set();
  for (const [what, pattern, secret] of RULES) for (const m of text.matchAll(pattern)) {
    if (what === 'email' && mailOk(m[0], path)) continue;
    const shown = secret ? m[0].slice(0, 6) + '...' : m[0].slice(0, 80), key = what + shown; now.add(key); if (seen.has(key)) continue;
    const place = unit === 'none' ? '' : unit === 'byte' ? `:byte ${m.index}` : `:${text.slice(0, m.index).split('\n').length}`;
    const line = `${where}${path}${place}  ${what}: ${shown}`; found.set(line, line);
  }
  return now;
}

// The tables of a woff2 font are one brotli stream after a directory of variable length (W3C WOFF 2.0, section 4).
function unpackWoff2(b) {
  const tables = b.readUInt16BE(12), size = b.readUInt32BE(20); let p = 48;
  const number = () => { for (let i = 0; i < 5; i++) if (b[p++] < 128) break; };
  for (let i = 0; i < tables; i++) {
    const flags = b[p++], id = flags & 63, version = flags >> 6, tag = id === 63 ? b.toString('latin1', p, (p += 4)) : id;
    const outlines = tag === 10 || tag === 11 || tag === 'glyf' || tag === 'loca';
    number(); if (outlines ? version === 0 : version) number(); // the second length is there for transformed tables only
  }
  const parts = [brotliDecompressSync(b.subarray(p, p + size))], meta = b.readUInt32BE(28), length = b.readUInt32BE(32);
  if (meta) parts.push(brotliDecompressSync(b.subarray(meta, meta + length)));
  return Buffer.concat(parts);
}

function lookIn(bytes, path, where) {
  const binary = bytes.includes(0), wide = (text, label, seen) => look(text.replaceAll('\0', ''), path, `${where}(${label}) `, 'none', seen);
  const plain = bytes.toString('latin1'), seen = look(plain, path, where, binary ? 'byte' : 'line');
  if (binary) wide(plain, 'as UTF-16', seen);
  if (bytes.toString('latin1', 0, 4) === 'wOF2') {
    let font; try { font = unpackWoff2(bytes).toString('latin1'); } catch (e) { found.set(where + path, `${where}${path}  font could not be unpacked: ${e.message}`); return; }
    wide(font, 'unpacked, as UTF-16', look(font, path, `${where}(unpacked) `, 'none'));
  }
}

function lookAtName(path, where) {
  if (/(^|\/)\.env(\.[^/]*)?$/i.test(path)) found.set(`${where}${path} env`, `${where}${path}  .env file`);
  look(path, path, `${where}file name `, 'none');
}

let files = 0;
for (const path of new Set(lines(['ls-files', '-z', '-c', '-o', '--exclude-standard'], '\0'))) {
  const full = join(root, path), stat = lstatSync(full, { throwIfNoEntry: false }); if (!stat || stat.isDirectory()) continue;
  files++; lookAtName(path, '');
  lookIn(stat.isSymbolicLink() ? Buffer.from(readlinkSync(full)) : readFileSync(full), path, '');
}
console.log(`files: ${files} read`);

function history() {
  if (lines(['rev-parse', '--is-shallow-repository'])[0] === 'true') { found.set('shallow', 'the history is cut short here. Fetch all of it first: git fetch --unshallow'); return; }
  const refs = lines(['for-each-ref', '--format=%(refname)']), count = { commit: 0, blob: 0, tag: 0 };
  for (const ref of refs) look(ref, '', 'ref name', 'none');
  let head = []; try { execFileSync('git', ['rev-parse', '--verify', '-q', 'HEAD'], { cwd: root, stdio: 'ignore' }); head = ['HEAD']; } catch { /* no commit yet */ }
  if (refs.length || head.length) {
    for (const path of new Set(lines(['log', '--all', ...head, '-m', '--name-only', '-z', '--format='], '\0'))) lookAtName(path, 'history: ');
    const names = new Map(lines(['rev-list', '--objects', '--all', ...head]).map((l) => [l.slice(0, 40), l.slice(41)]));
    const all = git(['cat-file', '--batch'], [...names.keys()].join('\n') + '\n');
    for (let p = 0; p < all.length;) {
      const end = all.indexOf(10, p), [id, type, size] = all.toString('latin1', p, end).split(' '), body = all.subarray(end + 1, end + 1 + Number(size)); p = end + 2 + Number(size);
      if (type === 'tree') continue; count[type]++;
      if (type === 'blob') lookIn(body, names.get(id), `history ${id.slice(0, 8)}: `); else lookIn(body, '', `${type} ${id.slice(0, 8)}`); // people, their addresses and the message
    }
  }
  console.log(`history: ${count.commit} commits, ${count.blob} file versions, ${count.tag} tags, ${refs.length} refs read`);
}
if (process.argv.includes('--history')) history();

console.log(words.length ? `private list: ${words.length} words` : 'private list: none here, skipped');
for (const line of found.values()) console.log('  ' + line);
console.log(found.size ? `${found.size} found` : 'nothing found');
process.exitCode = found.size ? 1 : 0;

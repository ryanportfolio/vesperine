// The About panel on GitHub: description, website and topics, kept in repo.json.
//
//   node scripts/readme/meta.mjs --lint     checks repo.json by itself, offline
//   node scripts/readme/meta.mjs --check    compares it with GitHub and opens every web link in README.md
//   node scripts/readme/meta.mjs --apply    writes it to GitHub, then checks. This changes the public page.
//
// --check and --apply use the gh command: log in with it, or set GH_TOKEN.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';

const meta = JSON.parse(readFileSync(new URL('repo.json', import.meta.url), 'utf8')), readme = new URL('../../README.md', import.meta.url);
const mode = process.argv[2], problems = [];

function lint() {
  const { repo, description: d, homepage: h, topics: t } = meta;
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) problems.push('repo is not owner/name');
  if (typeof d !== 'string' || !d || d !== d.trim() || /[\r\n]/.test(d)) problems.push('description must be one line of text');
  else if ([...d].length > 350) problems.push(`description has ${[...d].length} characters, GitHub takes 350`);
  if (h !== '' && !(typeof h === 'string' && URL.canParse(h) && h.startsWith('https://'))) problems.push('homepage must be empty or an https address');
  if (!Array.isArray(t) || !t.length || t.length > 20) return problems.push('topics must be a list of 1 to 20');
  for (const x of t) if (!/^[a-z0-9][a-z0-9-]{0,49}$/.test(x)) problems.push(`topic "${x}": small letters, digits and hyphens, 50 at most`);
  if (new Set(t).size !== t.length) problems.push('a topic is there twice');
}

const gh = (args, body) => JSON.parse(execFileSync('gh', ['api', ...args, ...(body ? ['--input', '-'] : [])], { input: body && JSON.stringify(body), encoding: 'utf8', stdio: ['pipe', 'pipe', 'inherit'] }));

async function trouble(url) { // null when the link opens, else the last status or error
  let answer;
  for (const method of ['HEAD', 'GET', 'GET']) {
    try {
      const r = await fetch(url, { method, signal: AbortSignal.timeout(15000), headers: { 'User-Agent': 'link-check' } }); await r.body?.cancel();
      if (r.status < 400) return null; answer = r.status;
    } catch (e) { answer = e.cause?.code || e.name; }
  }
  return answer;
}

async function check() {
  const live = gh([`repos/${meta.repo}`]), same = (what, ours, theirs) => { if (ours !== theirs) problems.push(`${what} on GitHub is "${theirs}", repo.json says "${ours}"`); };
  same('description', meta.description, live.description || '');
  same('homepage', meta.homepage, live.homepage || '');
  same('topics', [...meta.topics].sort().join(' '), [...(live.topics || [])].sort().join(' '));
  if (!existsSync(readme)) return problems.push('README.md is missing');
  const text = readFileSync(readme, 'utf8').replace(/```[\s\S]*?```/g, ''), links = [...text.matchAll(/https?:\/\/[^\s"'<>)\]`]+/g)].map((m) => m[0].replace(/[.,;:]+$/, ''));
  const urls = [...new Set([meta.homepage, ...links])].filter((u) => u && !/^https?:\/\/(localhost|127\.0\.0\.1)/.test(u));
  await Promise.all(urls.map(async (u) => { const bad = await trouble(u); if (bad) problems.push(`link ${u}: ${bad}`); }));
  console.log(`${urls.length} links opened`);
}

if (['--lint', '--check', '--apply'].includes(mode)) {
  lint();
  if (!problems.length && mode === '--apply') {
    gh(['-X', 'PATCH', `repos/${meta.repo}`], { description: meta.description, homepage: meta.homepage });
    gh(['-X', 'PUT', `repos/${meta.repo}/topics`], { names: meta.topics });
  }
  if (!problems.length && mode !== '--lint') await check();
  for (const p of problems) console.error('  ' + p);
  console.log(problems.length ? `About panel: ${problems.length} wrong` : `About panel: ${mode === '--lint' ? 'repo.json is well formed' : 'GitHub matches repo.json'}`);
  process.exitCode = problems.length ? 1 : 0;
} else { console.error('usage: node scripts/readme/meta.mjs --lint | --check | --apply'); process.exitCode = 1; }

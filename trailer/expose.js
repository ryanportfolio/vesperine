// The site keeps its anatomy private: the whale's frames, the goose's wing. This loads one of its own modules, unchanged
// on disk, with a line added in memory that hands out what is inside. It fails loudly if the site's source has moved on.
//   const { build, peek } = await expose('parts/whale.js', [['const ID = Object', '__peek.F = F; const ID = Object']]);
const ROOT = '/site/js/';
export async function expose(file, edits) {
  const url = new URL(ROOT + file, location); let s = await (await fetch(url)).text();
  s = s.replace(/from '(\.[^']+)'/g, (_, p) => `from '${new URL(p, url).href}'`);
  for (const [a, b] of edits) { if (s.split(a).length !== 2) throw new Error(`${file}: expected once: ${a.slice(0, 60)}`); s = s.replace(a, () => b); }
  const blob = URL.createObjectURL(new Blob(['const __peek = {}; export { __peek as peek };\n' + s], { type: 'text/javascript' })); try { return await import(blob); } finally { URL.revokeObjectURL(blob); }
}

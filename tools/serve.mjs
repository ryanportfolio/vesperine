// A small static server for looking at the page. It needs Node and nothing else.
//
//   node tools/serve.mjs          serves site/ at http://127.0.0.1:8000/
//   node tools/serve.mjs 3000     the same on another port
//
// It listens on this computer only and sends no-store, so a reload always shows the files as they are now.
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.txt': 'text/plain; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.woff2': 'font/woff2', '.bin': 'application/octet-stream',
};

// serve(root, port) -> { server, url }. Port 0 takes any free one.
export async function serve(root, port = 8000) {
  root = resolve(root);
  const server = createServer(async (req, res) => {
    const send = (code, headers, body) => { res.writeHead(code, { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...headers }); res.end(req.method === 'HEAD' ? undefined : body); };
    const text = (code, body) => send(code, { 'Content-Type': TYPES['.txt'] }, body);
    if (req.method !== 'GET' && req.method !== 'HEAD') return text(405, 'Only GET and HEAD');
    let path;
    try { path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname); } catch { return text(400, 'Bad address'); }
    let file = resolve(root, '.' + path);
    if (path.includes('\0') || (file !== root && !file.startsWith(root + sep))) return text(403, 'Outside the served folder');
    try {
      if ((await stat(file)).isDirectory()) {
        if (!path.endsWith('/')) return send(301, { Location: encodeURI(path.replace(/^\/+/, '/')) + '/' });
        file = join(file, 'index.html');
      }
      send(200, { 'Content-Type': TYPES[extname(file).toLowerCase()] || 'application/octet-stream' }, await readFile(file));
    } catch { text(404, 'Not found'); }
  });
  await new Promise((ok, no) => server.once('error', no).listen(port, '127.0.0.1', ok));
  return { server, url: `http://127.0.0.1:${server.address().port}/` };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.argv[2] || 8000);
  try {
    if (!Number.isInteger(port) || port < 0 || port > 65535) throw new Error(`not a port: ${process.argv[2]}`);
    const { url } = await serve(fileURLToPath(new URL('../site', import.meta.url)), port);
    console.log(`Vesperine is at ${url}  (Ctrl+C stops it)`);
  } catch (e) {
    console.error(e.code === 'EADDRINUSE' ? `Port ${port} is in use. Try: node tools/serve.mjs ${port + 1}` : e.message);
    process.exitCode = 1;
  }
}

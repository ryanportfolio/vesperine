// Serves the whole repository on this computer, for the trailer's player. node trailer/serve.mjs [port]
import { fileURLToPath, pathToFileURL } from 'node:url'; import { serve as folder } from '../tools/serve.mjs';
export const serve = async (port = 8391) => (await folder(fileURLToPath(new URL('..', import.meta.url)), port)).server;
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) { const p = Number(process.argv[2] || 8391); await serve(p); console.log(`http://127.0.0.1:${p}/trailer/`); }

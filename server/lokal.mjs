// Për prova në laptop, pa Vercel:  npm run build && node --env-file=.env server/lokal.mjs
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

const PORTI = Number(process.env.PORT ?? 4000);
const DIST = new URL('../dist/', import.meta.url).pathname;
const LLOJET = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg' };
const API = ['numero', 'hyrja', 'paneli'];
const pjeset = Object.fromEntries(await Promise.all(API.map(async (e) => [e, await import(`../api/${e}.js`)])));

createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const emri = url.pathname.match(/^\/api\/(\w+)$/)?.[1];
  if (emri && pjeset[emri]) {
    const f = pjeset[emri][req.method];
    if (!f) return res.writeHead(405).end();
    const copa = [];
    for await (const c of req) copa.push(c);
    const r = await f(new Request(url, { method: req.method, headers: req.headers, body: copa.length ? Buffer.concat(copa) : undefined }));
    res.writeHead(r.status, Object.fromEntries(r.headers));
    return res.end(Buffer.from(await r.arrayBuffer()));
  }
  const rruga = join(DIST, normalize(url.pathname));
  const skedari = rruga.startsWith(DIST) && extname(rruga) ? rruga : join(DIST, 'index.html');
  try {
    const te = await readFile(skedari);
    res.writeHead(200, { 'content-type': LLOJET[extname(skedari)] ?? 'application/octet-stream' }).end(te);
  } catch {
    res.writeHead(404).end();
  }
}).listen(PORTI, () => console.log(`http://localhost:${PORTI}/paneli`));

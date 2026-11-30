// Zero-dependency server: static files + /api/* backed by SIE. `SIE_API_KEY=sk-sie-... node server.js`
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as sie from './api/sie.js';

const root = path.dirname(fileURLToPath(import.meta.url));
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon' };
const readBody = (req) => new Promise((res) => { let b = ''; req.on('data', (d) => (b += d)); req.on('end', () => res(b ? JSON.parse(b) : {})); });
const json = (res, code, obj) => { res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store' }); res.end(JSON.stringify(obj)); };

// CORS: the static site (GitHub Pages) calls this server from another origin. Only listed origins get a CORS header.
const allowed = (process.env.ALLOWED_ORIGINS || 'https://mostafa-elafify.github.io').split(',').map((x) => x.trim());
const okOrigin = (o) => o && (allowed.includes(o) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(o));
const hits = new Map(); // tiny per-IP limiter so the free server is not hammered: 600 embed texts / 10 min
const limited = (ip, n) => { const now = Date.now(); const h = (hits.get(ip) || []).filter((t) => now - t[0] < 600000); const used = h.reduce((a, t) => a + t[1], 0); if (used + n > (+process.env.RATE_TEXTS || 6000)) return true; h.push([now, n]); hits.set(ip, h); return false; };

export const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://x');
    const origin = req.headers.origin; if (okOrigin(origin)) { res.setHeader('access-control-allow-origin', origin); res.setHeader('vary', 'Origin'); res.setHeader('access-control-allow-headers', 'content-type'); res.setHeader('access-control-allow-methods', 'GET,POST,OPTIONS'); }
    if (req.method === 'OPTIONS') { res.writeHead(okOrigin(origin) ? 204 : 403); return res.end(); }
    if (url.pathname === '/api/health') return json(res, 200, { ...sie.info(), ready: await sie.ready(), llm: process.env.LLM_API_KEY ? (process.env.LLM_MODEL || 'llama-3.3-70b-versatile') : null });
    if (url.pathname === '/api/chat' && req.method === 'POST' && process.env.LLM_API_KEY) { const b = await readBody(req); const r = await fetch(`${process.env.LLM_BASE_URL || 'https://api.groq.com/openai/v1'}/chat/completions`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${process.env.LLM_API_KEY}` }, body: JSON.stringify({ ...b, model: process.env.LLM_MODEL || b.model }) }); res.writeHead(r.status, { 'content-type': 'application/json' }); return res.end(await r.text()); }
    if (url.pathname === '/api/embed' && req.method === 'POST') { const { texts, kind } = await readBody(req); if (!Array.isArray(texts) || texts.length > 64 || texts.some((t) => typeof t !== 'string' || t.length > 400)) return json(res, 400, { error: 'bad request' }); if (limited(String(req.headers['x-forwarded-for'] || req.socket.remoteAddress).split(',')[0], texts.length)) return json(res, 429, { error: 'rate limit' }); return json(res, 200, { vectors: await sie.embed(texts, kind) }); }
    if (url.pathname === '/api/rerank' && req.method === 'POST') { const { query, docs } = await readBody(req); const scores = await sie.rerank(query, docs); return json(res, scores ? 200 : 404, { scores }); }
    let p = path.normalize(decodeURIComponent(url.pathname)).replace(/^(\.\.[/\\])+/, '');
    if (p === '/' || p === '\\') p = '/index.html';
    const file = path.join(root, p);
    if (!file.startsWith(root) || /\/(api|node_modules|scripts|tests)\//.test(p) || /server\.js$/.test(p)) { res.writeHead(404); return res.end('not found'); }
    fs.readFile(file, (err, data) => { if (err) { res.writeHead(404); return res.end('not found'); } res.writeHead(200, { 'content-type': types[path.extname(file)] || 'application/octet-stream' }); res.end(data); });
  } catch (e) { json(res, 502, { error: String(e.message || e) }); }
});

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = process.env.PORT || 3000;
  server.listen(port, () => console.log(`Meen Kheser on http://localhost:${port}  (SIE: ${sie.info().endpoint}, model ${sie.info().model})`));
}

// Number guard test against a mock OpenAI-compatible endpoint: a faithful rewrite passes, an invented number is rejected.
import http from 'node:http'; import fs from 'node:fs';
import { audit } from '../src/analyze.js'; import { phrase } from '../src/llm.js';
const co = JSON.parse(fs.readFileSync('data/company.json', 'utf8')), res = JSON.parse(fs.readFileSync('data/resolution.json', 'utf8'));
const f = audit(co, res).findings.find((x) => x.type === 'product');
let mode = 'good';
const srv = http.createServer((req, rs) => { req.resume(); req.on('end', () => { const loss = f.steps.at(-1).value.split(' ')[0]; const text = mode === 'good' ? `الزيت بيتباع كتير بس كل وحدة بتخسر ${f.steps[3].value}. الخسارة الكلية ${f.steps.at(-1).value}.` : `الزيت بيخسّرك حوالي 99,999 جنيه`; rs.writeHead(200, { 'content-type': 'application/json' }); rs.end(JSON.stringify({ choices: [{ message: { content: text } }] })); }); }).listen(0);
const cfg = { baseUrl: `http://127.0.0.1:${srv.address().port}/v1`, apiKey: 'x' };
const a = await phrase(f, cfg); mode = 'bad'; const b = await phrase(f, cfg); const c = await phrase(f, {});
console.log('faithful ->', a.source, '| invented number ->', b.source, b.rejected ? '(rejected: ' + b.note + ')' : '', '| no key ->', c.source);
srv.close(); if (a.source !== 'llm' || b.source !== 'computed' || !b.rejected || c.source !== 'computed') { console.error('FAIL'); process.exit(1); } console.log('ok');

// One-time job: asks SIE to embed every messy product name and expense description, then resolves them to the product master and to expense categories.
//   SIE_BASE_URL=http://127.0.0.1:8765 SIE_MODEL=intfloat/multilingual-e5-small node scripts/resolve-sie.mjs
//   SIE_API_KEY=... SIE_MODEL=BAAI/bge-m3 node scripts/resolve-sie.mjs       (SIE Serverless)
import fs from 'node:fs';
import * as sie from '../api/sie.js';
import { resolveNames, masterText, classifyExpenses, categoryLabels, cleanDesc } from '../src/resolve.js';
const co = JSON.parse(fs.readFileSync('data/company.json', 'utf8'));
const truth = fs.existsSync('data/_truth.json') ? JSON.parse(fs.readFileSync('data/_truth.json', 'utf8')) : null;
const t0 = Date.now(); let calls = 0;
const emb = async (t, k) => { calls++; return sie.embed(t, k); };
const mv = await emb(co.sku_master.map(masterText), 'doc');
const rv = await emb(co.names, 'query');
const names = resolveNames(co.names, rv, co.sku_master, mv);
const descs = [...new Set(co.expenses.rows.map((r) => r[2]))];
const dv = await emb(descs.map(cleanDesc), 'query');
const lv = await emb(categoryLabels().map((l) => cleanDesc(l.t)), 'query');
const expenses = classifyExpenses(descs, dv, lv);
let acc = null;
if (truth) {
  const ok = co.names.filter((n) => names[n].sku === truth.names[n]).length;
  const okE = descs.filter((d) => expenses[d].cat === truth.expenses[d]).length;
  acc = { products: { correct: ok, total: co.names.length }, expenses: { correct: okE, total: descs.length } };
}
const info = sie.info();
fs.writeFileSync('data/resolution.json', JSON.stringify({ engine: info.name, model: info.model, endpoint: info.endpoint, encodeCalls: calls, seconds: +((Date.now() - t0) / 1000).toFixed(1), accuracy: acc, names, expenses }));
console.log(info.name, info.model, calls, 'encode calls', JSON.stringify(acc));
if (truth) { const bad = co.names.filter((n) => names[n].sku !== truth.names[n]).slice(0, 15); console.log('sample product misses:', bad.map((n) => `${n} -> ${names[n].sku} (truth ${truth.names[n]})`)); console.log('expense misses:', descs.filter((d) => expenses[d].cat !== truth.expenses[d]).map((d) => `${d} -> ${expenses[d].cat} (truth ${truth.expenses[d]})`)); }

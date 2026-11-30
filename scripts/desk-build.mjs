// Runs the sample orders through the desk with a live SIE endpoint and saves data/desk/results.json (the site shows these as the demo).
import fs from 'node:fs'; import * as sie from '../api/sie.js'; import { runDesk } from '../src/desk.js'; import { caseText } from '../src/casetext.mjs';
const shop = JSON.parse(fs.readFileSync('data/desk/shop.json', 'utf8')); const info = sie.info();
const backend = { name: info.name, model: info.model, embed: (t, k) => sie.embed(t, k) };
const cases = JSON.parse(fs.readFileSync('data/desk/cases.json', 'utf8')); const out = [];
for (const c of cases) { const ct = caseText(c); out.push({ meta: { format: c.format, lang: c.lang, text: ct.text, extraction: ct.extraction }, result: await runDesk({ text: ct.text, customerId: c.customer, shop, backend, id: c.id }) }); }
fs.writeFileSync('data/desk/results.json', JSON.stringify({ shop: shop.name, currency: shop.currency, engine: { name: info.name, model: info.model, builtAt: new Date().toISOString().slice(0, 10) }, cases: out }, null, 1));
console.log('wrote', out.length, 'cases via', info.name, info.model);

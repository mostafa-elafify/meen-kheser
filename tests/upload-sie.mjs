// Same round trip as upload.mjs, but the names are resolved by a live SIE endpoint (SIE_BASE_URL / SIE_MODEL), as the server does for uploaded files.
import fs from 'node:fs'; import * as sie from '../api/sie.js';
import { audit, fmt } from '../src/analyze.js'; import { parseCSV, buildCompany, resolveAll } from '../src/upload.js';
const f = Object.fromEntries(['products', 'sales', 'purchases', 'writeoffs', 'expenses', 'corrections'].map((k) => [k, parseCSV(fs.readFileSync(`assets/sample-csv/${k}.csv`, 'utf8'))]));
const co = buildCompany(f, 'اختبار'); const info = sie.info();
const res = await resolveAll(co, { kind: 'sie', name: info.name, model: info.model, endpoint: info.endpoint, embed: (t, k) => sie.embed(t, k) });
for (const x of audit(co, res).findings) console.log(x.rank, x.key, fmt(x.loss));

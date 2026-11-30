import fs from 'node:fs';
import { audit, fmt } from '../src/analyze.js';
const co = JSON.parse(fs.readFileSync('data/company.json', 'utf8')); const res = JSON.parse(fs.readFileSync('data/resolution.json', 'utf8'));
const a = audit(co, res);
for (const f of a.findings) console.log(f.rank, f.type, f.key, fmt(f.loss), 'monthly', fmt(f.monthly), '|', f.title);
console.log('total', fmt(a.total), a.summary);
if (process.argv[2] === 'show') for (const f of a.findings) { console.log('\n' + f.title + '\n' + f.what); f.steps.forEach((s) => console.log(' -', s.label, s.value)); console.log(' action:', f.action.text); }

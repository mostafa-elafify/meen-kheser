// Excel path must give the same findings as the CSV path, including with title rows above the headers.
import fs from 'node:fs'; import vm from 'node:vm';
import { parseCSV, buildCompany, LocalBackend, resolveAll, TEMPLATES } from '../src/upload.js'; import { readWorkbook } from '../src/excel.js'; import { audit } from '../src/analyze.js';
const ctx = {}; vm.runInNewContext(fs.readFileSync(new URL('../assets/vendor/xlsx.core.min.js', import.meta.url), 'utf8'), ctx); const XLSX = ctx.XLSX; const CDate = vm.runInContext('Date', ctx); // same realm as the library const dir = new URL('../assets/sample-csv/', import.meta.url).pathname;
const dir = new URL('../assets/sample-csv/', import.meta.url).pathname;
const csv = {}; for (const k of Object.keys(TEMPLATES)) csv[k] = parseCSV(fs.readFileSync(dir + k + '.csv', 'utf8'));
const run = async (f) => { const co = buildCompany(f, 'x'); const res = await resolveAll(co, new LocalBackend()); const a = audit(co, res); return a.findings.map((x) => x.key + ':' + Math.round(x.loss ?? x.money ?? 0)).join(' | ') + ' | total ' + Math.round(a.total); };
const wbOf = (title, asDate) => { const wb = XLSX.utils.book_new();
  for (const [k, cols] of Object.entries(TEMPLATES)) { const aoa = csv[k].map((r) => cols.map((c) => { const v = r[c]; if (asDate && c === 'date' && /^\d{4}-\d\d-\d\d$/.test(v)) return new CDate(Date.UTC(+v.slice(0, 4), +v.slice(5, 7) - 1, +v.slice(8, 10))); return v !== '' && !isNaN(v) && c !== 'date' && c !== 'staff' && c !== 'id' ? Number(v) : v; }));
    const top = title ? [['شركة النور للتجارة - تقرير ' + k], [], ['تاريخ الاستخراج: 2026-11-30']] : []; const ws = XLSX.utils.aoa_to_sheet([...top, cols, ...aoa], { cellDates: true }); XLSX.utils.book_append_sheet(wb, ws, k.slice(0, 31)); } return wb; };
const base = await run({ ...csv });
let ok = true;
for (const [label, title, dates, bookType] of [['xlsx plain', false, false, 'xlsx'], ['xlsx title rows + real Date cells', true, true, 'xlsx']]) {
  const buf = XLSX.write(XLSX_wb(title, dates), { type: 'array', bookType }); function XLSX_wb(t, d) { return wbOf(t, d); }
  const { tables, notes } = readWorkbook(XLSX, buf); for (const k of Object.keys(TEMPLATES)) tables[k] ||= [];
  const got = await run(tables); const same = got === base; ok &&= same; console.log((same ? 'PASS ' : 'FAIL ') + label + (title ? ' [' + notes[0] + ']' : '')); if (!same) console.log(' csv :', base, '\n xlsx:', got);
}
console.log('csv  :', base); process.exit(ok ? 0 : 1);

// Round trip: export the demo data as the CSVs an owner would upload, rebuild, resolve with the offline fallback, and check the same five findings appear.
import fs from 'node:fs';
import { audit, fmt } from '../src/analyze.js'; import { parseCSV, toCSV, TEMPLATES, buildCompany, LocalBackend, resolveAll } from '../src/upload.js';
const co = JSON.parse(fs.readFileSync('data/company.json', 'utf8')); const O = (t) => t.rows.map((r) => Object.fromEntries(t.cols.map((c, i) => [c, r[i]])));
const ord = new Map(O(co.orders).map((o) => [o.order_id, o]));
const csv = {
  products: toCSV(TEMPLATES.products, co.sku_master.map((k) => [k.id, k.ar, k.en, k.cat, k.price, k.cost])),
  sales: toCSV(TEMPLATES.sales, O(co.lines).map((l) => { const o = ord.get(l.order_id); return [l.order_id, o.date, o.branch, o.staff, o.delivery, co.names[l.name], l.qty, l.list_price, l.discount_pct]; })),
  purchases: toCSV(TEMPLATES.purchases, O(co.purchases).map((p) => [p.date, p.branch, p.supplier, co.names[p.name], p.qty, p.unit_cost])),
  writeoffs: toCSV(TEMPLATES.writeoffs, O(co.writeoffs).map((w) => [w.date, w.branch, co.names[w.name], w.qty, w.reason])),
  expenses: toCSV(TEMPLATES.expenses, O(co.expenses).map((e) => [e.date, e.branch, e.description, e.supplier, e.amount])),
  corrections: toCSV(TEMPLATES.corrections, O(co.corrections).map((c) => [c.order_id, c.date, c.branch, c.staff, co.names[c.name], c.type, c.amount])),
};
fs.mkdirSync('assets/sample-csv', { recursive: true }); for (const [k, v] of Object.entries(csv)) fs.writeFileSync(`assets/sample-csv/${k}.csv`, v);
const f = Object.fromEntries(Object.entries(csv).map(([k, v]) => [k, parseCSV(v)]));
const co2 = buildCompany(f, 'اختبار'); const res = await resolveAll(co2, new LocalBackend());
const a = audit(co2, res); for (const x of a.findings) console.log(x.rank, x.key, fmt(x.loss));

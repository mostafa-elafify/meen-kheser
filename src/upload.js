// Upload path: an owner drops CSV exports; this module turns them into the same structure as data/company.json and resolves names with SIE (or the labelled offline fallback).
import { cosine, normalize } from './text.js';
import { resolveNames, masterText, classifyExpenses, categoryLabels, cleanDesc } from './resolve.js';

export function parseCSV(text) {
  const rows = []; let row = [], cur = '', q = false; text = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < text.length; i++) { const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
    else if (c === '"') q = true; else if (c === ',') { row.push(cur); cur = ''; } else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cur); cur = ''; if (row.some((x) => x !== '')) rows.push(row); row = []; } else cur += c; }
  row.push(cur); if (row.some((x) => x !== '')) rows.push(row);
  const head = (rows.shift() || []).map((h) => h.trim().toLowerCase());
  return rows.map((r) => Object.fromEntries(head.map((h, i) => [h, (r[i] ?? '').trim()])));
}
export const toCSV = (cols, rows) => [cols.join(','), ...rows.map((r) => r.map((v) => (/[",\n]/.test(String(v)) ? '"' + String(v).replace(/"/g, '""') + '"' : v)).join(','))].join('\n');

// The CSV formats an owner needs (column names are the contract; extra columns are ignored)
export const TEMPLATES = {
  products: ['id', 'name_ar', 'name_en', 'category', 'price', 'cost'],
  sales: ['order_id', 'date', 'branch', 'staff', 'delivery', 'product', 'qty', 'price', 'discount_pct'],
  purchases: ['date', 'branch', 'supplier', 'product', 'qty', 'unit_cost'],
  writeoffs: ['date', 'branch', 'product', 'qty', 'reason'],
  expenses: ['date', 'branch', 'description', 'supplier', 'amount'],
  corrections: ['order_id', 'date', 'branch', 'staff', 'product', 'type', 'amount'],
};

export function buildCompany(f, name = 'شركتك') {
  const names = []; const idx = new Map(); const nid = (n) => { if (!idx.has(n)) { idx.set(n, names.length); names.push(n); } return idx.get(n); };
  const num = (x) => Number(String(x).replace(/,/g, '')) || 0; const dt = (x) => String(x).slice(0, 10);
  const orders = new Map(); const lines = [];
  for (const r of f.sales) { const id = r.order_id || `${r.date}-${r.branch}-${orders.size}`; if (!orders.has(id)) orders.set(id, [id, dt(r.date), r.branch || 'MAIN', r.staff || '-', /^(1|true|yes|y|توصيل|delivery)$/i.test(r.delivery || '') ? 1 : 0]); lines.push([id, nid(r.product), num(r.qty) || 1, num(r.price), num(r.discount_pct)]); }
  const dates = [...orders.values()].map((o) => o[1]).sort(); const to = dates[dates.length - 1], from = dates[0];
  const end = new Date(to + 'T00:00:00Z'); const aFrom = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth() - 2, 1)).toISOString().slice(0, 10);
  const baseTo = new Date(new Date(aFrom + 'T00:00:00Z').getTime() - 864e5).toISOString().slice(0, 10);
  const branches = [...new Set([...orders.values()].map((o) => o[2]))].map((id) => ({ id, name: id }));
  const staff = [...new Map([...orders.values()].map((o) => [o[3], { id: o[3], name: o[3], branch: o[2] }])).values()];
  return {
    company: { name, currency: 'EGP', from, to, analysisFrom: aFrom, baselineTo: baseTo }, branches, staff,
    sku_master: f.products.map((p) => ({ id: p.id, ar: p.name_ar, en: p.name_en || p.name_ar, cat: p.category || 'other', price: num(p.price), cost: num(p.cost), pop: 1 })), names,
    orders: { cols: ['order_id', 'date', 'branch', 'staff', 'delivery'], rows: [...orders.values()] },
    lines: { cols: ['order_id', 'name', 'qty', 'list_price', 'discount_pct'], rows: lines },
    corrections: { cols: ['order_id', 'date', 'branch', 'staff', 'name', 'type', 'amount'], rows: (f.corrections || []).map((r) => [r.order_id, dt(r.date), r.branch, r.staff, nid(r.product || ''), r.type || 'wrong_item', num(r.amount)]) },
    purchases: { cols: ['date', 'branch', 'supplier', 'name', 'qty', 'unit_cost'], rows: (f.purchases || []).map((r) => [dt(r.date), r.branch || 'MAIN', r.supplier, nid(r.product), num(r.qty), num(r.unit_cost)]) },
    writeoffs: { cols: ['date', 'branch', 'name', 'qty', 'reason'], rows: (f.writeoffs || []).map((r) => [dt(r.date), r.branch || 'MAIN', nid(r.product), num(r.qty), r.reason || '']) },
    stocktake: { cols: [], rows: [] },
    expenses: { cols: ['date', 'branch', 'description', 'supplier', 'amount'], rows: (f.expenses || []).map((r) => [dt(r.date), r.branch || 'MAIN', r.description, r.supplier, num(r.amount)]) },
  };
}

// Offline fallback matcher (hashed character n-grams). Used only when no SIE endpoint is reachable, and labelled as such in the UI.
export class LocalBackend {
  constructor(dim = 768) { this.dim = dim; this.kind = 'local'; this.name = 'Offline fallback (n-gram)'; this.model = 'local-ngram'; }
  _h(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) % this.dim; }
  _v(t) { const v = new Float32Array(this.dim); for (const w of normalize(t).split(' ').filter(Boolean)) { v[this._h('w:' + w)] += 2; const p = ' ' + w + ' '; for (let n = 3; n <= 4; n++) for (let i = 0; i + n <= p.length; i++) v[this._h('c:' + p.slice(i, i + n))] += 1; } let n = 0; for (const x of v) n += x * x; n = Math.sqrt(n) || 1; return Array.from(v, (x) => x / n); }
  async embed(texts) { return texts.map((t) => this._v(t)); }
}
export class RemoteBackend {
  constructor(info) { this.kind = 'sie'; this.name = info.name; this.model = info.model; this.endpoint = info.endpoint; }
  static async probe() { try { const r = await fetch('api/health', { cache: 'no-store' }); if (!r.ok) return null; const j = await r.json(); return j.sie ? new RemoteBackend(j) : null; } catch { return null; } }
  async embed(texts, kind = 'query') { const out = []; for (let i = 0; i < texts.length; i += 48) { const r = await fetch('api/embed', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ texts: texts.slice(i, i + 48), kind }) }); if (!r.ok) throw new Error('embed ' + r.status); out.push(...(await r.json()).vectors); } return out; }
}
export async function resolveAll(co, backend) {
  const mv = await backend.embed(co.sku_master.map(masterText), 'doc');
  const rv = await backend.embed(co.names, 'query');
  const names = resolveNames(co.names, rv, co.sku_master, mv);
  const descs = [...new Set(co.expenses.rows.map((r) => r[2]))];
  const dv = await backend.embed(descs.map(cleanDesc), 'query'); const lv = await backend.embed(categoryLabels().map((l) => cleanDesc(l.t)), 'query');
  return { engine: backend.name, model: backend.model, endpoint: backend.endpoint, encodeCalls: 4, accuracy: null, names, expenses: classifyExpenses(descs, dv, lv) };
}

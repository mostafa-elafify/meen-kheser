// Reads .xlsx/.xls workbooks into the same {column: value} rows that parseCSV returns.
// The SheetJS build is bundled in assets/vendor (no CDN). It is loaded only when an Excel file is picked.
import { TEMPLATES } from './upload.js';
const norm = (h) => String(h ?? '').trim().toLowerCase().replace(/[\s-]+/g, '_');
let loading;
export function loadXLSX() {
  if (globalThis.XLSX) return Promise.resolve(globalThis.XLSX);
  return (loading ||= new Promise((res, rej) => { const s = document.createElement('script'); s.src = new URL('../assets/vendor/xlsx.core.min.js', import.meta.url).href; s.onload = () => res(globalThis.XLSX); s.onerror = () => rej(new Error('تعذر تحميل قارئ Excel')); document.head.append(s); }));
}
const pad = (n) => String(n).padStart(2, '0');
function cellValue(c) {
  if (!c || c.v === undefined || c.v === null) return '';
  if (c.t === 'd' || c.v instanceof Date) { const d = c.v; return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`; }
  if (c.t === 'n') return c.v;
  return String(c.v).trim();
}
// score = how many template columns a row's cells name; the header is the best-scoring row among the first 40
function bestKind(cells, sheetName) {
  const set = new Set(cells.map(norm)); let best = null, bs = 0, tie = false;
  for (const [k, cols] of Object.entries(TEMPLATES)) { const n = cols.filter((x) => set.has(x)).length; if (n > bs) { bs = n; best = k; tie = false; } else if (n === bs && n > 0) tie = true; }
  if (tie || !best) { const re = { products: /product|منتج|صنف/i, sales: /sale|مبيع/i, purchases: /purchase|supplier|فاتور|مشتر/i, writeoffs: /write|waste|هالك/i, expenses: /expens|مصروف/i, corrections: /correct|تصحيح/i }; for (const [k, r] of Object.entries(re)) if (r.test(sheetName) && (bs === 0 || TEMPLATES[k].filter((x) => set.has(x)).length === bs)) return { kind: k, score: bs }; }
  return { kind: best, score: bs };
}
// returns { tables: {kind: rows}, notes: [..] }
export function readWorkbook(XLSX, data) {
  const wb = XLSX.read(data, { type: 'array', cellDates: true }); const tables = {}; const notes = [];
  for (const name of wb.SheetNames) {
    const ws = wb.Sheets[name]; if (!ws || !ws['!ref']) continue; const rg = XLSX.utils.decode_range(ws['!ref']);
    const grid = []; for (let r = rg.s.r; r <= rg.e.r; r++) { const row = []; for (let c = rg.s.c; c <= rg.e.c; c++) row.push(cellValue(ws[XLSX.utils.encode_cell({ r, c })])); grid.push(row); }
    let hi = -1, hk = null, hs = 0;
    for (let i = 0; i < Math.min(grid.length, 40); i++) { const { kind, score } = bestKind(grid[i], name); if (score > hs) { hs = score; hi = i; hk = kind; } }
    if (hi < 0 || hs < 3) { notes.push(`الشيت "${name}" مفيهوش عناوين أعمدة معروفة`); continue; }
    const head = grid[hi].map(norm);
    const rows = grid.slice(hi + 1).filter((r) => r.some((v) => v !== '')).map((r) => Object.fromEntries(head.map((h, i) => [h, h ? (typeof r[i] === 'number' ? r[i] : String(r[i] ?? '').trim()) : null]).filter(([h]) => h)));
    if (!tables[hk] || rows.length > tables[hk].length) tables[hk] = rows;
    if (hi > 0) notes.push(`الشيت "${name}": اتخطّى ${hi} صف قبل العناوين`);
  }
  return { tables, notes };
}

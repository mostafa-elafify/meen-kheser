// Entity resolution. SIE turns every messy name into a vector; this module compares vectors and applies one readable rule (pack sizes must agree).
// The same code runs in Node (build step, with real SIE vectors) and in the browser (uploaded data, with SIE through /api/embed or the labelled offline fallback).
import { normalize, cosine, toWesternDigits } from './text.js';

const UNITS = [[/^(كيلو|ك|kg|kilo)$/, 'kg'], [/^(جرام|جم|g|gm|gr)$/, 'g'], [/^(لتر|ل|l|ltr|liter|litre)$/, 'l'], [/^(مل|ml)$/, 'ml'], [/^(قطع|قطعه|pcs|pc)$/, 'pcs']];
// "1 لتر", "1L", "400جم", "1.5 ل", "x12" -> canonical size tokens such as "1l", "400g"
export function sizeTokens(text) {
  const t = toWesternDigits(String(text)).toLowerCase().replace(/ة/g, 'ه');
  const out = new Set();
  for (const m of t.matchAll(/(\d+(?:\.\d+)?)\s*([a-z\u0621-\u064a]+)/g)) {
    for (const [re, u] of UNITS) if (re.test(m[2])) out.add(m[1] + u);
  }
  return out;
}
const sizeAgree = (a, b) => { if (!a.size || !b.size) return 0; for (const x of a) if (b.has(x)) return 1; return -1; };

export const masterText = (k) => `${k.ar} | ${k.en} | ${k.cat}`;

// raw: [name], rawVecs: [[..]], master: [{id,ar,en,cat}], masterVecs: [[..]]
export function resolveNames(raw, rawVecs, master, masterVecs, { minScore = 0.0 } = {}) {
  const sizes = master.map((k) => sizeTokens(k.ar + ' ' + k.en));
  const out = {};
  raw.forEach((name, i) => {
    const rs = sizeTokens(name);
    const scored = master.map((k, j) => {
      const cos = cosine(rawVecs[i], masterVecs[j]);
      const ag = sizeAgree(rs, sizes[j]);
      return { id: k.id, cos, score: cos + (ag === 1 ? 0.04 : ag === -1 ? -0.12 : 0) };
    }).sort((a, b) => b.score - a.score);
    const [a, b] = scored;
    out[name] = { sku: a.score >= minScore ? a.id : null, score: +a.cos.toFixed(4), margin: +(a.score - b.score).toFixed(4), runnerUp: b.id };
  });
  return out;
}

// Category label phrases: a few generic examples per category, in Arabic and English. SIE embeds them; each expense description goes to the closest category.
export const CATEGORIES = [
  ['rent', 'إيجار', ['ايجار', 'إيجار المحل', 'قسط الايجار الشهري', 'rent', 'monthly lease']],
  ['electricity', 'كهرباء', ['كهرباء', 'فاتورة النور', 'استهلاك الكهرباء', 'electricity', 'power bill']],
  ['water', 'مياه', ['مياه', 'فاتورة المياه', 'مياه الشرب والصرف', 'water', 'water utility']],
  ['internet', 'اتصالات وانترنت', ['انترنت', 'باقة موبايل', 'فاتورة التليفون', 'رصيد', 'internet', 'phone plan']],
  ['cleaning', 'مستلزمات نظافة', ['ادوات نظافة', 'منظفات ومطهرات', 'كلور وصابون', 'cleaning products', 'detergents']],
  ['packaging', 'أكياس وتغليف', ['اكياس', 'شنط للعملاء', 'مواد تغليف', 'plastic bags', 'packaging']],
  ['fuel', 'وقود وتوصيل', ['بنزين', 'سولار', 'تعبئة وقود', 'وقود للمركبات', 'petrol', 'diesel', 'gasoline']],
  ['maintenance', 'صيانة', ['صيانة', 'تصليح', 'اصلاح اعطال', 'repair', 'maintenance']],
  ['marketing', 'دعاية وإعلان', ['اعلان', 'دعاية وتسويق', 'مطبوعات اعلانية', 'advertising', 'marketing']],
  ['salaries', 'رواتب', ['مرتبات', 'رواتب العاملين', 'اجور', 'salaries', 'wages']],
  ['other', 'مصروفات متنوعة', ['مصاريف نثرية', 'ضيافة', 'مصروفات اخرى', 'miscellaneous', 'petty cash']],
];
// Generic words that appear in every kind of expense ("فاتورة" = bill, "bill", "شهر") carry no category signal, so they are dropped before embedding.
const GENERIC = /(^|\s)(فاتورة|فاتوره|bill|invoice|شهر|الشهر|شهري|شهريا|monthly|للمحل|المحل|shop)(?=\s|$)/gi;
export const cleanDesc = (d) => (String(d).replace(GENERIC, ' ').replace(/\s+/g, ' ').trim() || String(d));
export const categoryLabels = () => CATEGORIES.flatMap(([id, , ex]) => ex.map((t) => ({ id, t })));
export function classifyExpenses(descs, vecs, labelVecs) {
  const labels = categoryLabels(); const out = {};
  descs.forEach((d, i) => {
    const best = {};
    labels.forEach((l, j) => { const s = cosine(vecs[i], labelVecs[j]); if (!(l.id in best) || s > best[l.id]) best[l.id] = s; });
    const sc = Object.entries(best).map(([id, s]) => ({ id, s })).sort((a, b) => b.s - a.s);
    out[d] = { cat: sc[0].id, score: +sc[0].s.toFixed(4), margin: +(sc[0].s - sc[1].s).toFixed(4), runnerUp: sc[1].id };
  });
  return out;
}
export { normalize };

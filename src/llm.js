// Optional LLM phrasing, with a number guard. The audit (src/analyze.js) computes every figure. The model may only rewrite the finding in natural Egyptian Arabic.
// Every number in the model's text must be one of the computed numbers (or a rounding of one); otherwise the text is rejected and the deterministic sentence is used.
const AR = '٠١٢٣٤٥٦٧٨٩';
const toNums = (s) => (String(s).replace(/[٠-٩]/g, (d) => AR.indexOf(d)).replace(/(\d),(?=\d{3})/g, '$1').match(/\d+(?:\.\d+)?/g) || []);

export function allowedNumbers(f) {
  const ok = new Set(['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12']);
  const add = (n) => {
    const x = Number(n); if (!Number.isFinite(x)) return;
    ok.add(String(n)); ok.add(String(x)); ok.add(String(Math.round(x))); ok.add(x.toFixed(1)); ok.add(String(Math.round(x * 10) / 10));
    if (Math.abs(x) >= 1000) { ok.add(String(Math.round(x / 1000))); ok.add((Math.round(x / 100) / 10).toString()); }
  };
  const texts = [f.what_det, ...f.steps.map((s) => s.value), ...f.numbers, ...(f.evidence.rows || []).flat(), f.title];
  for (const t of texts) for (const n of toNums(t)) add(n);
  return ok;
}
export function validate(text, ok) { for (const n of toNums(text)) if (!ok.has(n) && !ok.has(String(Number(n)))) return { ok: false, bad: n }; return { ok: true }; }

export function prompt(f) {
  const facts = [`العنوان: ${f.title}`, ...f.steps.map((s) => `${s.label}: ${s.value}`)].join('\n');
  return [
    { role: 'system', content: 'انت محاسب مصري بتشرح لصاحب محل صغير مشكلة اتكشفت في بياناته. اكتب 2 أو 3 جمل بسيطة بالعامية المصرية بتقول فيها المشكلة والفلوس اللي بتضيع. قواعد صارمة: استخدم الأرقام الموجودة في الحقائق بس زي ما هي، ممنوع تحسب أو تقرّب أو تخترع أي رقم جديد، وممنوع تضيف سبب مش مذكور. رجّع النص بس من غير مقدمة.' },
    { role: 'user', content: facts },
  ];
}

export async function phrase(f, cfg = {}) {
  const fallback = { text: f.what_det, source: 'computed' };
  if (!cfg.apiKey && !cfg.proxy) return fallback;
  const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), cfg.timeoutMs || 12000);
  try {
    const url = cfg.proxy || `${(cfg.baseUrl || 'https://api.openai.com/v1').replace(/\/$/, '')}/chat/completions`;
    const headers = { 'content-type': 'application/json' }; if (cfg.apiKey) headers.authorization = `Bearer ${cfg.apiKey}`;
    const r = await fetch(url, { method: 'POST', headers, signal: ctl.signal, body: JSON.stringify({ model: cfg.model || 'gpt-4o-mini', temperature: 0.4, max_tokens: 300, messages: prompt(f) }) });
    if (!r.ok) return { ...fallback, note: 'LLM ' + r.status };
    const text = ((await r.json()).choices?.[0]?.message?.content || '').trim();
    if (!text || text.length > 700) return { ...fallback, note: 'empty' };
    const v = validate(text, allowedNumbers(f));
    if (!v.ok) return { ...fallback, rejected: true, note: `رقم غير موجود في الحساب: ${v.bad}` };
    return { text, source: 'llm' };
  } catch (e) { return { ...fallback, note: String(e.message || e) }; } finally { clearTimeout(to); }
}

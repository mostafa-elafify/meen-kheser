import { audit, fmt, expCatAr } from './analyze.js';
import { phrase } from './llm.js';
import { readWorkbook, loadXLSX } from './excel.js';
import { viewDesk, deskClick, D, tr, lang } from './deskview.js';
import { parseCSV, toCSV, TEMPLATES, buildCompany, LocalBackend, RemoteBackend, resolveAll } from './upload.js';

const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const store = { get: (k, d) => { try { return JSON.parse(localStorage.getItem('mk:' + k)) ?? d; } catch { return d; } }, set: (k, v) => localStorage.setItem('mk:' + k, JSON.stringify(v)) };
const S = { co: null, res: null, audit: null, decisions: store.get('decisions', {}), open: new Set(), tab: 'desk', text: {}, backendInfo: null, source: 'demo' };

const COLORS = ['#d6284f', '#2a6fdb', '#12805c', '#b7791f'];
function chart(c) {
  const W = 520, H = 210, m = { l: 52, r: 14, t: 16, b: 30 };
  const all = c.series.flatMap((s) => s.points.map((p) => p[1])); let lo = Math.min(0, ...all), hi = Math.max(0, ...all); if (hi === lo) hi = lo + 1;
  const pad = (hi - lo) * 0.08; hi += pad; if (lo < 0) lo -= pad;
  const n = c.series[0].points.length; const x = (i) => m.l + ((W - m.l - m.r) * (i + 0.5)) / n; const y = (v) => m.t + (H - m.t - m.b) * (1 - (v - lo) / (hi - lo));
  let g = '';
  for (let t = 0; t <= 4; t++) { const v = lo + ((hi - lo) * t) / 4; g += `<line x1="${m.l}" x2="${W - m.r}" y1="${y(v)}" y2="${y(v)}" stroke="#e3e8ee"/><text x="${m.l - 6}" y="${y(v) + 4}" text-anchor="end" font-size="11" fill="#667788">${fmt(v, Math.abs(hi - lo) < 10 ? 1 : 0)}</text>`; }
  g += `<line x1="${m.l}" x2="${W - m.r}" y1="${y(0)}" y2="${y(0)}" stroke="#8a99a8"/>`;
  c.series[0].points.forEach((p, i) => (g += `<text x="${x(i)}" y="${H - 8}" text-anchor="middle" font-size="11" fill="#4a5b6c">${esc(p[0])}</text>`));
  if (c.kind === 'bar') {
    const bw = Math.min(46, ((W - m.l - m.r) / n) * 0.6);
    c.series[0].points.forEach((p, i) => { const v = p[1]; const y0 = y(0), y1 = y(v); g += `<rect x="${x(i) - bw / 2}" y="${Math.min(y0, y1)}" width="${bw}" height="${Math.max(1, Math.abs(y1 - y0))}" rx="3" fill="${v < 0 ? '#d6284f' : '#2a6fdb'}"/><text x="${x(i)}" y="${v < 0 ? y1 + 14 : y1 - 5}" text-anchor="middle" font-size="11" font-weight="700" fill="${v < 0 ? '#d6284f' : '#1f4f9c'}">${fmt(v)}</text>`; });
  } else {
    c.series.forEach((s, k) => { const col = s.hi === false ? '#9aa8b5' : COLORS[k % COLORS.length]; const col2 = c.series.length > 1 && s.hi === undefined && k > 0 ? '#9aa8b5' : col; const color = s.hi === true ? '#d6284f' : s.hi === false ? '#9aa8b5' : col2;
      g += `<polyline fill="none" stroke="${color}" stroke-width="${s.hi === true || k === 0 ? 3 : 2}" points="${s.points.map((p, i) => `${x(i)},${y(p[1])}`).join(' ')}"/>`;
      s.points.forEach((p, i) => { g += `<circle cx="${x(i)}" cy="${y(p[1])}" r="3.5" fill="${color}"/>`; if (k === 0 || s.hi === true) g += `<text x="${x(i)}" y="${y(p[1]) - 8}" text-anchor="middle" font-size="11" font-weight="700" fill="${color}">${fmt(p[1], Math.abs(hi - lo) < 10 ? 1 : 0)}</text>`; }); });
  }
  const legend = c.series.length > 1 ? `<div class="legend">${c.series.map((s, k) => `<span><i style="background:${s.hi === true ? '#d6284f' : s.hi === false ? '#9aa8b5' : k === 0 ? COLORS[0] : '#9aa8b5'}"></i>${esc(s.name)}</span>`).join('')}</div>` : `<div class="legend"><span>${esc(c.series[0].name)} (${esc(c.unit)})</span></div>`;
  return `<div class="chart">${legend}<svg viewBox="0 0 ${W} ${H}" direction="ltr" style="width:100%;height:auto" role="img">${g}</svg></div>`;
}
const table = (cols, rows, cls = '') => `<div class="rows"><table class="${cls}"><thead><tr>${cols.map((c) => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((v) => `<td>${esc(v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;

function card(f) {
  const d = S.decisions[f.key]; const t = S.text[f.id] || { text: f.what, source: 'computed' }; const open = S.open.has(f.id);
  const badge = t.source === 'llm' ? '<span class="badge ok">صياغة LLM · كل الأرقام متحقق منها</span>' : t.rejected ? `<span class="badge warn">رفضنا صياغة LLM (${esc(t.note)}) ورجعنا للنص المحسوب</span>` : '<span class="badge">نص محسوب من البيانات</span>';
  return `<article class="card ${d || ''} ${open ? 'open' : ''}" data-id="${f.id}">
  <div class="head" data-toggle="${f.id}"><div class="rank">${f.rank}</div><div><h3>${esc(f.title)}</h3><p>${esc(t.text)}</p><p style="margin-top:6px">${badge}<span class="badge">${d === 'approved' ? '✔ معتمد' : d === 'dismissed' ? 'متجاهَل' : 'محتاج قرارك'}</span></p></div>
  <div class="money"><b>${fmt(f.loss)} جنيه</b><small>خسارة آخر 3 شهور<br>≈ ${fmt(f.monthly)} جنيه في الشهر لو كمّلت</small></div></div>
  <div class="body">
   <div data-part="steps"><h4>إزاي وصلنا للرقم (كل خطوة محسوبة من الأسطر الأصلية)</h4>
   <div class="rows"><table class="steps"><tbody>${f.steps.map((s) => `<tr><td>${esc(s.label)}</td><td class="f">${esc(s.formula)}</td><td class="v">${esc(s.value)}</td></tr>`).join('')}</tbody></table></div></div>
   <div data-part="chart"><h4>الدليل</h4><p class="muted">${esc(f.evidence.note)}</p>
   <div class="grid2">${chart(f.evidence.chart)}${f.evidence.extra ? chart({ kind: 'bar', unit: 'جنيه', series: [{ name: f.evidence.extra.label, points: f.evidence.extra.points }] }) : ''}</div>
   <div style="margin-top:12px">${table(f.evidence.columns, f.evidence.rows)}</div>
   ${f.sieNote ? `<p class="muted">ربط SIE: ${esc(f.sieNote)}</p>` : ''}</div>
   <div class="action" data-part="action"><b>الإجراء المقترح</b><p>${esc(f.action.text)}</p><div class="btns"><button class="primary" data-approve="${f.key}">اعتمد الإجراء</button><button class="sec" data-dismiss="${f.key}">تجاهل</button>${d ? `<button class="sec" data-undo="${f.key}">رجّع القرار</button>` : ''}<span class="muted">توفير متوقع ≈ ${fmt(f.action.saving)} جنيه في الشهر</span></div></div>
  </div></article>`;
}

function banner() {
  return `<section class="upbanner" id="upbanner"><div class="uptext"><b>ارفع ملفات المبيعات والمخزون والمصروفات (Excel أو CSV) وأنا أقولك فلوسك بتتسرّب فين</b><span>اللي تحت دلوقتي شركة تجريبية. ارفع ملفات شركتك وهتتحلل في متصفحك، من غير ما البيانات تتبعت لأي سيرفر.</span><span class="upstatus" id="bnStatus" role="status">${esc(S.bnMsg || '')}</span></div><button class="upbtn" id="pickFiles" type="button">ارفع ملف Excel أو CSV</button></section>`;
}
const KIND = { products: /product|منتج|صنف/i, sales: /sale|مبيع|order/i, purchases: /purchase|supplier|invoice|فاتور|مشتر/i, writeoffs: /write|waste|spoil|هالك/i, expenses: /expens|مصروف/i, corrections: /correct|تصحيح/i };
function kindOf(name, rows) {
  for (const [k, re] of Object.entries(KIND)) if (re.test(name)) return k;
  const cols = new Set(Object.keys(rows[0] || {})); let best = null, bn = 0;
  for (const [k, c] of Object.entries(TEMPLATES)) { const n = c.filter((x) => cols.has(x)).length; if (n > bn) { bn = n; best = k; } }
  return bn >= 3 ? best : null;
}
const isExcel = (f) => /\.(xlsx|xlsm|xlsb|xls)$/i.test(f.name);
async function readAny(file) {
  if (isExcel(file)) { const X = await loadXLSX(); return readWorkbook(X, new Uint8Array(await file.arrayBuffer())); }
  const rows = parseCSV(await file.text()); const k = kindOf(file.name, rows); return { tables: k ? { [k]: rows } : {}, notes: k ? [] : [`${file.name}: معرفتش نوع الملف`] };
}
async function analyse(files, say) {
  if (!files.sales || !files.products) { say('محتاج على الأقل ملف المبيعات وقائمة المنتجات. اللي وصلني: ' + (Object.keys(files).join('، ') || 'مفيش') + '. ممكن تختار كل الملفات مرة واحدة.'); return; }
  say('بنربط الأسماء...'); for (const k of ['purchases', 'writeoffs', 'expenses', 'corrections']) files[k] ||= [];
  const co = buildCompany(files, 'شركتك'); let be = await RemoteBackend.probe(); if (!be) { say('مفيش اتصال بسيرفر SIE، فمش هعرض نتيجة بديلة. جرب تاني بعد شوية.'); return; }
  try { const res = await resolveAll(co, be); S.tab = 'findings'; S.bnMsg = ''; await load(co, res, 'upload'); window.scrollTo(0, 0); } catch (err) { say('فشل الربط: ' + err.message); }
}
function viewFindings() {
  const a = S.audit; const ap = a.findings.filter((f) => S.decisions[f.key] === 'approved'); const sav = ap.reduce((s, f) => s + f.action.saving, 0);
  const s = a.summary; const co = S.co.company;
  return `${S.source === 'demo' ? banner() : ''}<p class="lead">مش داشبورد بيعرض أرقام. ده بيقولك: <b>اكتشفت المشكلة دي، ودي الفلوس اللي ممكن تكون بتخسرها بسببها.</b> التحليل على ${fmt(s.orders)} أوردر و${fmt(s.lines)} سطر مبيعات في ${s.branches} فروع من <bdi dir="ltr" class="rng">${co.from}</bdi> إلى <bdi dir="ltr" class="rng">${co.to}</bdi>، والمقارنة بين آخر 3 شهور وأول 3 شهور.</p>
  <section class="hero"><div class="stat big"><small>فلوس ضايعة في آخر 3 شهور (${a.findings.length} مشاكل)</small><b>${fmt(a.total)} جنيه</b></div><div class="stat"><small>إجراءات معتمدة</small><b>${ap.length} / ${a.findings.length}</b></div><div class="stat"><small>توفير شهري متوقع من المعتمد</small><b>${fmt(sav)} جنيه</b></div></section>
  ${a.findings.length ? a.findings.map(card).join('') : '<div class="panel">مفيش مشاكل واضحة في البيانات دي. جرّب بيانات أطول من 4 شهور على الأقل.</div>'}`;
}
function viewSie() {
  const r = S.res; const nm = Object.entries(r.names); const low = nm.filter(([, v]) => v.margin < 0.01).length; const ex = Object.entries(r.expenses);
  const byRaw = {}; for (const [n, v] of nm) (byRaw[v.sku] ||= []).push(n);
  const sample = Object.entries(byRaw).slice(0, 7).flatMap(([sku, ns]) => ns.slice(0, 3).map((n) => [n, S.co.sku_master.find((k) => k.id === sku)?.ar || sku, r.names[n].score.toFixed(3), r.names[n].margin.toFixed(3)]));
  const acc = r.accuracy ? `<p>اختبار على البيانات التجريبية (عندنا الإجابة الصحيحة): المنتجات <b>${r.accuracy.products.correct}/${r.accuracy.products.total}</b>، تصنيف المصروفات <b>${r.accuracy.expenses.correct}/${r.accuracy.expenses.total}</b>.</p>` : '';
  const eng = r.model === 'local-ngram' ? '<span class="pill off">مطابقة محلية بديلة (مش SIE)</span>' : `<span class="pill">SIE · ${esc(r.model)}</span>`;
  return `<div class="panel"><h3>SIE بيحل الجزء الفوضوي: نفس المنتج مكتوب 5 طرق مختلفة ${eng}</h3>
  <p>أنظمة الكاشير والجرد وفواتير الموردين مش بتكتب اسم المنتج بنفس الطريقة (<code>زيت عباد الشمس 1 لتر</code> / <code>SUNFL OIL 1LTR</code> / <code>كرتونة 12 زيت شمس 1ل</code>). من غير ربطهم، مبيعات صنف وتكلفته مش هتتقابل وهتطلع الأرباح غلط. SIE (<code>encode</code>) بيحوّل كل اسم لمتجه، وبنقارنه بقائمة المنتجات، وقاعدة بسيطة بتتأكد إن الحجم متطابق (1 لتر مش 2 لتر).</p>
  <p>${nm.length} اسم خام ← ${S.co.sku_master.length} منتج. ${low} ربط بثقة منخفضة (فرق صغير عن ثاني أقرب منتج، أقل من 0.01) بيتعلّم "راجعه". ${esc(r.encodeCalls)} نداءات <code>encode</code> على ${esc(r.model)} (${esc(r.engine)}).</p>${acc}
  <h4>أمثلة ربط أسماء المنتجات</h4>${table(['الاسم زي ما اتكتب', 'المنتج اللي SIE ربطه', 'التشابه', 'الفرق عن التاني'], sample)}
  <h4>تصنيف أوصاف المصروفات (بند "بنزين عربية التوصيل" و"fuel - delivery van" و"سولار" لازم يتجمعوا)</h4>${table(['الوصف زي ما اتكتب', 'الفئة', 'التشابه', 'الفرق'], ex.slice(0, 18).map(([d, v]) => [d, expCatAr(v.cat), v.score.toFixed(3), v.margin.toFixed(3)]))}</div>
  <div class="panel"><h3>فواتير الموردين ← الأصناف</h3><p>كل فاتورة مورد بتتربط بصنف بنفس الطريقة، وبعدين متوسط سعر الشراء الفعلي بيتحسب لكل صنف وكل شهر. ده اللي بيكشف إن تكلفة الصنف في القائمة قديمة (زي الزيت: 52 جنيه في القائمة والفواتير بتقول 61).</p></div>`;
}
function viewUpload() {
  const names = { products: 'قائمة المنتجات products.csv', sales: 'المبيعات sales.csv', purchases: 'فواتير الموردين purchases.csv', writeoffs: 'الهالك writeoffs.csv', expenses: 'المصروفات expenses.csv', corrections: 'تصحيحات الأوردرات corrections.csv (اختياري)' };
  return `<div class="panel"><h3>ارفع ملفات شركتك</h3><p>اسحب ملفات Excel أو CSV من نظام الكاشير والمحاسبة. كل الحسابات بتتم في متصفحك والبيانات مبتتبعتش لأي سيرفر${S.backendInfo ? '' : ' (غير أسماء المنتجات والمصروفات لو في SIE شغال على السيرفر)'}.</p>
  <div class="files">${Object.keys(names).map((k) => `<label>${names[k]}<input type="file" accept=".xlsx,.xls,.csv" data-file="${k}"></label>`).join('')}</div>
  <div class="btns"><button class="primary" id="runUpload">حلّل بياناتي</button><button class="sec" id="loadDemo">ارجع للبيانات التجريبية</button><span id="upStatus" class="muted"></span></div></div>
  <div class="panel"><h3>الأعمدة المطلوبة</h3>${Object.entries(TEMPLATES).map(([k, c]) => `<p><code>${k}.csv</code>: ${c.map((x) => `<code>${x}</code>`).join(' ')}</p>`).join('')}<p class="muted">جرّب بملفات الشركة التجريبية: <a href="assets/sample-csv/sales.csv">sales</a> · <a href="assets/sample-csv/products.csv">products</a> · <a href="assets/sample-csv/purchases.csv">purchases</a> · <a href="assets/sample-csv/writeoffs.csv">writeoffs</a> · <a href="assets/sample-csv/expenses.csv">expenses</a> · <a href="assets/sample-csv/corrections.csv">corrections</a></p></div>`;
}
function viewHow() {
  return `<div class="panel how"><h3>إزاي بيشتغل (من غير تعقيد)</h3><ol>
  <li><b>بنربط الداتا.</b> المبيعات والمخزون والمصروفات والموظفين بتيجي من أنظمة مختلفة وبأسماء مختلفة. SIE بيربط الاسم الخام بالمنتج الصح ويصنّف وصف المصروف ويربط فاتورة المورد بالصنف.</li>
  <li><b>بنحسب (من غير ذكاء اصطناعي).</b> هامش كل صنف بعد الخصم وبتكلفة الشراء الفعلية، معدل أخطاء كل موظف مقابل زمايله، نسبة الهالك لكل فرع وفئة، اتجاه مبيعات كل فرع، وانحراف كل بند مصروف عن المتوقع. كل رقم ليه خطوات حساب ظاهرة في الكارت.</li>
  <li><b>بنرتّب بالفلوس.</b> المشكلة الأكبر خسارة بتطلع فوق، ومعاها الدليل (رسم + الصفوف الأصلية) وإجراء تعتمده أو تتجاهله.</li>
  <li><b>النموذج اللغوي اختياري وبيصيغ بس.</b> لو حطيت مفتاح، النموذج بيكتب الكلام بالعامية. أي رقم في كلامه مش موجود في الحسابات بيخلّي النظام يرفض النص ويستخدم النص المحسوب. من غير مفتاح كل حاجة شغالة.</li></ol>
  <h3>حدود صريحة</h3><ul><li>البيانات التجريبية متولّدة (شركة وهمية، 3 فروع، 6 شهور) ومزروع فيها خمس مشاكل عشان تتشاف. الكود مش بيقرأ ملف الإجابة، ومشاكل أخرى مش مزروعة ماظهرتش.</li><li>"الخسارة" تقدير من البيانات مش حكم: المصروف الزائد قد يكون له سبب مش مسجل، والتصحيحات قد تكون بضاعة اتباعت تاني. لذلك كل كارت بيقول إيه المعادلة وإيه الدليل.</li><li>الصفحة على GitHub Pages ثابتة، فالربط فيها محسوب مسبقًا بـ SIE وقت البناء. الملفات اللي بترفعها بتتربط بـ SIE لو في سيرفر (<code>npm start</code>) وإلا بمطابقة محلية بديلة بتتعلّم في الواجهة.</li></ul></div>`;
}

function applyLang() {
  const T = tr(), L = lang(); document.documentElement.lang = L; document.documentElement.dir = L === 'ar' ? 'rtl' : 'ltr';
  $('#tabs').innerHTML = [['desk', T.desk], ['findings', T.loss], ['sie', T.sie], ['upload', T.upload], ['how', T.how]].map(([k, v]) => `<button data-tab="${k}">${v}</button>`).join('');
  $('#gear').textContent = T.gear; $('#lang').textContent = L === 'en' ? 'عربي' : 'EN';
}
function render() {
  applyLang(); const v = $('#view'); v.innerHTML = (lang() === 'en' && S.tab !== 'desk' ? `<p class="panel muted">${esc(tr().legacy)}</p>` : '') + { desk: viewDesk, findings: viewFindings, sie: viewSie, upload: viewUpload, how: viewHow }[S.tab](); $('#company').innerHTML = S.tab === 'desk' && D.data ? `<span>${esc(tr().shopLine(D.data.shop, D.shop.customers.length))}</span>` : `<span>${esc(S.co.company.name)} · ${S.co.branches.length} فروع ·</span> <bdi dir="ltr" class="rng">${esc(S.co.company.from)} → ${esc(S.co.company.to)}</bdi>`;
  document.querySelectorAll('#tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === S.tab));
}
async function phraseAll() {
  const cfg = store.get('llm', {}); if (!cfg.apiKey) return; for (const f of S.audit.findings) { if (S.text[f.id]) continue; S.text[f.id] = await phrase(f, cfg); if (S.tab === 'findings') render(); }
}
async function load(co, res, source) {
  S.co = co; S.res = res; S.source = source; S.audit = audit(co, res); S.text = {}; S.open = new Set(S.audit.findings.length ? [S.audit.findings[0].id] : []); render(); phraseAll();
}
document.addEventListener('click', async (e) => {
  const dt = e.target.closest('[data-dtoggle],[data-ddec],#dRun'); if (dt && (await deskClick(dt, S, render, () => RemoteBackend.probe()))) return;
  if (e.target.closest('#lang')) { localStorage.setItem('mk:lang', lang() === 'en' ? 'ar' : 'en'); return render(); }
  const t = e.target.closest('[data-toggle],[data-approve],[data-dismiss],[data-undo],[data-tab],#gear,#runUpload,#loadDemo,#pickFiles'); if (!t) return;
  if (t.dataset.tab) { S.tab = t.dataset.tab; return render(); }
  if (t.dataset.toggle) { const id = t.dataset.toggle; S.open.has(id) ? S.open.delete(id) : S.open.add(id); return render(); }
  for (const [a, val] of [['approve', 'approved'], ['dismiss', 'dismissed']]) if (t.dataset[a]) { S.decisions[t.dataset[a]] = val; store.set('decisions', S.decisions); return render(); }
  if (t.dataset.undo) { delete S.decisions[t.dataset.undo]; store.set('decisions', S.decisions); return render(); }
  if (t.id === 'gear') { const c = store.get('llm', {}); $('#llmBase').value = c.baseUrl || ''; $('#llmModel').value = c.model || ''; $('#llmKey').value = c.apiKey || ''; return $('#settings').showModal(); }
  if (t.id === 'pickFiles') return $('#bannerFile').click();
  if (t.id === 'loadDemo') { const [co, res] = await Promise.all([fetch('data/company.json').then((r) => r.json()), fetch('data/resolution.json').then((r) => r.json())]); S.tab = 'findings'; return load(co, res, 'demo'); }
  if (t.id === 'runUpload') {
    const st = $('#upStatus'); const files = {}; for (const i of document.querySelectorAll('[data-file]')) if (i.files[0]) { const r = await readAny(i.files[0]); const t = isExcel(i.files[0]) ? (r.tables[i.dataset.file] || Object.values(r.tables)[0]) : Object.values(r.tables)[0] || parseCSV(await i.files[0].text()); if (t) files[i.dataset.file] = t; }
    if (!files.sales || !files.products) { st.textContent = 'محتاج على الأقل ملف المبيعات وقائمة المنتجات.'; return; }
    st.textContent = 'بنربط الأسماء...'; for (const k of ['purchases', 'writeoffs', 'expenses', 'corrections']) files[k] ||= [];
    const co = buildCompany(files, 'شركتك'); let be = await RemoteBackend.probe(); if (!be) { st.textContent = 'مفيش اتصال بسيرفر SIE، فمش هعرض نتيجة بديلة. جرب تاني بعد شوية.'; return; }
    try { const res = await resolveAll(co, be); S.tab = 'findings'; await load(co, res, 'upload'); } catch (err) { st.textContent = 'فشل الربط: ' + err.message; }
  }
});
const bf = document.createElement('input'); bf.type = 'file'; bf.id = 'bannerFile'; bf.accept = '.xlsx,.xls,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel'; bf.multiple = true; bf.hidden = true; document.body.append(bf);
bf.addEventListener('change', async () => {
  const say = (m) => { S.bnMsg = m; const e = $('#bnStatus'); if (e) e.textContent = m; };
  try { const files = {}; const notes = []; for (const f of bf.files) { const r = await readAny(f); Object.assign(files, r.tables); notes.push(...r.notes); }
    if (!bf.files.length) return; await analyse(files, (m) => say(m + (notes.length && !files.sales ? ' (' + notes.join('، ') + ')' : ''))); } catch (err) { say('مقدرتش أقرا الملف: ' + err.message); } bf.value = '';
});
$('#settings').addEventListener('close', () => { const v = $('#settings').returnValue; if (v === 'save') store.set('llm', { baseUrl: $('#llmBase').value.trim(), model: $('#llmModel').value.trim(), apiKey: $('#llmKey').value.trim() }); if (v === 'clear') store.set('llm', {}); if (v === 'save' || v === 'clear') { S.text = {}; render(); phraseAll(); } });
(async () => {
  const [co, res] = await Promise.all([fetch('data/company.json').then((r) => r.json()), fetch('data/resolution.json').then((r) => r.json())]);
  [D.data, D.shop] = await Promise.all([fetch('data/desk/results.json').then((r) => r.json()), fetch('data/desk/shop.json').then((r) => r.json())]);
  S.backendInfo = await RemoteBackend.probe(); await load(co, res, 'demo');
  // deep links used for screenshots: #tab=sie  #open=2  #approve=1
  const h = new URLSearchParams(location.hash.slice(1)); if (h.get('tab')) S.tab = h.get('tab'); const f = (n) => S.audit.findings[n - 1]; if (h.get('approve') && f(+h.get('approve'))) { S.decisions[f(+h.get('approve')).key] = 'approved'; }
  if (h.has('open')) S.open = new Set(h.get('open').split(',').map((n) => f(+n)?.id).filter(Boolean)); render();
  // demo-video helpers: #go=N&at=steps|chart|action scrolls to a part of finding N, #cap=text shows a caption bar
  if (h.get('go')) { document.querySelectorAll('.hero,.lead').forEach((e) => e.remove()); document.querySelectorAll('.card').forEach((c) => { if (c.dataset.id !== f(+h.get('go'))?.id) c.remove(); }); const at = h.get('at'); if (at) document.querySelectorAll('.card .body > [data-part]').forEach((e) => { if (e.dataset.part !== at) e.remove(); }); }
  if (h.get('cap')) { const c = document.createElement('div'); c.style.cssText = 'position:fixed;bottom:0;inset-inline:0;background:#0f2a43ee;color:#fff;padding:14px 28px;font-size:22px;text-align:center;z-index:50;line-height:1.5'; c.textContent = h.get('cap'); document.body.append(c); }
})();

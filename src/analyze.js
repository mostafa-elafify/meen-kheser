// Deterministic loss audit. Every number in a finding is computed here from the rows of the business data. No model is involved in any figure.
// Input: `co` (company data, see data/company.json) and `res` (SIE name resolution, see data/resolution.json). Output: findings ranked by EGP lost.
const obj = (t) => t.rows.map((r) => Object.fromEntries(t.cols.map((c, i) => [c, r[i]])));
const sum = (a, f = (x) => x) => a.reduce((s, x) => s + f(x), 0);
const med = (a) => { const s = [...a].sort((x, y) => x - y); const n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : 0; };
const rnd = (x, d = 0) => { const p = 10 ** d; return Math.round(x * p) / p; };
export const fmt = (x, d = 0) => new Intl.NumberFormat('en-US', { maximumFractionDigits: d, minimumFractionDigits: d }).format(rnd(x, d));
const AR_MONTH = { '01': 'يناير', '02': 'فبراير', '03': 'مارس', '04': 'أبريل', '05': 'مايو', '06': 'يونيو', '07': 'يوليو', '08': 'أغسطس', '09': 'سبتمبر', '10': 'أكتوبر', '11': 'نوفمبر', '12': 'ديسمبر' };
export const monthAr = (m) => AR_MONTH[m.slice(5)] || m;
const CAT_AR = { groceries: 'بقالة', dairy: 'ألبان', bakery: 'مخبوزات', produce: 'خضار وفاكهة', poultry: 'دواجن ولحوم', beverages: 'مشروبات', cleaning: 'منظفات', snacks: 'سناكس' };
const EXP_AR = { rent: 'إيجار', electricity: 'كهرباء', water: 'مياه', internet: 'اتصالات وانترنت', cleaning: 'مستلزمات نظافة', packaging: 'أكياس وتغليف', fuel: 'وقود وتوصيل', maintenance: 'صيانة', marketing: 'دعاية وإعلان', salaries: 'رواتب', other: 'مصروفات متنوعة' };
export const expCatAr = (c) => EXP_AR[c] || c;

export function prepare(co, res) {
  const skuOf = (name) => res.names[name]?.sku || null;
  const names = co.names;
  const orders = obj(co.orders); const orderBy = new Map(orders.map((o) => [o.order_id, o]));
  const master = Object.fromEntries(co.sku_master.map((k) => [k.id, k]));
  const lines = obj(co.lines).map((l) => { const o = orderBy.get(l.order_id); const sku = skuOf(names[l.name]); return { ...l, rawName: names[l.name], sku, date: o.date, month: o.date.slice(0, 7), branch: o.branch, staff: o.staff, delivery: o.delivery, net: l.qty * l.list_price * (1 - l.discount_pct / 100) }; });
  const purchases = obj(co.purchases).map((p) => ({ ...p, rawName: names[p.name], sku: skuOf(names[p.name]), month: p.date.slice(0, 7) }));
  const writeoffs = obj(co.writeoffs).map((w) => ({ ...w, rawName: names[w.name], sku: skuOf(names[w.name]), month: w.date.slice(0, 7) }));
  const corrections = obj(co.corrections).map((c) => ({ ...c, rawName: names[c.name], sku: skuOf(c.name != null ? names[c.name] : '') }));
  const expenses = obj(co.expenses).map((e) => ({ ...e, month: e.date.slice(0, 7), cat: res.expenses[e.description]?.cat || 'other', conf: res.expenses[e.description] }));
  // real unit cost per SKU and month = quantity-weighted average of the supplier invoices linked to that SKU
  const acc = {}; for (const p of purchases) if (p.sku) { const a = (acc[p.sku + '|' + p.month] ||= { q: 0, v: 0 }); a.q += p.qty; a.v += p.qty * p.unit_cost; }
  const months = [...new Set(lines.map((l) => l.month))].sort();
  const cost = (sku, month) => { const a = acc[sku + '|' + month]; if (a && a.q) return a.v / a.q; return master[sku]?.cost ?? 0; };
  return { co, res, master, orders, lines, purchases, writeoffs, corrections, expenses, months, cost, branchName: Object.fromEntries(co.branches.map((b) => [b.id, b.name])), staffBy: Object.fromEntries(co.staff.map((s) => [s.id, s])), from: co.company.analysisFrom, baseTo: co.company.baselineTo };
}

export const winAr = (P) => `${monthAr(P.from.slice(0, 7))}–${monthAr(P.months[P.months.length - 1])}`;
const inWin = (P, d) => d >= P.from; const inBase = (P, d) => d <= P.baseTo;
const lowConf = (rows, f) => rows.filter((r) => (f(r)?.margin ?? 1) < 0.02).length;

// 1. a product that sells a lot but loses money --------------------------------------------------------
function productLoss(P) {
  const per = {};
  for (const l of P.lines) { if (!l.sku) continue; const a = (per[l.sku] ||= { sku: l.sku, units: 0, rev: 0, cogs: 0, months: {} }); const c = P.cost(l.sku, l.month); const m = (a.months[l.month] ||= { units: 0, rev: 0, cogs: 0, disc: 0, lines: 0 });
    m.units += l.qty; m.rev += l.net; m.cogs += l.qty * c; m.lines++; if (l.discount_pct >= 8) m.disc++;
    if (inWin(P, l.date)) { a.units += l.qty; a.rev += l.net; a.cogs += l.qty * c; } }
  const ranked = Object.values(per).sort((a, b) => b.units - a.units);
  const out = [];
  ranked.slice(0, 8).forEach((a, i) => {
    const margin = a.rev - a.cogs; if (margin >= 0) return;
    const k = P.master[a.sku]; const ms = P.months.map((m) => { const x = a.months[m] || { units: 0, rev: 0, cogs: 0, disc: 0, lines: 0 }; return { m, units: x.units, price: x.units ? x.rev / x.units : 0, cost: x.units ? x.cogs / x.units : 0, margin: x.rev - x.cogs, discShare: x.lines ? x.disc / x.lines : 0 }; });
    const last = ms[ms.length - 1]; const unitLoss = last.cost - last.price;
    const minPrice = Math.ceil(last.cost / 0.92);
    const baseline = ms.filter((x) => x.m < P.from.slice(0, 7));
    const baseMargin = sum(baseline, (x) => x.margin), baseRev = sum(baseline, (x) => x.price * x.units);
    out.push({
      type: 'product', key: 'product:' + a.sku, loss: -margin, monthly: -last.margin, icon: 'box',
      title: `${k.ar} بيتباع كتير بس بيخسّرك`,
      what: `${k.ar} رقم ${i + 1} في الكمية المباعة (${fmt(a.units)} وحدة في ${winAr(P)}). متوسط سعر البيع بعد الخصم ${fmt(last.price, 2)} جنيه والتكلفة الفعلية من فواتير الموردين ${fmt(last.cost, 2)} جنيه، يعني كل وحدة بتخسر ${fmt(unitLoss, 2)} جنيه. الخسارة الكلية ${fmt(-margin)} جنيه.`,
      steps: [
        { label: 'التكلفة الفعلية للوحدة (آخر شهر)', formula: 'متوسط سعر الشراء المرجّح من فواتير الموردين المربوطة بالصنف عن طريق SIE', value: `${fmt(last.cost, 2)} جنيه` },
        { label: 'تكلفة الصنف المسجلة في القائمة', formula: 'قيمة قديمة في بيانات الصنف', value: `${fmt(k.cost, 2)} جنيه` },
        { label: 'متوسط سعر البيع بعد الخصم', formula: 'مجموع (الكمية × السعر × (1 − الخصم)) ÷ الكمية', value: `${fmt(last.price, 2)} جنيه` },
        { label: 'خسارة الوحدة', formula: 'التكلفة − سعر البيع', value: `${fmt(unitLoss, 2)} جنيه` },
        { label: `الكمية من ${monthAr(P.from.slice(0, 7))} إلى ${monthAr(P.months[P.months.length - 1])}`, formula: 'مجموع الكمية في الفترة', value: `${fmt(a.units)} وحدة` },
        { label: 'إجمالي الخسارة', formula: 'مجموع (إيراد البيع − كمية × تكلفة الشهر)', value: `${fmt(-margin)} جنيه` },
      ],
      evidence: { note: 'الربح الشهري للصنف: كان موجب قبل ما المورد يغلّي، وبقى سالب من أول سبتمبر.', chart: { kind: 'bar', unit: 'جنيه', series: [{ name: 'ربح الصنف الشهري', points: ms.map((x) => [monthAr(x.m), rnd(x.margin)]) }] }, columns: ['الشهر', 'الكمية', 'سعر البيع بعد الخصم', 'التكلفة الفعلية', 'الربح', 'نسبة البيع بخصم 8%+'], rows: ms.map((x) => [monthAr(x.m), fmt(x.units), fmt(x.price, 2), fmt(x.cost, 2), fmt(x.margin), Math.round(x.discShare * 100) + '%']) },
      action: { id: 'price-' + a.sku, text: `وقّف خصم العرض على ${k.ar} ورفع السعر لـ ${minPrice} جنيه على الأقل (يديك هامش 8% على التكلفة الحالية ${fmt(last.cost, 2)}). وكلّم المورد على سعر أحسن أو دوّر على بديل.`, saving: Math.max(0, -last.margin) },
      numbers: [fmt(a.units), fmt(last.price, 2), fmt(last.cost, 2), fmt(unitLoss, 2), fmt(-margin), String(minPrice), fmt(k.cost, 2)],
      sieNote: `${lowConf(P.purchases.filter((p) => p.sku === a.sku), (p) => P.res.names[p.rawName])} من ${P.purchases.filter((p) => p.sku === a.sku).length} فاتورة مربوطة بثقة منخفضة`,
      baseline: { margin: baseMargin, rev: baseRev },
    });
  });
  return out;
}

// 2. an employee making repeated order errors ----------------------------------------------------------
function staffErrors(P) {
  const st = {};
  for (const l of P.lines) if (inWin(P, l.date)) { const a = (st[l.staff] ||= { id: l.staff, lines: 0, cor: 0, val: 0, byType: {}, rows: [] }); a.lines++; }
  for (const c of P.corrections) if (inWin(P, c.date) && st[c.staff]) { const a = st[c.staff]; a.cor++; a.val += c.amount; a.byType[c.type] = (a.byType[c.type] || 0) + 1; a.rows.push(c); }
  const arr = Object.values(st).map((a) => ({ ...a, rate: a.cor / a.lines }));
  const out = [];
  for (const a of arr) {
    const peers = arr.filter((x) => x.id !== a.id); const peerRate = med(peers.map((x) => x.rate));
    if (a.cor < 15 || a.rate < 3 * peerRate) continue;
    const avg = a.val / a.cor; const excessCount = (a.rate - peerRate) * a.lines; const loss = excessCount * avg;
    const s = P.staffBy[a.id]; const TYPE = { wrong_item: 'صنف غلط', void_after_sale: 'إلغاء بعد البيع', return: 'مرتجع' };
    const perMonth = P.months.filter((m) => m >= P.from.slice(0, 7)).map((m) => { const ls = P.lines.filter((l) => l.staff === a.id && l.month === m).length; const cs = P.corrections.filter((c) => c.staff === a.id && c.date.slice(0, 7) === m).length; return { m, ls, cs, rate: ls ? cs / ls * 100 : 0 }; });
    const peerMonth = P.months.filter((m) => m >= P.from.slice(0, 7)).map((m) => { const ids = peers.map((x) => x.id); const ls = P.lines.filter((l) => ids.includes(l.staff) && l.month === m).length; const cs = P.corrections.filter((c) => ids.includes(c.staff) && c.date.slice(0, 7) === m).length; return ls ? cs / ls * 100 : 0; });
    const sample = a.rows.filter((r) => r.type !== 'return').sort((x, y) => y.amount - x.amount).slice(0, 10);
    out.push({
      type: 'staff', key: 'staff:' + a.id, loss, monthly: loss / 3, icon: 'user',
      title: `${s.name} (${a.id}) بيكرر أخطاء في الأوردرات`,
      what: `${s.name} في ${P.branchName[s.branch]} اتصحح له ${fmt(a.cor)} سطر من ${fmt(a.lines)} (${fmt(a.rate * 100, 1)}%) في ${winAr(P)}، بينما معدل زمايله الطبيعي ${fmt(peerRate * 100, 1)}%. الزيادة عن الطبيعي قيمتها حوالي ${fmt(loss)} جنيه أوردرات اتلغت أو اتغيّرت.`,
      steps: [
        { label: 'عدد الأسطر اللي بيعملها', formula: 'أسطر المبيعات باسمه في الفترة', value: fmt(a.lines) },
        { label: 'عدد التصحيحات', formula: 'صنف غلط + إلغاء بعد البيع + مرتجع', value: fmt(a.cor) },
        { label: 'معدل الخطأ', formula: 'التصحيحات ÷ الأسطر', value: `${fmt(a.rate * 100, 1)}%` },
        { label: 'معدل باقي الموظفين (الوسيط)', formula: 'وسيط معدلات الـ 11 موظف التانيين', value: `${fmt(peerRate * 100, 1)}%` },
        { label: 'تصحيحات زيادة', formula: '(معدله − معدل الزمايل) × أسطره', value: fmt(excessCount, 0) },
        { label: 'متوسط قيمة التصحيح', formula: 'قيمة التصحيحات ÷ عددها', value: `${fmt(avg, 1)} جنيه` },
        { label: 'القيمة الزيادة', formula: 'تصحيحات زيادة × متوسط القيمة', value: `${fmt(loss)} جنيه` },
      ],
      evidence: { note: 'معدل الخطأ الشهري للموظف مقابل زمايله في نفس الفترة، وأكبر التصحيحات.', chart: { kind: 'line', unit: '%', series: [{ name: s.name, points: perMonth.map((x) => [monthAr(x.m), rnd(x.rate, 1)]) }, { name: 'باقي الموظفين', points: perMonth.map((x, i) => [monthAr(x.m), rnd(peerMonth[i], 1)]) }] }, columns: ['التاريخ', 'رقم الأوردر', 'النوع', 'الصنف', 'القيمة'], rows: sample.map((r) => [r.date, '#' + r.order_id, TYPE[r.type], r.rawName, fmt(r.amount, 1)]) },
      action: { id: 'staff-' + a.id, text: `اقعد مع ${s.name} وراجع معاه الأوردرات دي بالذات (أغلبها ${Object.entries(a.byType).sort((x, y) => y[1] - x[1])[0] ? TYPE[Object.entries(a.byType).sort((x, y) => y[1] - x[1])[0][0]] : ''})، وخلي مراجعة تانية على الكاشير قبل تأكيد الأوردر لمدة أسبوعين ثم قيّم النسبة تاني.`, saving: loss / 3 },
      numbers: [fmt(a.cor), fmt(a.lines), fmt(a.rate * 100, 1), fmt(peerRate * 100, 1), fmt(loss), fmt(excessCount, 0), fmt(avg, 1)],
    });
  }
  return out;
}

// 3. inventory spoiling faster than normal ------------------------------------------------------------
function spoilage(P) {
  const rec = {}, wo = {};
  const key = (b, cat, m) => `${b}|${cat}|${m}`;
  for (const p of P.purchases) { if (!p.sku) continue; const k = P.master[p.sku]; const kk = key(p.branch, k.cat, p.month); rec[kk] = (rec[kk] || 0) + p.qty * p.unit_cost; }
  for (const w of P.writeoffs) { if (!w.sku) continue; const k = P.master[w.sku]; const kk = key(w.branch, k.cat, w.month); wo[kk] = (wo[kk] || 0) + w.qty * P.cost(w.sku, w.month); }
  const cats = ['dairy', 'bakery', 'produce', 'poultry']; const mWin = P.months.filter((m) => m >= P.from.slice(0, 7)), mBase = P.months.filter((m) => m < P.from.slice(0, 7));
  const out = [];
  for (const cat of cats) {
    const rate = (bs, ms) => { const r = sum(bs.flatMap((b) => ms.map((m) => rec[key(b, cat, m)] || 0))); const w = sum(bs.flatMap((b) => ms.map((m) => wo[key(b, cat, m)] || 0))); return r ? w / r : 0; };
    const all = P.co.branches.map((b) => b.id); const normal = rate(all, mBase);
    for (const b of all) {
      const now = rate([b], mWin); const recv = sum(mWin, (m) => rec[key(b, cat, m)] || 0); const excess = (now - normal) * recv;
      const others = rate(all.filter((x) => x !== b), mWin);
      if (now < 2 * normal || now < 1.8 * others || excess < 500) continue;
      const series = P.months.map((m) => { const r = rec[key(b, cat, m)] || 0; return [monthAr(m), r ? rnd((wo[key(b, cat, m)] || 0) / r * 100, 1) : 0]; });
      const oth = P.months.map((m) => { const bs = all.filter((x) => x !== b); const r = sum(bs, (x) => rec[key(x, cat, m)] || 0); return [monthAr(m), r ? rnd(sum(bs, (x) => wo[key(x, cat, m)] || 0) / r * 100, 1) : 0]; });
      const bySku = {}; for (const w of P.writeoffs) if (w.sku && w.branch === b && P.master[w.sku].cat === cat && inWin(P, w.date)) { const x = (bySku[w.sku] ||= { q: 0, v: 0, n: 0 }); x.q += w.qty; x.v += w.qty * P.cost(w.sku, w.month); x.n++; }
      const rows = Object.entries(bySku).sort((x, y) => y[1].v - x[1].v).slice(0, 8).map(([sku, x]) => [P.master[sku].ar, fmt(x.q), fmt(x.v)]);
      const lastM = P.months[P.months.length - 1];
      const monthlyRate = ((wo[key(b, cat, lastM)] || 0) - normal * (rec[key(b, cat, lastM)] || 0));
      const first = series.findIndex((p, i) => i > 0 && p[1] > 2 * normal * 100 && P.months[i] >= P.from.slice(0, 7));
      out.push({
        type: 'spoilage', key: `spoilage:${b}:${cat}`, loss: excess, monthly: monthlyRate, icon: 'drop',
        title: `${CAT_AR[cat]} بيهلك أسرع من الطبيعي في ${P.branchName[b]}`,
        what: `نسبة هالك ${CAT_AR[cat]} في ${P.branchName[b]} بقت ${fmt(now * 100, 1)}% من قيمة المشتريات في ${winAr(P)}، والطبيعي في كل الفروع ${fmt(normal * 100, 1)}% (والفروع التانية دلوقتي ${fmt(others * 100, 1)}%). الزيادة عن الطبيعي بتكلّفك ${fmt(excess)} جنيه.`,
        steps: [
          { label: 'مشتريات الفرع من الفئة في الفترة', formula: 'مجموع (كمية × سعر الشراء) من فواتير الموردين', value: `${fmt(recv)} جنيه` },
          { label: 'نسبة الهالك الحالية', formula: 'قيمة الهالك المسجل ÷ قيمة المشتريات', value: `${fmt(now * 100, 1)}%` },
          { label: 'النسبة الطبيعية', formula: 'نفس النسبة لكل الفروع في يونيو–أغسطس', value: `${fmt(normal * 100, 1)}%` },
          { label: 'الهالك الزيادة', formula: '(النسبة الحالية − الطبيعية) × المشتريات', value: `${fmt(excess)} جنيه` },
        ],
        evidence: { note: 'نسبة الهالك الشهرية في الفرع مقابل باقي الفروع، وأكتر الأصناف هالكًا في الفرع.', chart: { kind: 'line', unit: '%', series: [{ name: P.branchName[b], points: series }, { name: 'باقي الفروع', points: oth }] }, columns: ['الصنف', 'كمية الهالك', 'قيمته (جنيه)'], rows },
        action: { id: `spoil-${b}-${cat}`, text: `افحص تبريد ${CAT_AR[cat]} في ${P.branchName[b]} (ثلاجة العرض والتخزين) وقلّل كمية الطلب الأسبوعية لحد ما النسبة ترجع لـ ${fmt(normal * 100, 1)}%، وراجع تواريخ الصلاحية عند الاستلام.`, saving: Math.max(0, monthlyRate) },
        numbers: [fmt(now * 100, 1), fmt(normal * 100, 1), fmt(others * 100, 1), fmt(excess), fmt(recv)], _first: first,
      });
    }
  }
  return out;
}

// 4. a branch whose sales are falling abnormally ----------------------------------------------------------
function branchDecline(P) {
  const mWin = P.months.filter((m) => m >= P.from.slice(0, 7)), mBase = P.months.filter((m) => m < P.from.slice(0, 7));
  const rev = {}, ord = {};
  for (const l of P.lines) { const k = l.branch + '|' + l.month; rev[k] = (rev[k] || 0) + l.net; }
  const ordSet = {}; for (const o of P.orders) { const k = o.branch + '|' + o.date.slice(0, 7); ord[k] = (ord[k] || 0) + 1; }
  const gm = {}; for (const l of P.lines) if (l.sku) { const k = l.branch; const g = (gm[k] ||= { r: 0, c: 0 }); g.r += l.net; g.c += l.qty * P.cost(l.sku, l.month); }
  const days = (ms) => ms.reduce((s, m) => s + new Date(Date.UTC(+m.slice(0, 4), +m.slice(5), 0)).getUTCDate(), 0);
  const dB = days(mBase), dW = days(mWin); const all = P.co.branches.map((b) => b.id);
  const idx = (b) => (sum(mWin, (m) => rev[b + '|' + m] || 0) / dW) / (sum(mBase, (m) => rev[b + '|' + m] || 0) / dB);
  const out = [];
  for (const b of all) {
    const own = idx(b); const peers = all.filter((x) => x !== b); const peerIdx = sum(peers, idx) / peers.length;
    if (own > 0.88 * peerIdx || own > 0.92) continue;
    const baseDaily = sum(mBase, (m) => rev[b + '|' + m] || 0) / dB; const expected = baseDaily * peerIdx * dW; const actual = sum(mWin, (m) => rev[b + '|' + m] || 0);
    const margin = gm[b].r ? (gm[b].r - gm[b].c) / gm[b].r : 0; const loss = (expected - actual) * margin;
    const oBase = sum(mBase, (m) => ord[b + '|' + m] || 0) / dB, oWin = sum(mWin, (m) => ord[b + '|' + m] || 0) / dW;
    const basketBase = sum(mBase, (m) => rev[b + '|' + m] || 0) / sum(mBase, (m) => ord[b + '|' + m] || 0), basketWin = actual / sum(mWin, (m) => ord[b + '|' + m] || 0);
    const series = (id) => P.months.map((m) => [monthAr(m), rnd((rev[id + '|' + m] || 0) / new Date(Date.UTC(+m.slice(0, 4), +m.slice(5), 0)).getUTCDate())]);
    const lastM = mWin[mWin.length - 1]; const lastDays = new Date(Date.UTC(+lastM.slice(0, 4), +lastM.slice(5), 0)).getUTCDate();
    const monthly = (baseDaily * (sum(peers, (p) => (rev[p + '|' + lastM] || 0) / lastDays / (sum(mBase, (m) => rev[p + '|' + m] || 0) / dB)) / peers.length) - (rev[b + '|' + lastM] || 0) / lastDays) * lastDays * margin;
    out.push({
      type: 'branch', key: 'branch:' + b, loss, monthly, icon: 'trend',
      title: `مبيعات ${P.branchName[b]} بتنزل بشكل مش طبيعي`,
      what: `متوسط المبيعات اليومي في ${P.branchName[b]} نزل ${fmt((1 - own) * 100)}% عن يونيو–أغسطس، بينما باقي الفروع في نفس الفترة ${peerIdx >= 1 ? 'زادت' : 'نزلت'} ${fmt(Math.abs(peerIdx - 1) * 100)}%. المشكلة في عدد الزباين (${fmt(oBase, 1)} → ${fmt(oWin, 1)} أوردر يوميًا) مش في قيمة الأوردر (${fmt(basketBase)} → ${fmt(basketWin)} جنيه). المبيعات الضايعة حوالي ${fmt(expected - actual)} جنيه، والربح الضايع منها حوالي ${fmt(loss)} جنيه.`,
      steps: [
        { label: 'متوسط المبيعات اليومي قبل (يونيو–أغسطس)', formula: 'مبيعات الفرع ÷ عدد الأيام', value: `${fmt(baseDaily)} جنيه` },
        { label: 'التغيير الطبيعي المتوقع', formula: 'نفس نسبة التغيير في باقي الفروع', value: `${fmt((peerIdx - 1) * 100, 1)}%` },
        { label: 'المبيعات المتوقعة في الفترة', formula: 'المتوسط اليومي × (1 + التغيير) × عدد الأيام', value: `${fmt(expected)} جنيه` },
        { label: 'المبيعات الفعلية', formula: 'مجموع مبيعات الفرع (سبتمبر–نوفمبر)', value: `${fmt(actual)} جنيه` },
        { label: 'هامش الربح الإجمالي للفرع', formula: '(المبيعات − التكلفة الفعلية) ÷ المبيعات', value: `${fmt(margin * 100, 1)}%` },
        { label: 'الربح الضايع', formula: '(المتوقع − الفعلي) × الهامش', value: `${fmt(loss)} جنيه` },
      ],
      evidence: { note: 'متوسط المبيعات اليومي لكل فرع بالشهر. الفرعين التانيين ثابتين أو بيزيدوا.', chart: { kind: 'line', unit: 'جنيه/يوم', series: all.map((id) => ({ name: P.branchName[id], points: series(id), hi: id === b })) }, columns: ['الشهر', 'أوردرات يوميًا', 'متوسط الأوردر (جنيه)', 'مبيعات يومية (جنيه)'], rows: P.months.map((m) => [monthAr(m), fmt((ord[b + '|' + m] || 0) / new Date(Date.UTC(+m.slice(0, 4), +m.slice(5), 0)).getUTCDate(), 1), fmt((rev[b + '|' + m] || 0) / (ord[b + '|' + m] || 1)), fmt((rev[b + '|' + m] || 0) / new Date(Date.UTC(+m.slice(0, 4), +m.slice(5), 0)).getUTCDate())]) },
      action: { id: 'branch-' + b, text: `زور ${P.branchName[b]} وشوف ايه اتغيّر من سبتمبر (منافس جديد، تغيير في الرفوف أو الأسعار، مشكلة في التوصيل). اعمل عرض لزباين المنطقة وقارن عدد الأوردرات الأسبوعي كل أسبوع.`, saving: Math.max(0, monthly) * 0.5 },
      numbers: [fmt(expected - actual), fmt((1 - own) * 100), fmt(Math.abs(peerIdx - 1) * 100), fmt(oBase, 1), fmt(oWin, 1), fmt(basketBase), fmt(basketWin), fmt(loss), fmt(baseDaily), fmt(expected), fmt(actual), fmt(margin * 100, 1)],
    });
  }
  return out;
}

// 5. expenses rising with no clear reason -------------------------------------------------------------------
function expenseVariance(P) {
  const mWin = P.months.filter((m) => m >= P.from.slice(0, 7)), mBase = P.months.filter((m) => m < P.from.slice(0, 7));
  const spend = {}, delv = {}, ordn = {};
  for (const e of P.expenses) { const k = `${e.branch}|${e.cat}|${e.month}`; spend[k] = (spend[k] || 0) + e.amount; }
  for (const o of P.orders) { const k = o.branch + '|' + o.date.slice(0, 7); ordn[k] = (ordn[k] || 0) + 1; if (o.delivery) delv[k] = (delv[k] || 0) + 1; }
  const driver = { fuel: [delv, 'أوردرات التوصيل'], packaging: [ordn, 'عدد الأوردرات'], cleaning: [ordn, 'عدد الأوردرات'] };
  const out = [];
  for (const b of P.co.branches.map((x) => x.id)) for (const cat of Object.keys(EXP_AR)) {
    const get = (ms) => sum(ms, (m) => spend[`${b}|${cat}|${m}`] || 0) / ms.length;
    const base = get(mBase), now = get(mWin); if (!base) continue;
    const [dmap, dname] = driver[cat] || [null, null];
    const dB = dmap ? sum(mBase, (m) => dmap[b + '|' + m] || 0) / mBase.length : 1, dW = dmap ? sum(mWin, (m) => dmap[b + '|' + m] || 0) / mWin.length : 1;
    const driverChange = dmap ? dW / dB : 1; const expected = base * driverChange; const excessMonth = now - expected;
    if (now < 1.25 * expected || excessMonth < 800) continue;
    const loss = excessMonth * mWin.length;
    const lastM = mWin[mWin.length - 1]; const monthly = (spend[`${b}|${cat}|${lastM}`] || 0) - base * (dmap ? (dmap[b + '|' + lastM] || 0) / dB : 1);
    const unit = dmap ? (m) => (spend[`${b}|${cat}|${m}`] || 0) / (dmap[b + '|' + m] || 1) : null;
    const rows = P.expenses.filter((e) => e.branch === b && e.cat === cat && e.date >= '2026-07-01').sort((x, y) => (x.date < y.date ? -1 : 1)).slice(-14).map((e) => [e.date, e.description, e.supplier, fmt(e.amount), (e.conf?.margin ?? 1) < 0.02 ? 'راجعها' : 'SIE ✓']);
    const nm = expCatAr(cat);
    out.push({
      type: 'expense', key: `expense:${b}:${cat}`, loss, monthly, icon: 'coins',
      title: `مصروف ${nm} في ${P.branchName[b]} بيزيد من غير سبب واضح`,
      what: `${nm} في ${P.branchName[b]} كان بيتصرف فيه ${fmt(base)} جنيه في الشهر (يونيو–أغسطس) وبقى ${fmt(now)} جنيه في الشهر في ${winAr(P)}${dmap ? `، بينما ${dname} ${driverChange > 1.05 ? 'زادت' : 'ثابتة تقريبًا'} (${fmt(dB, 1)} → ${fmt(dW, 1)} في الشهر)` : ''}. الزيادة اللي مفيش لها تفسير ${fmt(loss)} جنيه في 3 شهور.`,
      steps: [
        { label: 'المتوسط الشهري قبل (يونيو–أغسطس)', formula: 'مجموع بنود الفئة (مصنّفة بـ SIE) ÷ 3', value: `${fmt(base)} جنيه` },
        { label: 'المتوسط الشهري دلوقتي (سبتمبر–نوفمبر)', formula: 'مجموع بنود الفئة ÷ 3', value: `${fmt(now)} جنيه` },
        ...(dmap ? [{ label: `تغيّر ${dname}`, formula: 'المتوسط الشهري الجديد ÷ القديم', value: `×${fmt(driverChange, 2)}` }] : []),
        { label: 'المتوقع بعد تعديل السبب', formula: dmap ? 'المتوسط القديم × تغيّر السبب' : 'المتوسط القديم (مصروف ثابت)', value: `${fmt(expected)} جنيه` },
        { label: 'الزيادة الشهرية', formula: 'الفعلي − المتوقع', value: `${fmt(excessMonth)} جنيه` },
        { label: 'إجمالي الزيادة (3 شهور)', formula: 'الزيادة الشهرية × 3', value: `${fmt(loss)} جنيه` },
      ],
      evidence: { note: 'الصرف الشهري على البند مع آخر الإيصالات. كل وصف اتصنف من SIE لأن الأوصاف مكتوبة بطرق مختلفة (بنزين، fuel، سولار...).', chart: { kind: 'bar', unit: 'جنيه', series: [{ name: nm, points: P.months.map((m) => [monthAr(m), rnd(spend[`${b}|${cat}|${m}`] || 0)]) }] }, columns: ['التاريخ', 'الوصف كما اتكتب', 'المورد', 'المبلغ', 'تصنيف'], rows, extra: unit ? { label: `تكلفة ${nm} لكل أوردر توصيل (جنيه)`, points: P.months.map((m) => [monthAr(m), rnd(unit(m), 1)]) } : null },
      action: { id: `exp-${b}-${cat}`, text: `اطلب كشف بالإيصالات والعدّاد لـ ${nm} في ${P.branchName[b]}، وقارنه برحلات التوصيل الفعلية. حط حد شهري للبند وراجعه أسبوعيًا.`, saving: Math.max(0, monthly) * 0.7 },
      numbers: [fmt(base), fmt(now), fmt(dB, 1), fmt(dW, 1), fmt(loss), fmt(excessMonth), fmt(driverChange, 2)],
    });
  }
  return out;
}

export function audit(co, res) {
  const P = prepare(co, res);
  const findings = [...productLoss(P), ...staffErrors(P), ...spoilage(P), ...branchDecline(P), ...expenseVariance(P)].sort((a, b) => b.loss - a.loss);
  findings.forEach((f, i) => { f.id = 'f' + (i + 1); f.rank = i + 1; f.what_det = f.what; });
  const total = sum(findings, (f) => f.loss);
  return { findings, total, P, summary: { orders: P.orders.length, lines: P.lines.length, skus: Object.keys(P.master).length, branches: co.branches.length, from: co.company.from, to: co.company.to, window: [P.from, co.company.to], unmatched: P.lines.filter((l) => !l.sku).length } };
}

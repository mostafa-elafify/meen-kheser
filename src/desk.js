// Order desk: turns a buyer's message (Hinglish, English, Hindi) into a typed order, matches every line to the catalogue with SIE embeddings,
// shows how sure it is, asks instead of guessing, holds an order a rule forbids, and writes the reply in the buyer's language behind a guard.
// Numbers (qty, price, stock, credit) are computed here, never by a language model.
import { cosine, toWesternDigits, normalize } from './text.js';
import { sizeTokens } from './resolve.js';

const DEV = '०१२३४५६७८९';
const digits = (s) => toWesternDigits(String(s)).replace(/[०-९]/g, (d) => DEV.indexOf(d));
const WORDS = { ek: 1, do: 2, teen: 3, char: 4, chaar: 4, paanch: 5, panch: 5, chhe: 6, che: 6, saat: 7, aath: 8, nau: 9, das: 10, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, 'واحد': 1, 'اتنين': 2, 'اثنين': 2, 'تلاتة': 3, 'ثلاثة': 3, 'اربعة': 4, 'أربعة': 4, 'خمسة': 5, 'ستة': 6, 'सात': 7, 'एक': 1, 'दो': 2, 'तीन': 3, 'चार': 4, 'पांच': 5, 'पाँच': 5, 'छह': 6, 'छः': 6, 'सात': 7, 'आठ': 8, 'नौ': 9, 'दस': 10 };
const UNIT = /(?:كراتين|كرتونة|كرتونه|كرتون|شوال|شكاير|كيس|اكياس|أكياس|علبة|علب|صندوق|صناديق|box(?:es)?|case(?:s)?|carton(?:s)?|peti|petee|bag(?:s)?|sack(?:s)?|bori|katta|pkt|packet(?:s)?|पेटी|बैग|कट्टा|कट्टे|बोरी|डिब्बे|डिब्बा|बॉक्स|केस)/i;
const FILLER = /\b(please|pls|plz|send|bhej(?:o|na)?|bhejna|do|dena|de do|chahiye|chahie|chaiye|need|want|order|kar do|kardo|bhai|bhaiya|sir|ji|kal|subah|wala|wali|ka|ke|ki|aur|and|also|bhi|hai|hain|the|of|me|mein|ko|a|an|i|we)\b|भेज(?:ो|ना|दो)?|चाहिए|दे दो|दो\b|वाला|वाली|का|के|की|और|भी|है/gi;
const ARFILL = /(?<![\p{L}\p{M}])(?:السلام عليكم|وعليكم السلام|عايز|عايزة|عايزه|محتاج|محتاجة|نحتاج|اريد|أريد|ممكن|من فضلك|لو سمحت|ابعتلي|ابعت|ارسل|يا|باشا|استاذ|أستاذ|اوردر|طلب|من|لي|لنا)(?![\p{L}\p{M}])/gu;
const ASKPRICE = /(?:@|\brate\b|\bat\b|₹|\brs\.?|\binr\b|रेट|रु\.?)\s*(\d+(?:\.\d+)?)|(\d+(?:\.\d+)?)\s*(?:rupees|rs|rupaye|रुपये|रुपए)\b(?:\s*(?:per|ka|के)\s*\w+)?/i;

export function parseOrder(text) {
  const lines = [], skipped = [];
  for (const seg0 of String(text).split(/\n|;|,|،|\+|\s(?:aur|and|और)\s|\sو\s*(?=[\d٠-٩])/i)) {
    let seg = digits(seg0).trim(); if (!seg) continue;
    let ask = null; const pm = seg.match(ASKPRICE);
    if (pm) { ask = +(pm[1] || pm[2]); seg = seg.replace(pm[0], ' '); }
    let qty = null, unit = null;
    const pat = [new RegExp(`(\\d+(?:\\.\\d+)?|${Object.keys(WORDS).join('|')})\\s*(${UNIT.source})`, 'i'), new RegExp(`(${UNIT.source})\\s*(\\d+)`, 'i')];
    let m = seg.match(pat[0]);
    if (m) { qty = isNaN(m[1]) ? WORDS[m[1].toLowerCase()] : +m[1]; unit = m[2]; seg = seg.replace(m[0], ' '); }
    else if ((m = seg.match(pat[1]))) { qty = +m[2]; unit = m[1]; seg = seg.replace(m[0], ' '); }
    else if ((m = seg.match(/^\s*(\d+)\s+(?!\d*\s*(?:kg|g|gm|gram|l|ltr|litre|ml|wala|pack))/i)) || (m = seg.match(/\bx\s*(\d+)\s*$/i))) { qty = +m[1]; seg = seg.replace(m[0], ' '); }
    else if ((m = seg.match(new RegExp(`\\b(${Object.keys(WORDS).join('|')})\\b`, 'i'))) && /[a-z\u0900-\u097f]{3,}/i.test(seg.replace(m[0], ''))) { qty = WORDS[m[1].toLowerCase()]; seg = seg.replace(m[0], ' '); }
    seg = seg.replace(/(\d+)\s*(?:wala|wali|वाला|वाली)/gi, '$1 pack');
    const desc = seg.replace(ARFILL, ' ').replace(FILLER, ' ').replace(/[^\p{L}\p{M}\p{N}\s.]/gu, ' ').replace(/\s+/g, ' ').trim();
    if (qty == null || desc.replace(/[\d\s.]/g, '').length < 3) { if (desc.length > 2) skipped.push(seg0.trim()); continue; }
    lines.push({ raw: seg0.trim(), desc, qty, unit, askedPrice: ask });
  }
  return { lines, skipped };
}

const GENERIC = new Set(['pack', 'case', 'box', 'peti', 'bag', 'sack', 'kg', 'litre', 'gram', 'gm', 'chahiye', 'the', 'and', 'for']);
const packOf = (s) => { const t = digits(s); const m = t.match(/(?:case|bag|sack|box)\s+of\s+(\d+)/i) || t.match(/(\d+)\s*(?:wala|pack|वाला|वाली)\b/i); return m ? +m[1] : null; };
export const catText = (c) => `${c.name} | ${c.alias}`;

// Thresholds are measured on the sample catalogue (tests/desk.mjs prints the scores); they are rules the owner can read, not a model.
export const THRESH = { floor: 0.80, sure: 0.86, margin: 0.015 };

export function matchLine(line, catalog, qVec, cVecs, th = THRESH) {
  const rs = sizeTokens(line.desc), rp = packOf(line.desc);
  const sc = catalog.map((c, j) => {
    const cos = cosine(qVec, cVecs[j]); let adj = 0;
    const cs = sizeTokens(c.name); if (rs.size && cs.size) { let ag = false; for (const x of rs) if (cs.has(x)) ag = true; adj += ag ? 0.04 : -0.06; }
    const cp = packOf(c.name); if (rp && cp) adj += rp === cp ? 0.03 : -0.03;
    const ct = normalize(catText(c)), qt = normalize(line.desc).split(' ').filter((w) => w.length >= 3 && !GENERIC.has(w));
    const lex = qt.length ? qt.filter((w) => ct.includes(w)).length / qt.length : 0; adj += 0.08 * lex;
    return { code: c.code, name: c.name, nameAr: c.nameAr, cos, score: cos + adj, price: c.price };
  }).sort((a, b) => b.score - a.score);
  const [a, b] = sc, margin = a.score - b.score;
  let status = 'matched'; if (a.cos < th.floor) status = 'no_match'; else if (a.score < th.sure || margin < th.margin) status = 'ask';
  return { status, best: a, runnerUp: b, confidence: +a.cos.toFixed(3), margin: +margin.toFixed(3) };
}

export function decide(order, customer, shop) {
  const reasons = [], lines = [], by = new Map(shop.catalog.map((c) => [c.code, c]));
  let total = 0, atRisk = 0, worst = 'ready_for_approval';
  const bump = (s) => { const rank = { ready_for_approval: 0, hold: 1, ask: 2 }; if (rank[s] > rank[worst]) worst = s; };
  for (const l of order) {
    const out = { raw: l.raw, qty: l.qty, unit: l.unit, askedPrice: l.askedPrice, match: l.match, notes: [] };
    if (l.match.status !== 'matched') {
      out.decision = l.match.status === 'no_match' ? 'not_in_catalogue' : 'ask'; bump('ask');
      reasons.push(l.match.status === 'no_match' ? `"${l.raw}" is not in the catalogue (closest item has SIE similarity ${l.match.confidence}, below ${THRESH.floor}), so I will not pick an item.` : `"${l.raw}" could be ${l.match.best.name} or ${l.match.runnerUp.name} (scores ${l.match.best.score.toFixed(3)} vs ${l.match.runnerUp.score.toFixed(3)}), too close to choose.`);
      lines.push(out); continue;
    }
    const c = by.get(l.match.best.code); out.code = c.code; out.item = c.name; out.itemAr = c.nameAr; out.listPrice = c.price;
    const price = l.askedPrice ?? c.price; out.price = price;
    if (l.askedPrice != null && l.askedPrice < c.cost) { out.decision = 'hold'; bump('hold'); const loss = (c.cost - l.askedPrice) * l.qty; atRisk += loss; out.notes.push('below_cost'); reasons.push(`${c.name}: the asked price ₹${l.askedPrice} is below our cost ₹${c.cost}. ${l.qty} ${c.unit}s would lose ₹${Math.round(loss)}.`); lines.push(out); continue; }
    if (l.askedPrice != null && l.askedPrice < c.price) out.notes.push(`discount_${Math.round((1 - l.askedPrice / c.price) * 1000) / 10}pct`);
    out.fill = Math.min(l.qty, c.stock); out.backorder = l.qty - out.fill;
    if (out.backorder > 0) { out.notes.push('partial_stock'); reasons.push(`${c.name}: only ${c.stock} ${c.unit}s in stock, ${out.fill} can ship now, ${out.backorder} backordered.`); }
    out.decision = out.fill === 0 ? 'backorder' : 'accept'; out.amount = out.fill * price; total += out.amount; lines.push(out);
  }
  if (worst !== 'ask') {
    const exposure = customer.outstanding + total;
    if (customer.overdueDays > 60) { bump('hold'); atRisk += total; reasons.push(`${customer.name} has an invoice ${customer.overdueDays} days overdue (rule: hold after 60 days).`); }
    if (exposure > customer.creditLimit) { bump('hold'); const over = exposure - customer.creditLimit; atRisk += over; reasons.push(`Order ₹${total} plus outstanding ₹${customer.outstanding} is ₹${exposure}, which is ₹${over} over the ₹${customer.creditLimit} credit limit.`); }
  }
  return { status: worst, total, atRisk: Math.round(atRisk), lines, reasons };
}

const AR_UNIT = { case: 'كرتونة', bag: 'شوال', sack: 'شوال' };
const T = {
  ar: { hi: (n) => `أهلاً ${n}،`,
    ready: (s) => `طلبك جاهز لموافقة المالك:\n${s.list}\nالإجمالي ₹${s.total}. هنأكد لك بمجرد الموافقة.`,
    ask: (s) => `محتاجين نتأكد من حاجة واحدة قبل ما نجهز الطلب:\n${s.q}\nمن فضلك رد علينا بكود الصنف أو اسمه.`,
    hold: (s) => `مش هنقدر نجهز الطلب ده دلوقتي. ${s.why}\nالمالك هيتواصل معاك.` },
  en: { hi: (n) => `Hi ${n},`,
    ready: (s) => `your order is ready for the owner's approval:\n${s.list}\nTotal ₹${s.total}. We will confirm once it is approved.`,
    ask: (s) => `we need one detail before we can process your order:\n${s.q}\nPlease reply with the item code or name.`,
    hold: (s) => `we cannot process this order yet. ${s.why}\nThe owner will get in touch with you.` },
  hinglish: { hi: (n) => `Namaste ${n},`,
    ready: (s) => `aapka order owner ke approval ke liye ready hai:\n${s.list}\nTotal ₹${s.total}. Approve hote hi confirm kar denge.`,
    ask: (s) => `order process karne se pehle ek cheez confirm karni hai:\n${s.q}\nPlease item ka code ya naam bata dijiye.`,
    hold: (s) => `abhi yeh order process nahi ho sakta. ${s.why}\nOwner aapse baat karenge.` },
  hi: { hi: (n) => `नमस्ते ${n},`,
    ready: (s) => `आपका ऑर्डर मालिक की मंज़ूरी के लिए तैयार है:\n${s.list}\nकुल ₹${s.total}। मंज़ूरी मिलते ही पुष्टि कर देंगे।`,
    ask: (s) => `ऑर्डर आगे बढ़ाने से पहले एक बात पक्की करनी है:\n${s.q}\nकृपया आइटम का कोड या नाम बता दें।`,
    hold: (s) => `अभी यह ऑर्डर आगे नहीं बढ़ सकता। ${s.why}\nमालिक आपसे बात करेंगे।` },
};
const WHY = {
  credit: { ar: (c) => `رصيدك المستحق ₹${c.outstanding} والحد ₹${c.creditLimit}، فالطلب ده هيتخطى الحد.`, en: (c, o) => `Your account balance is ₹${c.outstanding} against a ₹${c.creditLimit} limit, so this order would pass the limit.`, hinglish: (c, o) => `Aapka balance ₹${c.outstanding} hai aur limit ₹${c.creditLimit}, isliye yeh order limit se upar jayega.`, hi: (c, o) => `आपका बकाया ₹${c.outstanding} है और सीमा ₹${c.creditLimit}, इसलिए यह ऑर्डर सीमा से ऊपर जाएगा।` },
  overdue: { ar: (c) => `في فاتورة قديمة متأخرة ${c.overdueDays} يوم.`, en: (c) => `An earlier invoice is ${c.overdueDays} days overdue.`, hinglish: (c) => `Ek purana bill ${c.overdueDays} din se pending hai.`, hi: (c) => `एक पुराना बिल ${c.overdueDays} दिन से बकाया है।` },
  price: { ar: () => `مش هنقدر نوفر صنف بالسعر المطلوب.`, en: () => `We cannot supply at the price asked for one item.`, hinglish: () => `Ek item ke liye jo rate bola hai us par supply nahi ho sakti.`, hi: () => `एक आइटम के लिए बताए गए रेट पर सप्लाई नहीं हो सकती।` },
};

export function composeReply(res, customer) {
  const L = customer.lang in T ? customer.lang : 'en', t = T[L];
  const ok = res.lines.filter((l) => l.decision === 'accept');
  const list = ok.map((l) => L === 'ar' ? `• ${l.itemAr || l.item}: ${l.fill} ${AR_UNIT[l.unit] || l.unit} × ₹${l.price} = ₹${l.amount}${l.backorder ? ` (${l.backorder} لاحقاً)` : ''}` : `• ${l.item}: ${l.fill} ${l.unit}${l.fill > 1 ? 's' : ''} × ₹${l.price} = ₹${l.amount}${l.backorder ? ` (${l.backorder} later)` : ''}`).join('\n');
  let body, needsApproval = false;
  if (res.status === 'ask') {
    const q = res.lines.filter((l) => l.decision === 'ask' || l.decision === 'not_in_catalogue').map((l) => l.decision === 'ask' ? `"${l.raw}": ${l.match.best.code} ${l.match.best.name} (₹${l.match.best.price}) or ${l.match.runnerUp.code} ${l.match.runnerUp.name} (₹${l.match.runnerUp.price})?` : `"${l.raw}": we could not find this item in our list.`).join('\n');
    body = t.ask({ q });
  } else if (res.status === 'hold') {
    const why = [res.lines.some((l) => l.notes.includes('below_cost')) && WHY.price[L](), customer.overdueDays > 60 && WHY.overdue[L](customer), customer.outstanding + res.total > customer.creditLimit && WHY.credit[L](customer)].filter(Boolean).join(' ');
    body = t.hold({ why });
  } else { body = t.ready({ list, total: res.total }); needsApproval = true; }
  return { to: customer.name, lang: L, text: `${t.hi(customer.name)} ${body}`, needsApproval };
}

// Guard: nothing leaves unless every check passes. (Rule-based. An SIE guard model can be added as one more check.)
export function guard(msg, res, customer, shop) {
  const allowed = new Set([res.total, customer.creditLimit, customer.outstanding, customer.overdueDays, ...res.lines.flatMap((l) => [l.price, l.fill, l.amount, l.backorder, l.match?.best?.price, l.match?.runnerUp?.price])].filter((x) => x != null).map(String));
  const nums = [...digits(msg.text).matchAll(/₹\s*(\d+(?:\.\d+)?)/g)].map((m) => m[1]);
  const checks = [];
  const costs = shop.catalog.filter((c) => res.lines.some((l) => l.code === c.code)).map((c) => String(c.cost));
  checks.push(['no cost or margin disclosed', !/\b(cost|margin|profit)\b|लागत|मुनाफ़ा/i.test(msg.text) && !nums.some((n) => costs.includes(n) && !allowed.has(n))]);
  checks.push(['no unapproved commitment', !(msg.needsApproval && /\b(confirmed|dispatched|shipped|delivered)\b|भेज दिया|भेज दी|dispatch ho gaya/i.test(msg.text))]);
  const hasDev = /[\u0900-\u097f]/.test(msg.text), hasAr = /[\u0600-\u06ff]/.test(msg.text);
  checks.push([`language matches buyer (${msg.lang})`, msg.lang === 'ar' ? hasAr && !hasDev : msg.lang === 'hi' ? hasDev && !hasAr : !hasDev && !hasAr]);
  checks.push(['every ₹ figure comes from the computed order', nums.every((n) => allowed.has(n))]);
  checks.push(['no other customer named', !shop.customers.some((c) => c.id !== customer.id && msg.text.includes(c.name))]);
  return { pass: checks.every((c) => c[1]), checks: checks.map(([name, ok]) => ({ name, ok })) };
}

export async function runDesk({ text, customerId, shop, backend, id = 'ORD' }) {
  const customer = shop.customers.find((c) => c.id === customerId);
  const parsed = parseOrder(text);
  const cv = await backend.embed(shop.catalog.map(catText), 'doc');
  const qv = parsed.lines.length ? await backend.embed(parsed.lines.map((l) => l.desc), 'query') : [];
  const lines = parsed.lines.map((l, i) => ({ ...l, match: matchLine(l, shop.catalog, qv[i], cv) }));
  const res = decide(lines, customer, shop);
  const reply = composeReply(res, customer), g = guard(reply, res, customer, shop);
  const out = { order_id: id, customer: { id: customer.id, name: customer.name, lang: customer.lang }, status: res.status, requires_human_approval: res.status === 'ready_for_approval' || res.status === 'hold',
    lines: res.lines.map((l) => ({ raw: l.raw, qty: l.qty, unit: l.unit, asked_price: l.askedPrice, decision: l.decision, item_code: l.code || null, item: l.item || null, price: l.price ?? null, fill_qty: l.fill ?? null, backorder_qty: l.backorder ?? null, confidence: +Math.min(1, l.match.best.score).toFixed(3), similarity: l.match.confidence, margin: l.match.margin, candidates: [l.match.best, l.match.runnerUp].map((x) => ({ code: x.code, name: x.name, score: +Math.min(1, x.score).toFixed(3) })), runner_up: l.match.runnerUp.code, notes: l.notes })),
    total: res.total, at_risk: res.atRisk, reasons: res.reasons, skipped_text: parsed.skipped,
    messages: [{ ...reply, guard: g, sent: g.pass && !reply.needsApproval, held_for_approval: reply.needsApproval, blocked_by_guard: !g.pass }], engine: { name: backend.name, model: backend.model } };
  return out;
}

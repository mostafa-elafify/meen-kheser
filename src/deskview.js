// Order desk screen: a buyer's message in, a decision out (accept for approval / ask / hold), with the evidence, the guarded reply and the JSON.
import { runDesk } from './desk.js';
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const D = { data: null, shop: null, open: new Set(['ORD-1']), decisions: JSON.parse(localStorage.getItem('mk:deskdec') || '{}'), live: null, liveMsg: '', liveBusy: false };

export const I18N = {
  en: { desk: 'Orders', loss: 'Losses', sie: 'SIE', upload: 'Upload', how: 'How', gear: '⚙ LLM wording', legacy: 'This screen is the original loss-finder (Arabic). It reads the shop\'s sales, stock and expense files and finds money leaking out. The English version of this screen is not written yet.',
    FMT: { whatsapp_text: 'WhatsApp text', voice: 'Voice note', photo: 'Photo of a printed order sheet', pdf: 'PDF purchase order' },
    hostNote: 'This box needs a hosted SIE server. The public demo does not have one running, so here it will say it cannot connect. That is expected and is not a bug. The five cases above were run on a real SIE server and saved.',
    readBy: (m) => `Read from the file by ${m}`, caseEng: (e) => `Matched by ${e.name} · ${e.model}`,
    ST: { ready_for_approval: 'Ready for approval', ask: 'Asking, not guessing', hold: 'Held by a rule' },
    DEC: { accept: 'accepted', hold: 'held', ask: 'ask', not_in_catalogue: 'not in catalogue', backorder: 'out of stock' },
    shopLine: (n, c) => `${n} · ${c} buyers`, arrived: (n) => `${n} orders arrived on WhatsApp`, heldN: 'Held by a rule', risk: 'Money at risk', value: 'Order value', riskOf: (v) => `${v} at risk`,
    lead: 'The agent reads the buyer\'s message as written, matches every line to the catalogue with SIE and shows how sure it is. When it is not sure, it asks. Then it applies the stock, credit and below-cost rules and replies in the buyer\'s language after a guard check. Anything that commits money waits for the owner\'s approval.',
    engine: (e) => `Matching engine: ${e.name} · ${e.model} · run on ${e.builtAt}`, tryH: 'Try an order yourself', tryP: 'Type a message the way a buyer would (Hinglish, English or Hindi). Matching goes through the SIE server. If the server is not reachable you get a clear message, never a substitute result.', ph: 'bhai 4 case maggi 12 wala aur 2 bag chini bhej do', run: 'Run the agent', running: 'Working...',
    down: 'No connection to the server, try again', nolines: 'I could not find an order line in that message. Write a quantity and an item name.', asRecv: 'Message as received', out: 'What the agent extracted (typed fields + match confidence)', why: 'Why this decision', replyH: (l) => `Reply to the buyer (in ${l})`, guardH: 'Guard check before sending',
    pending: 'The reply waits for your approval. It is not sent on its own because it commits money.', sentOk: 'The reply passed the guard and was sent.', actionH: 'Action', approve: 'Approve order and send confirmation', reject: 'Reject', override: 'Allow an exception (owner decision)', keep: 'Keep it held', asked: 'The question was sent to the buyer. The order continues when they reply.',
    yourDec: 'Your decision', decs: { approved: 'approved', rejected: 'rejected', override: 'exception', kept: 'kept held' }, json: 'JSON output', qty: 'qty', asked_price: 'asked price', conf: 'match confidence', gap: 'gap to runner-up', maybe: 'could be', nomatch: 'no matching item', loading: 'Loading...' },
  ar: { desk: 'مكتب الطلبات', loss: 'مين خسر', sie: 'الربط بـ SIE', upload: 'ارفع بياناتك', how: 'إزاي بيشتغل', gear: '⚙ نص بالذكاء الاصطناعي', legacy: '',
    FMT: { whatsapp_text: 'نص واتساب', voice: 'رسالة صوتية', photo: 'صورة ورقة طلب مطبوعة', pdf: 'PDF أمر شراء' },
    hostNote: 'الخانة دي محتاجة سيرفر SIE شغّال. النسخة العامة مفيهاش سيرفر دلوقتي، فهتقولك إنها مش قادرة تتصل. ده متوقع ومش عطل. الخمس حالات اللي فوق اتشغّلوا على سيرفر SIE حقيقي واتحفظوا.',
    readBy: (m) => `اتقرا من الملف بـ ${m}`, caseEng: (e) => `المطابقة بـ ${e.name} · ${e.model}`,
    ST: { ready_for_approval: 'جاهز للاعتماد', ask: 'بسأل بدل ما أخمّن', hold: 'متوقّف بسبب قاعدة' },
    DEC: { accept: 'مقبول', hold: 'متوقّف', ask: 'سؤال', not_in_catalogue: 'مش في الكتالوج', backorder: 'مفيش مخزون' },
    shopLine: (n, c) => `${n} · ${c} مشترين`, arrived: (n) => `${n} طلبات وصلت واتساب`, heldN: 'اتوقّفوا بقاعدة', risk: 'معرّض للخسارة', value: 'قيمة الطلب', riskOf: (v) => `معرّض للخسارة ${v}`,
    lead: 'الوكيل بيقرا طلب المشتري زي ما اتكتب، يربط كل سطر بالكتالوج بـ SIE ويقولك مدى تأكده، ولو مش متأكد بيسأل. بعدين يطبّق قواعد المخزون والائتمان والسعر تحت التكلفة، ويرد على المشتري بلغته بعد فحص الحارس. أي طلب بيلزم فلوس مستني اعتمادك.',
    engine: (e) => `مُحرّك المطابقة: ${e.name} · ${e.model} · اتشغّل ${e.builtAt}`, tryH: 'جرّب طلب بنفسك', tryP: 'اكتب رسالة زي ما المشتري هيكتبها (هنجلش أو English أو हिन्दी). الربط بيعدّي على سيرفر SIE، ولو السيرفر مش متاح هتشوف رسالة واضحة، مفيش نتيجة بديلة بتتعرض.', ph: 'bhai 4 case maggi 12 wala aur 2 bag chini bhej do', run: 'شغّل الوكيل', running: 'بنشتغل...',
    down: 'مفيش اتصال بالسيرفر، جرب تاني', nolines: 'مفهمتش أي سطر طلب في الرسالة. اكتب الكمية واسم الصنف.', asRecv: 'الرسالة زي ما وصلت', out: 'اللي طلّعه الوكيل (حقول مكتوبة النوع + ثقة الربط بالكتالوج)', why: 'ليه القرار ده', replyH: (l) => `الرد على المشتري (بلغته: ${l})`, guardH: 'الحارس قبل الإرسال',
    pending: 'الرد مستني اعتمادك، مبيتبعتش لوحده لأنه بيلزم فلوس.', sentOk: 'الرد عدّى الحارس واتبعت.', actionH: 'الإجراء', approve: 'اعتمد الطلب وابعت التأكيد', reject: 'ارفض', override: 'اسمح باستثناء (قرار صاحب الشغل)', keep: 'خلّيه متوقّف', asked: 'السؤال اتبعت للمشتري. الطلب يكمل لما يرد.',
    yourDec: 'قرارك', decs: { approved: 'اعتمدت', rejected: 'رفضت', override: 'استثناء', kept: 'متوقّف' }, json: 'ناتج JSON', qty: 'كمية', asked_price: 'سعره المطلوب', conf: 'ثقة الربط', gap: 'فرق عن التاني', maybe: 'ممكن', nomatch: 'مفيش صنف مطابق', loading: 'بنحمّل...' },
};
export const lang = () => localStorage.getItem('mk:lang') || 'en';
export const tr = () => I18N[lang()];
const ltr = (x) => `<bdi dir="ltr">${esc(x)}</bdi>`;

const LANG = { ar: 'العربية', hinglish: 'Hinglish', en: 'English', hi: 'हिन्दी' };
const CLS = { ready_for_approval: 'ok', ask: 'warn', hold: 'bad' };
const inr = (n) => '₹' + new Intl.NumberFormat('en-IN').format(Math.round(n));

function caseCard({ meta, result: r }) {
  const T = tr(); const cls = CLS[r.status]; const open = D.open.has(r.order_id); const dec = D.decisions[r.order_id]; const m = r.messages[0];
  const lines = r.lines.map((l) => `<div class="dl"><div class="dl1"><b dir="auto">${esc(l.raw)}</b><span class="badge ${l.decision === 'accept' ? 'ok' : l.decision === 'hold' ? 'bad' : 'warn'}">${T.DEC[l.decision] || l.decision}</span></div>
   <div class="dl2" dir="ltr">${l.item_code ? esc(l.item_code) + ' · ' + esc(l.item) : (l.decision === 'ask' ? T.maybe + ': ' + l.candidates.map((c) => esc(c.code) + ' (' + c.score + ')').join(' / ') : T.nomatch)}</div>
   <div class="dl3">${T.qty} ${ltr(l.qty + (l.unit ? ' ' + l.unit : ''))}${l.asked_price != null ? ` · ${T.asked_price} ${ltr(inr(l.asked_price))}` : ''} · ${T.conf} <b>${ltr(l.confidence)}</b> · ${T.gap} ${ltr(l.margin)}</div></div>`).join('');
  const guard = m.guard.checks.map((c) => `<li class="${c.ok ? 'gok' : 'gno'}">${c.ok ? '✔' : '✖'} ${esc(c.name)}</li>`).join('');
  const act = r.status === 'ready_for_approval' ? `<button class="primary" data-ddec="${r.order_id}:approved">${T.approve}</button><button class="sec" data-ddec="${r.order_id}:rejected">${T.reject}</button>` : r.status === 'hold' ? `<button class="primary" data-ddec="${r.order_id}:override">${T.override}</button><button class="sec" data-ddec="${r.order_id}:kept">${T.keep}</button>` : `<span class="muted">${T.asked}</span>`;
  const note = r.status === 'ready_for_approval' ? T.pending : m.sent ? T.sentOk : '';
  return `<article class="card dcase ${cls} ${open ? 'open' : ''}" data-did="${r.order_id}">
  <div class="head" data-dtoggle="${r.order_id}"><div class="rank">${esc(r.order_id.slice(-1))}</div><div><h3 dir="auto">${esc(r.customer.name)}</h3><p><span class="badge">${T.FMT[meta.format] || meta.format}</span><span class="badge">${LANG[meta.lang] || meta.lang}</span><span class="badge ${cls}">${T.ST[r.status]}</span>${dec ? `<span class="badge">${T.yourDec}: ${T.decs[dec]}</span>` : ''}</p></div>
  <div class="money"><b>${r.total ? ltr(inr(r.total)) : '—'}</b><small>${r.at_risk ? T.riskOf(ltr(inr(r.at_risk))) : T.value}</small></div></div>
  <div class="body">
   ${meta.extraction ? `<h4>${T.asRecv}</h4>${/\.(png|jpe?g)$/i.test(meta.extraction.file) ? `<img class="inimg" src="${esc(meta.extraction.file)}" alt="">` : `<p class="muted"><a href="${esc(meta.extraction.file)}" target="_blank" rel="noopener">${esc(meta.extraction.file.split('/').pop())}</a></p>`}<h4>${T.readBy(esc(meta.extraction.model))}</h4>` : `<h4>${T.asRecv}</h4>`}<div class="bubble in" dir="auto">${esc(meta.text)}</div>
   <h4>${T.out}</h4><div class="dls">${lines}</div>
   ${r.reasons.length ? `<h4>${T.why}</h4><ul class="why">${r.reasons.map((x) => `<li dir="auto">${esc(x)}</li>`).join('')}</ul>` : ''}
   <h4>${T.replyH(LANG[m.lang])}</h4><div class="bubble out" dir="auto">${esc(m.text)}</div>
   <p class="muted">${esc(T.caseEng(r.engine))}</p>
   <ul class="guard"><li class="gt">${T.guardH}</li>${guard}</ul><p class="muted">${note}</p>
   <div class="action"><b>${T.actionH}</b><div class="btns" style="margin-top:8px">${act}</div></div>
   <details><summary>${T.json}</summary><pre dir="ltr">${esc(JSON.stringify(r, null, 1))}</pre></details>
  </div></article>`;
}
export function viewDesk() {
  const T = tr(); if (!D.data) return `<div class="panel">${T.loading}</div>`;
  const cs = D.data.cases, held = cs.filter((c) => c.result.status === 'hold'), risk = held.reduce((a, c) => a + c.result.at_risk, 0);
  const live = D.live ? caseCard({ meta: { format: 'whatsapp_text', lang: D.live.customer.lang, text: D.liveText }, result: D.live }) : '';
  return `<section class="hero"><div class="stat"><small>${esc(D.data.shop)}</small><b style="font-size:22px">${T.arrived(cs.length)}</b></div><div class="stat"><small>${T.heldN}</small><b>${held.length}</b></div><div class="stat"><small>${T.risk}</small><b>${ltr(inr(risk))}</b></div></section>
  <p class="lead">${T.lead}</p><p class="muted">${T.engine(D.data.engine)}</p>
  <section class="panel"><h3>${T.tryH}</h3><p class="muted">${T.tryP}</p><p class="notice">${T.hostNote}</p>
   <div class="deskform"><select id="dBuyer">${D.shop.customers.map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select><textarea id="dText" dir="auto" rows="3" placeholder="${T.ph}">${esc(D.liveText || '')}</textarea><button class="primary" id="dRun" ${D.liveBusy ? 'disabled' : ''}>${D.liveBusy ? T.running : T.run}</button></div><p class="muted" id="dMsg">${esc(D.liveMsg)}</p></section>
  ${live}${cs.map(caseCard).join('')}`;
}
export async function deskClick(t, S, render, probe) {
  if (t.dataset.dtoggle) { const id = t.dataset.dtoggle; D.open.has(id) ? D.open.delete(id) : D.open.add(id); render(); return true; }
  if (t.dataset.ddec) { const [id, v] = t.dataset.ddec.split(':'); D.decisions[id] = v; localStorage.setItem('mk:deskdec', JSON.stringify(D.decisions)); render(); return true; }
  if (t.id === 'dRun') {
    const text = document.querySelector('#dText').value.trim(); if (!text) return true; D.liveText = text; D.liveBusy = true; D.liveMsg = ''; render();
    const be = await probe(); if (!be) { D.liveBusy = false; D.liveMsg = tr().down; render(); return true; }
    try { D.live = await runDesk({ text, customerId: document.querySelector('#dBuyer').value, shop: D.shop, backend: be, id: 'ORD-LIVE' }); D.open.add('ORD-LIVE'); D.liveMsg = D.live.lines.length ? '' : tr().nolines; }
    catch (e) { D.live = null; D.liveMsg = tr().down; }
    D.liveBusy = false; render(); return true;
  }
  return false;
}

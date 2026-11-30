// Order desk screen: a buyer's message in, a decision out (accept for approval / ask / hold), with the evidence, the guarded reply and the JSON.
import { runDesk } from './desk.js';
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const D = { data: null, shop: null, open: new Set(['ORD-1']), decisions: JSON.parse(localStorage.getItem('mk:deskdec') || '{}'), live: null, liveMsg: '', liveBusy: false };
const FMT = { whatsapp_text: 'نص واتساب', voice: 'رسالة صوتية', photo: 'صورة قائمة مكتوبة بخط اليد', pdf: 'PDF أمر شراء' };
const LANG = { hinglish: 'هنجلش', en: 'English', hi: 'हिन्दी' };
const ST = { ready_for_approval: ['جاهز للاعتماد', 'ok'], ask: ['بسأل بدل ما أخمّن', 'warn'], hold: ['متوقّف بسبب قاعدة', 'bad'] };
const DEC = { accept: 'مقبول', hold: 'متوقّف', ask: 'سؤال', not_in_catalogue: 'مش في الكتالوج', backorder: 'مفيش مخزون' };
const inr = (n) => '₹' + new Intl.NumberFormat('en-IN').format(Math.round(n));

function caseCard({ meta, result: r }) {
  const [st, cls] = ST[r.status]; const open = D.open.has(r.order_id); const dec = D.decisions[r.order_id]; const m = r.messages[0];
  const lines = r.lines.map((l) => `<div class="dl"><div class="dl1"><b dir="auto">${esc(l.raw)}</b><span class="badge ${l.decision === 'accept' ? 'ok' : l.decision === 'hold' ? 'bad' : 'warn'}">${DEC[l.decision] || l.decision}</span></div><div class="dl2" dir="ltr">${l.item_code ? esc(l.item_code) + ' · ' + esc(l.item) : (l.decision === 'ask' ? 'ممكن: ' + l.candidates.map((c) => esc(c.code) + ' (' + c.score + ')').join(' أو ') : 'مفيش صنف مطابق')}</div><div class="dl3">كمية ${l.qty}${l.unit ? ' ' + esc(l.unit) : ''}${l.asked_price != null ? ` · سعره المطلوب ${inr(l.asked_price)}` : ''} · ثقة الربط <b>${l.confidence}</b> · فرق عن التاني ${l.margin}</div></div>`).join('');
  const guard = m.guard.checks.map((c) => `<li class="${c.ok ? 'gok' : 'gno'}">${c.ok ? '✔' : '✖'} ${esc(c.name)}</li>`).join('');
  const act = r.status === 'ready_for_approval' ? `<button class="primary" data-ddec="${r.order_id}:approved">اعتمد الطلب وابعت التأكيد</button><button class="sec" data-ddec="${r.order_id}:rejected">ارفض</button>` : r.status === 'hold' ? `<button class="primary" data-ddec="${r.order_id}:override">اسمح باستثناء (قرار صاحب الشغل)</button><button class="sec" data-ddec="${r.order_id}:kept">خلّيه متوقّف</button>` : `<span class="muted">الرد اتبعت للمشتري يسأله. الطلب يكمل لما يرد.</span>`;
  const note = r.status === 'ready_for_approval' ? 'الرد مستني اعتمادك، مبيتبعتش لوحده لأنه بيلزم فلوس.' : m.sent ? 'الرد عدّى الحارس واتبعت.' : '';
  return `<article class="card dcase ${cls} ${open ? 'open' : ''}" data-did="${r.order_id}">
  <div class="head" data-dtoggle="${r.order_id}"><div class="rank">${r.order_id.slice(-1)}</div><div><h3>${esc(r.customer.name)}</h3><p><span class="badge">${FMT[meta.format] || meta.format}</span><span class="badge">${LANG[meta.lang] || meta.lang}</span><span class="badge ${cls}">${st}</span>${dec ? `<span class="badge">قرارك: ${dec}</span>` : ''}</p></div>
  <div class="money"><b>${r.total ? inr(r.total) : '—'}</b><small>${r.at_risk ? `معرّض للخسارة ${inr(r.at_risk)}` : 'قيمة الطلب'}</small></div></div>
  <div class="body">
   <h4>الرسالة زي ما وصلت</h4><div class="bubble in" dir="auto">${esc(meta.text)}</div>
   <h4>اللي طلّعه الوكيل (حقول مكتوبة النوع + ثقة الربط بالكتالوج)</h4><div class="dls">${lines}</div>
   ${r.reasons.length ? `<h4>ليه القرار ده</h4><ul class="why">${r.reasons.map((x) => `<li dir="auto">${esc(x)}</li>`).join('')}</ul>` : ''}
   <h4>الرد على المشتري (بلغته: ${LANG[m.lang]})</h4><div class="bubble out" dir="auto">${esc(m.text)}</div>
   <ul class="guard"><li class="gt">الحارس قبل الإرسال</li>${guard}</ul><p class="muted">${note}</p>
   <div class="action"><b>الإجراء</b><div class="btns" style="margin-top:8px">${act}</div></div>
   <details><summary>ناتج JSON</summary><pre dir="ltr">${esc(JSON.stringify(r, null, 1))}</pre></details>
  </div></article>`;
}
export function viewDesk() {
  if (!D.data) return '<div class="panel">بنحمّل...</div>';
  const cs = D.data.cases, held = cs.filter((c) => c.result.status === 'hold'), risk = held.reduce((a, c) => a + c.result.at_risk, 0);
  const live = D.live ? caseCard({ meta: { format: 'whatsapp_text', lang: D.live.customer.lang, text: D.liveText }, result: D.live }) : '';
  return `<section class="hero"><div class="stat"><small>${esc(D.data.shop)} · مكتب الطلبات</small><b style="font-size:22px">${cs.length} طلبات وصلت واتساب</b></div><div class="stat"><small>اتوقّفوا بقاعدة</small><b>${held.length}</b></div><div class="stat"><small>معرّض للخسارة</small><b>${inr(risk)}</b></div></section>
  <p class="lead">الوكيل بيقرا طلب المشتري زي ما اتكتب، يربط كل سطر بالكتالوج بـ SIE ويقولك مدى تأكده، ولو مش متأكد بيسأل. بعدين يطبّق قواعد المخزون والائتمان والسعر تحت التكلفة، ويرد على المشتري بلغته بعد فحص الحارس. أي طلب بيلزم فلوس مستني اعتمادك.</p>
  <p class="muted">مُحرّك المطابقة: ${esc(D.data.engine.name)} · ${esc(D.data.engine.model)} · اتشغّل ${esc(D.data.engine.builtAt)}</p>
  <section class="panel"><h3>جرّب طلب بنفسك</h3><p class="muted">اكتب رسالة زي ما المشتري هيكتبها (هنجلش أو English أو हिन्दी). الربط بيعدّي على سيرفر SIE، ولو السيرفر مش متاح هتشوف رسالة واضحة، مفيش نتيجة بديلة بتتعرض.</p>
   <div class="deskform"><select id="dBuyer">${D.shop.customers.map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select><textarea id="dText" dir="auto" rows="3" placeholder="bhai 4 case maggi 12 wala aur 2 bag chini bhej do"></textarea><button class="primary" id="dRun" ${D.liveBusy ? 'disabled' : ''}>${D.liveBusy ? 'بنشتغل...' : 'شغّل الوكيل'}</button></div><p class="muted" id="dMsg">${esc(D.liveMsg)}</p></section>
  ${live}${cs.map(caseCard).join('')}`;
}
export async function deskClick(t, S, render, probe) {
  if (t.dataset.dtoggle) { const id = t.dataset.dtoggle; D.open.has(id) ? D.open.delete(id) : D.open.add(id); render(); return true; }
  if (t.dataset.ddec) { const [id, v] = t.dataset.ddec.split(':'); D.decisions[id] = { approved: 'اعتمدت', rejected: 'رفضت', override: 'استثناء', kept: 'متوقّف' }[v]; localStorage.setItem('mk:deskdec', JSON.stringify(D.decisions)); render(); return true; }
  if (t.id === 'dRun') {
    const text = document.querySelector('#dText').value.trim(); if (!text) return true; D.liveBusy = true; D.liveMsg = ''; render();
    const be = await probe(); if (!be) { D.liveBusy = false; D.liveMsg = 'مفيش اتصال بالسيرفر، جرب تاني'; render(); return true; }
    try { D.liveText = text; D.live = await runDesk({ text, customerId: document.querySelector('#dBuyer').value, shop: D.shop, backend: be, id: 'ORD-LIVE' }); D.open.add('ORD-LIVE'); D.liveMsg = D.live.lines.length ? '' : 'مفهمتش أي سطر طلب في الرسالة. اكتب الكمية واسم الصنف.'; }
    catch (e) { D.live = null; D.liveMsg = 'مفيش اتصال بالسيرفر، جرب تاني'; }
    D.liveBusy = false; render(); return true;
  }
  return false;
}

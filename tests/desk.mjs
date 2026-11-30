// Runs the order desk against a live SIE endpoint (SIE_BASE_URL / SIE_MODEL) on the sample distributor.
import fs from 'node:fs'; import * as sie from '../api/sie.js'; import { runDesk, parseOrder } from '../src/desk.js'; import { caseText } from '../src/casetext.mjs';
const shop = JSON.parse(fs.readFileSync('data/desk/shop.json', 'utf8')); const info = sie.info();
const backend = { name: info.name, model: info.model, embed: (t, k) => sie.embed(t, k) };
const cases = JSON.parse(fs.readFileSync('data/desk/cases.json', 'utf8'));
let bad = 0;
for (const c of cases) {
  const r = await runDesk({ text: caseText(c).text, customerId: c.customer, shop, backend, id: c.id });
  const ok = r.status === c.expect.status && c.expect.codes.every((code, i) => (r.lines[i]?.item_code || null) === code);
  if (!ok) bad++;
  console.log(`${ok ? 'OK ' : 'BAD'} ${c.id} [${c.format}/${c.lang}] -> ${r.status} total ${r.total} risk ${r.at_risk} guard ${r.messages[0].guard.pass}`);
  for (const l of r.lines) console.log(`     ${l.raw} => ${l.item_code} ${l.decision} conf ${l.confidence} margin ${l.margin}`);
  if (process.argv[2] === 'show') console.log(JSON.stringify(r, null, 1));
}
process.exit(bad ? 1 : 0);

// Seed data for "Meen Kheser": a small Egyptian supermarket chain (3 branches), 6 months of history (2026-06-01 .. 2026-11-30).
// Everything is generated from a fixed seed, so the repo always reproduces the same files.
// The five problems are planted here (see PLANTED below). The analytics code never reads _truth.json; it is only used by tests and the SIE-accuracy report.
import fs from 'node:fs';

let s = 20261130;
const rnd = () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const pick = (a) => a[Math.floor(rnd() * a.length)];
const wpick = (items, w) => { let t = 0; for (const x of w) t += x; let r = rnd() * t; for (let i = 0; i < items.length; i++) { r -= w[i]; if (r <= 0) return items[i]; } return items[items.length - 1]; };
const noise = (a) => 1 + (rnd() * 2 - 1) * a;
const r2 = (x) => Math.round(x * 100) / 100;

const START = new Date(Date.UTC(2026, 5, 1)); const DAYS = 183;
const dstr = (i) => new Date(START.getTime() + i * 864e5).toISOString().slice(0, 10);
const dow = (i) => new Date(START.getTime() + i * 864e5).getUTCDay(); // 0 Sun
const monthOf = (i) => dstr(i).slice(0, 7);
const SEP1 = 92; // 2026-09-01

const BRANCHES = [
  { id: 'MAN', name: 'فرع المنصورة', base: 18, style: 'A' },
  { id: 'TAN', name: 'فرع طنطا', base: 17, style: 'B' },
  { id: 'NSR', name: 'فرع مدينة نصر', base: 20, style: 'C' },
];

// id, ar, en, category, shelf price, master cost, popularity
const SKU = [
  ['oil1', 'زيت عباد الشمس 1 لتر', 'Sunflower Oil 1L', 'groceries', 58, 52, 9],
  ['oil2', 'زيت عباد الشمس 2 لتر', 'Sunflower Oil 2L', 'groceries', 112, 101, 3],
  ['sugar', 'سكر ابيض 1 كيلو', 'White Sugar 1kg', 'groceries', 31, 27, 8],
  ['rice', 'ارز مصري 1 كيلو', 'Egyptian Rice 1kg', 'groceries', 36, 31, 6],
  ['pasta', 'مكرونة 400 جرام', 'Pasta 400g', 'groceries', 14, 11.5, 6],
  ['tea', 'شاي ناعم 100 جرام', 'Black Tea 100g', 'groceries', 38, 32, 4],
  ['paste', 'صلصة طماطم 200 جرام', 'Tomato Paste 200g', 'groceries', 18, 14, 3],
  ['flour', 'دقيق 1 كيلو', 'Flour 1kg', 'groceries', 18, 15, 3],
  ['fava', 'فول معلب 400 جرام', 'Canned Fava Beans 400g', 'groceries', 22, 18, 3],
  ['lentil', 'عدس اصفر 500 جرام', 'Yellow Lentils 500g', 'groceries', 29, 24, 2],
  ['milkf', 'لبن كامل الدسم 1 لتر', 'Full Fat Milk 1L', 'dairy', 38, 33, 8],
  ['milkh', 'لبن نصف دسم 1 لتر', 'Half Fat Milk 1L', 'dairy', 36, 31, 4],
  ['yog1', 'زبادي طبيعي 105 جرام', 'Plain Yogurt 105g', 'dairy', 9, 7, 7],
  ['yog2', 'زبادي طبيعي 450 جرام', 'Plain Yogurt 450g', 'dairy', 24, 19, 4],
  ['feta', 'جبنة بيضاء 500 جرام', 'White Cheese 500g', 'dairy', 68, 57, 4],
  ['cream', 'قشطة 200 جرام', 'Cream 200g', 'dairy', 29, 23, 2],
  ['tri', 'جبنة مثلثات 8 قطع', 'Cheese Triangles 8pcs', 'dairy', 20, 16, 4],
  ['butter', 'زبدة 200 جرام', 'Butter 200g', 'dairy', 70, 60, 2],
  ['toast', 'توست ابيض', 'White Toast Bread', 'bakery', 30, 24, 6],
  ['cake', 'كيك فانيليا', 'Vanilla Cake', 'bakery', 15, 11, 4],
  ['croiss', 'كرواسون جبنة', 'Cheese Croissant', 'bakery', 8, 5.5, 5],
  ['tomato', 'طماطم 1 كيلو', 'Tomatoes 1kg', 'produce', 22, 16, 6],
  ['potato', 'بطاطس 1 كيلو', 'Potatoes 1kg', 'produce', 18, 13, 5],
  ['banana', 'موز 1 كيلو', 'Bananas 1kg', 'produce', 35, 27, 4],
  ['apple', 'تفاح 1 كيلو', 'Apples 1kg', 'produce', 45, 36, 3],
  ['cuc', 'خيار 1 كيلو', 'Cucumbers 1kg', 'produce', 20, 14, 4],
  ['onion', 'بصل 1 كيلو', 'Onions 1kg', 'produce', 16, 11, 5],
  ['chick', 'فراخ مجمدة 1 كيلو', 'Frozen Chicken 1kg', 'poultry', 85, 72, 5],
  ['mince', 'لحمة مفرومة 500 جرام', 'Minced Beef 500g', 'poultry', 155, 135, 2],
  ['water', 'مياه معدنية 1.5 لتر', 'Mineral Water 1.5L', 'beverages', 6, 4.5, 9],
  ['cola', 'مشروب غازي 1 لتر', 'Soft Drink 1L', 'beverages', 17, 14, 6],
  ['juice', 'عصير برتقال 1 لتر', 'Orange Juice 1L', 'beverages', 24, 19, 3],
  ['soda', 'مياه غازية 330 مل', 'Sparkling Water 330ml', 'beverages', 9, 7, 2],
  ['deterg', 'مسحوق غسيل 1 كيلو', 'Laundry Detergent 1kg', 'cleaning', 60, 49, 3],
  ['dish', 'سائل غسيل اطباق 500 مل', 'Dish Soap 500ml', 'cleaning', 32, 25, 3],
  ['tissue', 'مناديل ورقية', 'Paper Tissues', 'cleaning', 22, 17, 4],
  ['chips', 'شيبسي 50 جرام', 'Potato Chips 50g', 'snacks', 10, 7.5, 7],
  ['biscuit', 'بسكويت بالشوكولاتة', 'Chocolate Biscuits', 'snacks', 12, 9, 5],
  ['choco', 'الواح شوكولاتة', 'Chocolate Bar', 'snacks', 15, 11, 4],
  ['nuts', 'مكسرات مشكلة 200 جرام', 'Mixed Nuts 200g', 'snacks', 48, 38, 1],
].map(([id, ar, en, cat, price, cost, pop]) => ({ id, ar, en, cat, price, cost, pop }));
const SKUBY = Object.fromEntries(SKU.map((k) => [k.id, k]));
const PERISH = new Set(['dairy', 'bakery', 'produce', 'poultry']);

// --- messy names: each source system writes the same product differently --------------------
const digitsAr = (t) => t.replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[d]);
const trunc = (en) => { const w = en.split(' '); w[0] = w[0].slice(0, 5).toUpperCase(); if (w[1] && rnd() < 0.5) w[1] = w[1].slice(0, 3).toUpperCase() + '.'; return w.join(' ').replace('1L', '1LTR'); };
const sloppyAr = (t) => t.replace(/ة/g, 'ه').replace(/[أإآ]/g, 'ا').replace(/\bال/g, '').replace('جرام', 'جم').replace('كيلو', 'ك').replace('لتر', 'ل');
const style = {
  A: (k) => k.ar,
  B: (k) => (rnd() < 0.6 ? trunc(k.en) : k.en.toUpperCase()),
  C: (k) => digitsAr(sloppyAr(k.ar)),
  stock: (k) => pick([sloppyAr(k.ar), k.ar + ' (جرد)', k.ar.replace('ابيض', 'أبيض') ]),
  invoice: (k, sup) => { const pack = pick([6, 10, 12, 20, 24]); return pick([`كرتونة ${pack} ${sloppyAr(k.ar)}`, `${k.ar} - عبوة ${pack}`, `${k.en} x${pack} carton`, `${sloppyAr(k.ar)} ${sup}`]); },
};
const rawTruth = {}; // raw name -> sku id (kept only for tests)
const mk = (fn, k, extra) => { const n = fn(k, extra); rawTruth[n] = k.id; return n; };

// --- staff ---------------------------------------------------------------------------------
const FIRST = ['محمود', 'منى', 'كريم', 'إسلام', 'أحمد', 'هبة', 'يوسف', 'سارة', 'عمر', 'نورهان', 'ياسر', 'ندى'];
const STAFF = []; BRANCHES.forEach((b, bi) => { for (let j = 0; j < 4; j++) STAFF.push({ id: `${b.id}-${101 + j}`, name: FIRST[bi * 4 + j], branch: b.id }); });
const BAD_STAFF = 'MAN-104'; // planted problem 2

// --- sales -----------------------------------------------------------------------------------
const orders = [], lines = [], corrections = [], nameList = [], nameIdx = new Map();
const nid = (n) => { if (!nameIdx.has(n)) { nameIdx.set(n, nameList.length); nameList.push(n); } return nameIdx.get(n); };
const weekly = {}; // branch|sku|week -> qty sold (for purchasing)
let oid = 1;
const dowF = [1.25, 0.9, 0.9, 0.95, 1.0, 1.35, 1.2];
for (let d = 0; d < DAYS; d++) {
  for (const b of BRANCHES) {
    let f = dowF[dow(d)] * noise(0.12);
    if (b.id === 'TAN' && d >= SEP1) f *= Math.max(0.68, 1 - 0.0034 * (d - SEP1)); // planted problem 4: Tanta traffic falls ~25% over Sep-Nov
    if (b.id === 'NSR') f *= 1 + 0.0004 * d;
    const n = Math.round(b.base * f);
    const staffHere = STAFF.filter((x) => x.branch === b.id);
    for (let o = 0; o < n; o++) {
      const st = pick(staffHere); const delivery = rnd() < 0.18 ? 1 : 0; const id = oid++;
      orders.push([id, dstr(d), b.id, st.id, delivery]);
      const nl = 1 + (rnd() < 0.62) + (rnd() < 0.3) + (rnd() < 0.08);
      const used = new Set(); let orderValue = 0;
      for (let l = 0; l < nl; l++) {
        const k = wpick(SKU, SKU.map((x) => x.pop)); if (used.has(k.id)) continue; used.add(k.id);
        const qty = k.cat === 'produce' || k.cat === 'poultry' ? 1 + Math.floor(rnd() * 3) : 1 + Math.floor(rnd() * (k.pop > 5 ? 4 : 2));
        let disc = 0;
        if (k.id === 'oil1' && d >= SEP1 && rnd() < 0.78) disc = pick([10, 10, 12]); // planted problem 1: "عرض" discount on the bestseller after its cost went up
        else if (rnd() < 0.07) disc = pick([3, 5, 5, 10]);
        const raw = mk(style[b.style], k);
        lines.push([id, nid(raw), qty, k.price, disc]);
        orderValue += qty * k.price * (1 - disc / 100);
        const wk = `${b.id}|${k.id}|${Math.floor(d / 7)}`; weekly[wk] = (weekly[wk] || 0) + qty;
        // corrections: normal rate ~2% of lines; planted problem 2: MAN-104 about 15% from Sep 1 (wrong item / void after sale)
        let pc = 0.02; if (st.id === BAD_STAFF && d >= SEP1) pc = 0.15;
        if (rnd() < pc) {
          const type = st.id === BAD_STAFF && d >= SEP1 ? wpick(['wrong_item', 'void_after_sale', 'return'], [6, 3, 1]) : wpick(['wrong_item', 'void_after_sale', 'return'], [2, 2, 3]);
          corrections.push([id, dstr(d), b.id, st.id, nid(raw), type, r2(qty * k.price * (1 - disc / 100))]);
        }
      }
    }
  }
}

// --- supplier invoices (weekly replenishment per branch and SKU) + write-offs + stocktake --------
const SUPPLIERS = { groceries: 'الأمل للتوريدات', dairy: 'مصر للألبان', bakery: 'مخبز النور', produce: 'سوق العبور - الحاج سيد', poultry: 'الدلتا للدواجن', beverages: 'نيو ماركت', cleaning: 'نيو ماركت', snacks: 'نيو ماركت' };
const baseSpoil = { dairy: 0.03, bakery: 0.06, produce: 0.05, poultry: 0.025 };
const realCost = (k, d) => {
  const drift = 1 + 0.004 * Math.floor(d / 30); // gentle inflation
  let c = k.cost * drift;
  if (k.id === 'oil1' && d >= SEP1) c = k.cost * 1.18 + 0; // planted problem 1: supplier raised oil price ~18% on Sep 1, shelf price and master cost stayed
  return c;
};
const invoices = [], writeoffs = [], stocktake = [];
const stock = {}; // running system stock per branch|sku
for (let w = 0; w < Math.ceil(DAYS / 7); w++) {
  const d0 = w * 7; if (d0 >= DAYS) break;
  for (const b of BRANCHES) for (const k of SKU) {
    const sold = weekly[`${b.id}|${k.id}|${w}`] || 0;
    let spoilRate = baseSpoil[k.cat] || 0;
    if (b.id === 'NSR' && k.cat === 'dairy' && d0 + 3 >= 100) spoilRate *= 3.6; // planted problem 3: Nasr City dairy fridge failure from ~Sep 8
    const wo = PERISH.has(k.cat) ? Math.round(sold * spoilRate * noise(0.35) * (1 + 0.02) + (rnd() < 0.3 ? 1 : 0)) : (rnd() < 0.03 ? 1 : 0);
    const recv = Math.max(0, Math.round((sold + wo) * noise(0.03)));
    const cost = r2(realCost(k, d0) * noise(0.012));
    if (recv > 0) invoices.push([dstr(d0 + 1), b.id, SUPPLIERS[k.cat], nid(mk(style.invoice, k, SUPPLIERS[k.cat])), recv, cost]);
    if (wo > 0) writeoffs.push([dstr(d0 + 2 + Math.floor(rnd() * 4)), b.id, nid(mk(style.stock, k)), wo, PERISH.has(k.cat) ? pick(['منتهي الصلاحية', 'تالف', 'تلف تبريد', 'منتهي']) : 'كسر']);
    const key = `${b.id}|${k.id}`; stock[key] = (stock[key] || 0) + recv - sold - wo;
    if (w % 4 === 3) { const sys = stock[key]; stocktake.push([dstr(Math.min(DAYS - 1, d0 + 6)), b.id, nid(mk(style.stock, k)), sys, sys - (rnd() < 0.2 ? 1 : 0)]); }
  }
}

// --- expenses ----------------------------------------------------------------------------------
const EXP = {
  rent: { sup: ['ملاك العقار - الحاج عادل', 'ايجار المحل'], d: ['ايجار المحل شهر', 'إيجار شهري', 'Shop rent', 'ايجار {m}'] , base: { MAN: 9000, TAN: 7500, NSR: 12000 } },
  electricity: { sup: ['شركة الكهرباء'], d: ['فاتورة الكهرباء', 'كهرباء الشهر', 'Electricity bill', 'فاتورة كهربا'], base: { MAN: 2600, TAN: 2300, NSR: 3000 } },
  water: { sup: ['شركة مياه الشرب'], d: ['فاتورة المياه', 'مياه', 'water bill'], base: { MAN: 450, TAN: 380, NSR: 520 } },
  internet: { sup: ['وي', 'فودافون'], d: ['باقة انترنت وتليفون', 'فاتورة الانترنت', 'WE internet', 'رصيد وباقة'], base: { MAN: 480, TAN: 480, NSR: 480 } },
  cleaning: { sup: ['نيو ماركت'], d: ['مطهرات وكلور للمحل', 'ادوات نظافة', 'cleaning supplies', 'مستلزمات نضافة'], base: { MAN: 600, TAN: 550, NSR: 700 } },
  packaging: { sup: ['مصنع البلاستيك الحديث'], d: ['اكياس بلاستيك', 'شنط تغليف', 'carry bags', 'اكياس شنطة'], base: { MAN: 900, TAN: 800, NSR: 1000 } },
  fuel: { sup: ['محطة وطنية', 'محطة مصر للبترول', 'محطة توتال'], d: ['بنزين عربية التوصيل', 'fuel - delivery van', 'سولار', 'بنزين موتوسيكل الدليفري', 'تموين بنزين 92 للعربية', 'Petrol motorbike'], base: { MAN: 3800, TAN: 3000, NSR: 3400 } },
  maintenance: { sup: ['فني ثلاجات - عم رمضان', 'ورشة الصيانة'], d: ['صيانة ثلاجة', 'تصليح تكييف', 'fridge repair', 'صيانة دورية'], base: { MAN: 400, TAN: 400, NSR: 500 } },
  marketing: { sup: ['مطبعة الجودة', 'اعلانات فيسبوك'], d: ['اعلان فيسبوك', 'فلايرز دعاية', 'Facebook ads', 'بانر المحل'], base: { MAN: 700, TAN: 700, NSR: 800 } },
  salaries: { sup: ['مرتبات'], d: ['مرتبات الموظفين', 'رواتب الشهر', 'Staff salaries', 'مرتبات {m}'], base: { MAN: 15500, TAN: 14500, NSR: 16500 } },
  other: { sup: ['متنوع'], d: ['بقشيش وضيافة', 'مصاريف نثرية', 'misc expenses', 'ضيافة عملاء'], base: { MAN: 500, TAN: 500, NSR: 500 } },
};
const expenses = []; const expTruth = {};
const MONTHS = ['2026-06', '2026-07', '2026-08', '2026-09', '2026-10', '2026-11'];
const ARM = { '2026-06': 'يونيو', '2026-07': 'يوليو', '2026-08': 'أغسطس', '2026-09': 'سبتمبر', '2026-10': 'أكتوبر', '2026-11': 'نوفمبر' };
const fuelRamp = { '2026-06': 1, '2026-07': 1.03, '2026-08': 1.22, '2026-09': 1.62, '2026-10': 2.05, '2026-11': 2.5 }; // planted problem 5: Mansoura fuel/delivery cost
MONTHS.forEach((m, mi) => BRANCHES.forEach((b) => {
  for (const [cat, c] of Object.entries(EXP)) {
    let amt = c.base[b.id] * noise(0.025);
    if (cat === 'electricity') amt *= [1.12, 1.2, 1.18, 1.0, 0.95, 0.92][mi]; // normal summer seasonality (not a problem)
    if (cat === 'fuel' && b.id === 'MAN') amt = c.base.MAN * fuelRamp[m] * noise(0.03);
    const parts = cat === 'fuel' ? 4 : 1; // fuel is bought in several receipts
    for (let p = 0; p < parts; p++) {
      const day = Math.min(28, 2 + p * 7 + Math.floor(rnd() * 4));
      const date = `${m}-${String(day).padStart(2, '0')}`;
      const desc = pick(c.d).replace('{m}', ARM[m]);
      const a = r2(amt / parts * noise(cat === 'fuel' ? 0.08 : 0));
      expenses.push([date, b.id, desc, pick(c.sup), a]); expTruth[desc] = cat;
    }
  }
}));

// --- output ----------------------------------------------------------------------------------
const company = {
  company: { name: 'سوبر ماركت الأمل', city: 'الدلتا', currency: 'EGP', from: dstr(0), to: dstr(DAYS - 1), analysisFrom: '2026-09-01', baselineTo: '2026-08-31' },
  branches: BRANCHES.map(({ id, name }) => ({ id, name })), staff: STAFF,
  sku_master: SKU, names: nameList,
  orders: { cols: ['order_id', 'date', 'branch', 'staff', 'delivery'], rows: orders },
  lines: { cols: ['order_id', 'name', 'qty', 'list_price', 'discount_pct'], rows: lines },
  corrections: { cols: ['order_id', 'date', 'branch', 'staff', 'name', 'type', 'amount'], rows: corrections },
  purchases: { cols: ['date', 'branch', 'supplier', 'name', 'qty', 'unit_cost'], rows: invoices },
  writeoffs: { cols: ['date', 'branch', 'name', 'qty', 'reason'], rows: writeoffs },
  stocktake: { cols: ['date', 'branch', 'name', 'system_qty', 'counted_qty'], rows: stocktake },
  expenses: { cols: ['date', 'branch', 'description', 'supplier', 'amount'], rows: expenses },
};
fs.writeFileSync('data/company.json', JSON.stringify(company));
fs.writeFileSync('data/_truth.json', JSON.stringify({ names: rawTruth, expenses: expTruth, planted: ['oil1 loses money after Sep 1 (cost +18%, 10-12% promo)', `${BAD_STAFF} correction rate ~15% from Sep 1`, 'NSR dairy write-offs x3.6 from ~Sep 8', 'TAN traffic falls ~25% Sep-Nov', 'MAN fuel/delivery cost x2.5 Jun->Nov, deliveries flat'] }));
console.log({ orders: orders.length, lines: lines.length, corrections: corrections.length, invoices: invoices.length, writeoffs: writeoffs.length, expenses: expenses.length, names: nameList.length, size: fs.statSync('data/company.json').size });

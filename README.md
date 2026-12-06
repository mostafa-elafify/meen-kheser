<p align="center"><img src="assets/icon-1024.png" width="128" alt="Meen Kheser icon"></p>

# Meen Kheser (مين خسر؟): a WhatsApp order desk that asks instead of guessing and holds what loses money

**Infer-a-thon with Superlinked, Track 1: Agentic Businesses in India. Solo entry by Mostafa Elafify.**

- **Workflow:** A small FMCG distributor in Pune gets orders from kirana shops on WhatsApp. Today someone reads each message, guesses which item "Maggi 12 wala box" is, checks stock and the buyer's credit by hand, and types it into the books. A wrong guess or a below-cost price costs real money.
- **Input:** The buyer's message as written, in Arabic, Hinglish, English or Hindi (Devanagari). Text, PDF purchase orders and photos of a printed order sheet work today (read by SIE). Voice notes and handwriting are not proven (see "What is proven" below).
- **Action:** The agent pulls out typed order lines (item, quantity, unit, asked price), matches each to the catalogue with SIE embeddings and shows how sure it is, then decides: **ready for approval**, **ask** (two items are too close, or nothing matches), or **hold** (a rule: below cost, over the credit limit, invoice more than 60 days overdue). It replies in the buyer's language after a guard check, and anything that commits money waits for the owner to approve. Output is structured JSON plus the messages.
- **Proof:** Every decision shows its numbers (SIE similarity and gap to the runner-up per line, order total, exposure against the credit limit, loss against cost). All money figures are computed in code, never by a language model. `node tests/desk.mjs` runs the five sample orders against a live SIE endpoint and fail if any decision changes.

Live demo (English default, Arabic one tap away): https://mostafa-elafify.github.io/meen-kheser/ . The "Orders" tab is the order desk. The "Losses" tab is the original loss-finder, kept as the owner's second screen: it reads sales, stock and expense files and finds money leaking (details further down).

## What already exists

The closest product I found is **Shopap** ("WhatsApp Ordering for Distributors & Wholesalers", https://shopap.tech/solutions/distribution/). Its public page says it matches products from free-text or voice orders in Hindi, English or Hinglish, applies retailer pricing, checks inventory and prepares the order for Tally. Others in the same space: Udyant (https://udyant.com/), Paisa AI (https://www.paisaai.in/).

What this agent adds, as far as those public pages say (I could not use their products, so this is a comparison of what they publish): it shows a per-line match confidence and refuses to pick when two items are too close or nothing matches, it holds an order that would sell below our cost or break a credit rule and says exactly how many rupees are at risk and why, it checks every outgoing message with a guard before sending, and it runs on open-source SIE that the distributor can host itself.

## The five sample orders

| # | Buyer | Message | Result |
| --- | --- | --- | --- |
| 1 | Al Noor Supply Centre (Arabic) | `السلام عليكم، عايز ٥ كراتين ماجى اندومي ١٢ علبة و ٢ شوال ملح تاتا من فضلك` | Matched from messy Arabic spelling ("ماجى اندومي" is Maggi noodles), ready for approval, Rs 2,040. Reply in Arabic, guard passed. |
| 2 | Gupta General Store (English) | **PDF purchase order** (`data/desk/inputs/ord-2-po.pdf`, a table of 2 lines), read by SIE `docling` | **Held**: Rs 19,080 plus Rs 36,500 owed is over the Rs 40,000 limit. Rs 15,580 at risk. |
| 3 | Patil Kirana (Hinglish) | **Image of a printed order sheet** (`data/desk/inputs/ord-3-chit.png`, slightly rotated, blurred, noisy), read by SIE `docling:ocr`: `3 peti fortune tel 1 litre @1650` / `2 box red label chai` | **Held**: Rs 1,650 asked for a case that costs us Rs 1,690, a Rs 120 loss. |
| 4 | Patil Kirana (Hinglish) | `5 peti aashirvaad atta chahiye` | **Asks**: 5kg or 10kg? Top two scores are 0.004 apart, too close. No guess. |
| 5 | Deshmukh Super Market (Hindi) | `5 पेटी मैगी 12 वाला, २ बैग नमक, 3 पेटी लक्स साबुन` | Matched, reply in Hindi, ready for approval. |

Data is synthetic (`data/desk/shop.json`, `data/desk/cases.json`); the brief allows mock data.

## What is proven, honestly

All runs used open-source `sie-server` 0.11.3 on one CPU, 2 GB RAM, no GPU. Nothing was run on SIE Serverless (the account was not approved).

| Format | Status | How |
| --- | --- | --- |
| Text (WhatsApp message) in Arabic, Hinglish, Hindi, English | **Proven live on SIE** | matching with `intfloat/multilingual-e5-small` embeddings; results in `data/desk/results.json` come from that run |
| PDF purchase order | **Proven live on SIE** (one generated PDF, a table) | SIE model `docling:ocr` reads the table; lines go to the same matcher (`scripts/desk-extract.py`, `data/desk/extracted.json`) |
| Photo / image of a **printed** order sheet | **Proven live on SIE** (one rendered image, English letters) | SIE model `docling:ocr`. The image was drawn by me with a computer font, then rotated, blurred and noised. It is not a camera photo |
| Photo of a **handwritten** list | **Not proven**, not in the demo | the OCR engine behind `docling:ocr` is built for printed text. No handwritten sample has been read yet |
| Hindi or Arabic text inside a PDF or image | **Not proven** | only Latin letters were read |
| Voice note | **Not run** | SIE `openai/whisper-large-v3-turbo` needs more than the 2 GB this machine has (the process was killed when loading). Nothing was transcribed |

- **The site shows saved results of these runs, each labelled with the engine that made them.** No SIE server is hosted for the public site right now, so the "try your own order" box and the upload tab will say they cannot connect. Nothing is computed by a substitute matcher; the old offline n-gram fallback is no longer used by the app.
- **The "try your own order" box** needs an SIE server behind the site. With no server it shows "No connection to the server, try again" and nothing else. It never falls back to a weaker matcher.
- **The guard is rule-based** (five checks: no cost or margin disclosed, no commitment before approval, reply language matches the buyer, every rupee figure comes from the computed order, no other buyer named). It is not an SIE guard model yet.
- Thresholds (`src/desk.js`, `THRESH`) were set by looking at scores on this sample catalogue. They are readable rules, not a trained model, and 14 items is a small catalogue.

### SIE models used in the order desk (what really ran)

| SIE model | Job | Called from | Ran? |
| --- | --- | --- | --- |
| `intfloat/multilingual-e5-small` (`encode`, dense) | Match each order line, in Arabic, Hinglish, Hindi or English, to the catalogue; the cosine score and the gap to the runner-up are the shown confidence | `api/sie.js`, `src/desk.js`, `scripts/desk-build.mjs` | Yes, local `sie-server` |
| `docling` (`extract`) | Read the table of the PDF purchase order | `scripts/desk-extract.py` | Yes, local `sie-server` |
| `docling:ocr` (`extract`) | Read the image of a printed order sheet | `scripts/desk-extract.py` | Yes, local `sie-server` |
| `openai/whisper-large-v3-turbo` | Voice notes | not wired into a run | No, the machine has too little RAM |
| any SIE guard model | Reply check | not used | No, the guard is rule-based (see above) |

## Run it

```
node tests/desk.mjs                       # needs SIE_BASE_URL (and SIE_API_KEY for SIE Serverless), SIE_MODEL
npm run desk                              # rebuilds data/desk/results.json from a live SIE run
npm start                                 # server with /api/embed and /api/health for the live box
```

Local SIE: `pip install sie-server`, then `sie-server serve --device cpu --port 8765 --models intfloat/multilingual-e5-small` and `SIE_BASE_URL=http://localhost:8765 SIE_MODEL=intfloat/multilingual-e5-small`.

---

# Part 2: the loss-finder (original build)

- Live demo (Arabic-first): https://mostafa-elafify.github.io/meen-kheser/
- **Order-desk demo video (2 min 20 s, Egyptian Arabic narration, English subtitles burned in):** [video/order/meen-kheser-order-desk-demo.mp4](https://github.com/mostafa-elafify/meen-kheser/raw/main/video/order/meen-kheser-order-desk-demo.mp4) (the subtitle text is in `video/order/demo.en.srt`). It shows a recording of a real local `sie-server` run (`docling`, `docling:ocr`, `multilingual-e5-small`) and the five cases. The script that reproduces the run is `video/run-live.sh`. Voice and handwriting are not shown because they were not run.
- Earlier video of the loss-finder (Part 2 only, not the order desk): [video/meen-kheser-demo.mp4](https://github.com/mostafa-elafify/meen-kheser/raw/main/video/meen-kheser-demo.mp4)
- Source: https://github.com/mostafa-elafify/meen-kheser

## The five problems it finds

The demo company is a made-up Egyptian supermarket chain: 3 branches, 6 months of daily sales (10,810 orders, 21,120 order lines), 40 products, supplier invoices, stock write-offs, returns/corrections, and expenses. Five problems are planted in the data (`scripts/generate-data.mjs`). The audit code never reads the answer file, and it finds exactly these five and nothing else:

| # | Problem | What the audit computes | Found |
| --- | --- | --- | --- |
| 1 | A product that sells a lot but loses money | margin per product with discounts and the real cost from supplier invoices | Sunflower oil 1L: 1,276 units sold in Sep-Nov at 53.40 EGP, real cost 61.10 EGP (the price list still says 52). **9,417 EGP** lost |
| 2 | An employee making repeated order errors | correction rate per cashier vs the median of the others | Cashier MAN-104: 15.4% of lines corrected vs 2.3% for peers. **6,461 EGP** of excess corrections |
| 3 | Inventory spoiling faster than normal | write-off value / purchase value per branch and category vs the company baseline | Dairy in Nasr City: 11.5% vs 4.2% normal. **3,343 EGP** |
| 4 | A branch whose sales are falling abnormally | branch daily revenue vs its own baseline, adjusted by the other branches | Tanta: -15% while the others are flat, fewer orders but the same basket. **4,488 EGP** of gross profit |
| 5 | Expenses rising with no clear reason | monthly spend per category vs baseline, adjusted by its driver (delivery orders for fuel) | Mansoura fuel: 4,061 to 8,608 EGP a month while deliveries stayed flat. **14,552 EGP** |

Total in the demo: **38,261 EGP** over Sep-Nov. Decoys are in the data too (electricity is seasonal, other cost lines are flat) and are not flagged.

## How a finding is built, so a judge can check it

Click any finding. It shows:

1. the plain-language statement,
2. **how the number was reached**: every step with its formula and value (for example `(15.4% - 2.3%) x 890 lines x 55.3 EGP average correction = 6,461 EGP`),
3. the evidence: a chart and the original rows (cashier corrections, fuel receipts, monthly margin table),
4. the recommended action with **Approve** and **Dismiss** (saved in the browser).

Run `npm run audit` to print every finding and every calculation step in the terminal.

## How it uses SIE (Superlinked Inference Engine)

The business data comes from systems that write the same thing differently. The point-of-sale says `زيت عباد الشمس 1 لتر`, the old branch system says `SUNFL OIL 1LTR`, the supplier invoice says `كرتونة 12 زيت شمس 1ل`, and fuel is `بنزين عربية التوصيل`, `fuel - delivery van` or `سولار`. Without joining them the margin of a product, or the total fuel spend, cannot be computed. SIE does this part:

| Job | SIE call | Result in this repo |
| --- | --- | --- |
| Match product names across sales, stock sheets and supplier invoices to the product list | `encode` every name, cosine against the product list, plus one readable rule (pack sizes must agree) | 892 of 903 raw names correct |
| Link supplier invoices to products, so each product gets its real monthly cost | same `encode` job on invoice lines | oil cost 52 (list) vs 61.10 (invoices) |
| Classify free-text expense descriptions into categories | `encode` description and category phrases | 46 of 49 descriptions correct |

The accuracy numbers are measured against the generator's own answer key (`data/_truth.json`, used only by the test and by the report in the "Connect with SIE" tab). The model is `intfloat/multilingual-e5-small` on a self-hosted open-source `sie-server` (CPU, 4 `encode` calls for the whole company). Low-confidence matches (small gap to the second-best product) are marked "review" in the UI. `api/sie.js` also talks to SIE Serverless (`SIE_API_KEY`, `SIE_MODEL=BAAI/bge-m3`) with no code change.

## Everything numeric is computed, the model only writes

- All figures come from `src/analyze.js`: plain deterministic code over the rows. There is no model in the loop.
- Optional LLM layer (`src/llm.js`): in the settings dialog an owner can paste any OpenAI-compatible key (OpenAI, Groq, OpenRouter, Gemini). The model rewrites the finding in Egyptian Arabic from the computed facts. **Every number in its text must be one of the computed numbers (or a rounding of one)**, otherwise the text is rejected and the computed sentence is used. `npm test` checks this against a mock endpoint: a faithful rewrite passes, an invented number is rejected. With no key, everything works.

## Use it on your own data

Open the "ارفع بياناتك" (upload) tab and drop Excel (.xlsx, .xls) or CSV exports (or use the banner on the first page). Workbooks are matched sheet by sheet by their column headers and title rows above the headers are skipped. The SheetJS parser is bundled in `assets/vendor` (no CDN): `products`, `sales`, `purchases`, `writeoffs`, `expenses` and optionally `corrections`. Column names are listed in the tab, and `assets/sample-csv/` has the demo company in that format. Files are processed in the browser. Names are matched by SIE when the page is served by `npm start` with SIE configured, otherwise by a labelled offline fallback (character n-grams, less accurate: it changes the fuel total in the demo from 14,552 to about 9,985 EGP, which is why SIE is the real path). The last 3 months are compared with the earlier months, so upload at least 4 to 6 months.

## Run it

Needs Node 20 or newer. No dependencies.

```bash
git clone https://github.com/mostafa-elafify/meen-kheser.git && cd meen-kheser
npm run static            # open http://localhost:8080 (precomputed SIE matches, offline upload fallback)
npm test                  # audit, LLM guard, CSV and Excel round trips

# full SIE for uploads and for rebuilding the matches
uv venv --python 3.12 .venv && . .venv/bin/activate && uv pip install sie-server
sie-server serve --device cpu --port 8765 --models intfloat/multilingual-e5-small
export SIE_BASE_URL=http://127.0.0.1:8765 SIE_MODEL=intfloat/multilingual-e5-small
npm run data && npm run resolve    # regenerate the company and re-match with SIE
npm start                          # http://localhost:3000 with live SIE for uploaded files
```

## Project layout

```
index.html, assets/        Arabic-first UI (findings, SIE tab, upload, explainer)
src/analyze.js             the five detectors and every calculation step
src/resolve.js, upload.js  name matching and expense classification on SIE vectors, CSV/Excel upload (excel.js)
src/llm.js                 optional phrasing layer with the number guard
api/sie.js, server.js      SIE client and a zero-dependency server (static + /api/embed)
scripts/generate-data.mjs  seeded demo company with the planted problems
scripts/resolve-sie.mjs    one-time SIE job that writes data/resolution.json
tests/                     audit, LLM guard, CSV round trip (offline and with live SIE)
```

## AI assistance disclosure

This project was designed and written with an AI assistant (Instinct) working on behalf of Mostafa Elafify, who chose the idea (a tool that finds the problems an owner does not know about and says how much money they cost) and directed the work. The assistant wrote the code, the seed-data generator, the Arabic text, this README and the demo narration (text-to-speech), and recorded the demo. The English subtitles were translated by the assistant from that narration. SIE is used for the name matching and classification described above. There is no generative model in the default build.

## Honest limits

- The company, its data and its five problems are synthetic. A planted problem is found because the data shows it, not because the code knows the answer, but real data will be messier.
- "Loss" is an estimate from the data, not a verdict: extra fuel spend may have an unrecorded reason, and corrected orders may have been resold. That is why each card shows the formula and the rows.
- The GitHub Pages build is static: it uses the matches SIE computed at build time. Uploaded files get live SIE only from `npm start`.
- Per-employee findings should be handled with care. The tool flags a pattern in the data, not a person's intent.

MIT license. Superlinked has permission to republish this project as an example.

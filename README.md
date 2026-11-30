<p align="center"><img src="assets/icon-1024.png" width="128" alt="Meen Kheser icon"></p>

# مين خسر؟ (Meen Kheser): finds the money a small company is losing without knowing it

**Infer-a-thon with Superlinked, track: Agentic Businesses. Solo entry by Mostafa Elafify.**

Most tools show a small-business owner a dashboard of numbers. Meen Kheser reads the company's sales, inventory, expense and staff data together and says: **"I found this problem, and this is the money you may be losing because of it."** Each finding comes with the evidence, the exact calculation, an EGP figure, and an action the owner can approve or dismiss.

- Live demo (Arabic-first): https://mostafa-elafify.github.io/meen-kheser/
- Demo video (Egyptian Arabic narration, English technical terms): [https://github.com/mostafa-elafify/meen-kheser/raw/main/video/meen-kheser-demo.mp4](https://github.com/mostafa-elafify/meen-kheser/raw/main/video/meen-kheser-demo.mp4)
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

This project was designed and written with an AI assistant (Instinct) working on behalf of Mostafa Elafify, who chose the idea (a tool that finds the problems an owner does not know about and says how much money they cost) and directed the work. The assistant wrote the code, the seed-data generator, the Arabic text, this README and the demo narration (text-to-speech), and recorded the demo. SIE is used for the name matching and classification described above. There is no generative model in the default build.

## Honest limits

- The company, its data and its five problems are synthetic. A planted problem is found because the data shows it, not because the code knows the answer, but real data will be messier.
- "Loss" is an estimate from the data, not a verdict: extra fuel spend may have an unrecorded reason, and corrected orders may have been resold. That is why each card shows the formula and the rows.
- The GitHub Pages build is static: it uses the matches SIE computed at build time. Uploaded files get live SIE only from `npm start`.
- Per-employee findings should be handled with care. The tool flags a pattern in the data, not a person's intent.

MIT license.

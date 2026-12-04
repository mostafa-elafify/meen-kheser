# Submission write-up: Meen Kheser (مين خسر؟)

**Event:** Infer-a-thon (Geek Room x Superlinked), Track 1, Agentic Businesses in India. Solo entry: Mostafa Elafify.
**Repo:** https://github.com/mostafa-elafify/meen-kheser
**Live demo (saved results of real SIE runs):** https://mostafa-elafify.github.io/meen-kheser/
**Demo video:** https://github.com/mostafa-elafify/meen-kheser/raw/main/video/order/meen-kheser-order-desk-demo.mp4 (2 min 20 s, recording of a real local SIE run plus the five cases)

## One-paragraph description
Meen Kheser is a WhatsApp order desk for a small FMCG distributor (a made-up one, Sharma Distributors, Pune). An order arrives as a text message, a PDF purchase order or an image of an order sheet, in Arabic, Hinglish, Hindi or English. The agent pulls out typed order lines, matches each line to the catalogue with SIE embeddings and shows its confidence, asks the buyer instead of guessing when two items are too close, then checks price against cost and the buyer's credit limit and history. It decides ready for approval, ask or hold, explains why with the rupee amounts, and writes the reply in the buyer's language. A guard checks every reply before it is sent. Anything that commits money waits for the owner's approval. Output is JSON plus the messages.

## Problem
Distributors in India take orders over WhatsApp, phone and paper in several languages. Someone reads each message, guesses which item "Maggi 12 wala box" means, checks stock, credit and price by hand, and retypes it. A wrong guess or a below-cost price costs money.

## Four lines (as the brief asks)
- Workflow: a distributor's order desk; today a person reads, guesses, checks and retypes.
- Input: WhatsApp-style text (Arabic, Hinglish, Hindi, English), a PDF purchase order, an image of a printed order sheet.
- Action: typed order lines, matched items with confidence, decision (ready for approval / ask / hold) with reasons, a guarded reply in the buyer's language, JSON.
- Proof: per-line SIE similarity and gap to the runner-up, money computed in code, five saved cases that `node tests/desk.mjs` re-runs against a live SIE server and fails if a decision changes.

## What SIE does in it
- `intfloat/multilingual-e5-small` embeddings (open-source `sie-server` 0.11.3, CPU): match messy item names, in four languages, to the catalogue.
- `docling:ocr` (SIE document model with OCR): reads the table of the PDF purchase order and the text of the order image.
- Not used: speech (voice notes), because the machine had 2 GB RAM and `openai/whisper-large-v3-turbo` did not load.

## Demo cases (5, 3 formats, 4 languages)
1. Text, Arabic: messy spelling matched to Maggi 70g and Tata Salt; ready for approval, Rs 2,040.
2. PDF, English: held on credit limit, Rs 15,580 over.
3. Image of a printed sheet, Hinglish: held, asked price Rs 1,650 below cost Rs 1,690, Rs 120 loss.
4. Text, Hinglish: asks 5kg or 10kg of atta (top two scores 0.956 and 0.952), no guess.
5. Text, Hindi (Devanagari): ready for approval, Rs 7,410, reply in Hindi.

## Tech stack
Plain JavaScript (ES modules) front end on GitHub Pages; Node 20 server for the live SIE calls (`server.js`); Python SIE SDK script for document and OCR extraction (`scripts/desk-extract.py`); open-source SIE server; synthetic data (the brief allows it). A second screen, the original loss-finder, reads sales, stock and expense files and finds money leaking (38,261 EGP in its demo data).

## Closest existing product
Shopap, WhatsApp ordering for distributors (https://shopap.tech/solutions/distribution/). Others: Udyant (https://udyant.com/), Paisa AI (https://www.paisaai.in/). What I add, going only by their public pages (I did not use their products): per-line match confidence with a refusal to pick, holds that state the rupee loss and reason, a guard on every reply, and a stack that runs on open-source SIE.

## Honest limits
- No voice notes: not run.
- Handwriting: not proven and not in the demo. The image case is a printed sheet I rendered and then rotated, blurred and noised; it is not a camera photo.
- Hindi or Arabic text inside a PDF or image: not proven; only Latin letters were read.
- One generated PDF and one rendered image were tested, not a real distributor's files.
- The guard is rule-based (five checks), not an SIE guard model.
- Thresholds were set by looking at scores on a 14-item catalogue.
- The public site shows saved results. The "try your own order" box and the upload tab need a hosted SIE server, which does not exist for the public demo, so they say they cannot connect.
- SIE Serverless was not available: the console refused the account signup. Everything ran on local open-source SIE.
